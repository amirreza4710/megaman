// tests/rag/rag.test.ts
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { chunkMarkdown, extractTags, extractWikilinks } from "../../src/rag/chunker.js";
import { cosineSimilarity, embedText } from "../../src/rag/embeddings.js";
import { indexWorkspace } from "../../src/rag/indexer.js";
import { VectorStore } from "../../src/rag/vectorStore.js";
import { startSecureWebUiServer } from "../../src/webui/server/index.js";

describe("Module 1: Local RAG & Obsidian WebUI", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "megaman-rag-"));
    await writeFile(
      path.join(tmpDir, "alpha.md"),
      "# Alpha Note\nThis connects to [[beta|Beta Note]] and #architecture.\n\n## فارسی\nمعماری مگامن.",
      "utf8",
    );
    await writeFile(
      path.join(tmpDir, "beta.md"),
      "# Beta Note\nDetails about [[gamma]] and #rag.\n\nVector search in local store.",
      "utf8",
    );
    await writeFile(
      path.join(tmpDir, "gamma.md"),
      "# Gamma\nStandalone note on #webui.",
      "utf8",
    );
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it("extracts [[wikilinks]], #tags, and chunks markdown by headings", () => {
    const md = "# Title\nSee [[NoteA#sec|Alias]] and #core.\n## Sub\nMore text.";
    expect(extractWikilinks(md)).toEqual(["NoteA"]);
    expect(extractTags(md)).toEqual(["core"]);
    const chunks = chunkMarkdown("test.md", md);
    expect(chunks.length).toBe(2);
    expect(chunks[0].heading).toBe("Title");
    expect(chunks[1].heading).toBe("Sub");
  });

  it("computes deterministic local embeddings for LTR and RTL text", () => {
    const v1 = embedText("معماری مگامن");
    const v2 = embedText("معماری مگامن");
    const v3 = embedText("completely unrelated topic");
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(1.0, 4);
    expect(cosineSimilarity(v1, v3)).toBeLessThan(0.5);
  });

  it("indexes workspace into .megaman/vectors/ incrementally and resolves graph", async () => {
    const first = await indexWorkspace(tmpDir);
    expect(first.stats.totalFiles).toBe(3);
    expect(first.updated).toBe(3);
    expect(existsSync(path.join(tmpDir, ".megaman", "vectors", "index.json"))).toBe(true);

    const second = await indexWorkspace(tmpDir);
    expect(second.updated).toBe(0);

    const store = new VectorStore(tmpDir);
    await store.load();
    const hits = store.search("Vector search", 2);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].filePath).toBe("beta.md");

    const related = store.getRelatedNotes("beta.md");
    expect(related.some((r) => r.filePath === "gamma.md" && r.relation === "outgoing")).toBe(true);
    expect(related.some((r) => r.filePath === "alpha.md" && r.relation === "backlink")).toBe(true);

    const graph = store.getGraph();
    expect(graph.nodes.length).toBe(3);
    expect(graph.edges.length).toBe(2);
  });

  it("serves Obsidian WebUI and API endpoints on localhost", async () => {
    const srv = await startSecureWebUiServer(tmpDir, 0);
    try {
      const base = `http://127.0.0.1:${srv.port}`;
      const htmlRes = await fetch(`${base}/`);
      expect(htmlRes.status).toBe(200);
      const html = await htmlRes.text();
      expect(html).toContain("MEGAMAN");
      expect(html).toContain("graph-canvas");

      const treeRes = await fetch(`${base}/api/tree`);
      const treeJson = (await treeRes.json()) as { files: Array<{ path: string }> };
      expect(treeJson.files.map((f) => f.path).sort()).toEqual(["alpha.md", "beta.md", "gamma.md"]);

      const badRes = await fetch(`${base}/api/file?path=../secret.txt`);
      expect(badRes.status).toBe(403);
    } finally {
      await srv.close();
    }
  });
});
