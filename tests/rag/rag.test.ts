// tests/rag/rag.test.ts
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { chunkMarkdown, extractTags, extractWikilinks } from "../../src/rag/chunker.js";
import { cosineSimilarity, embedText } from "../../src/rag/embeddings.js";
import { indexWorkspace } from "../../src/rag/indexer.js";
import { VectorStore } from "../../src/rag/vectorStore.js";
import type { VectorIndexData } from "../../src/rag/types.js";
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

  it("reports physical line ranges for trimmed Markdown chunks with LF and CRLF", () => {
    for (const eol of ["\n", "\r\n"]) {
      const md = ["", "  ", "# First", "Alpha", "", "## Second", "Beta", "", ""].join(eol);
      const chunks = chunkMarkdown("test.md", md);
      expect(chunks.map(c => [c.heading, c.startLine, c.endLine])).toEqual([
        ["First", 3, 4], ["Second", 6, 7],
      ]);
      expect(chunks.map(c => c.content)).toEqual(["# First" + eol + "Alpha", "## Second" + eol + "Beta"]);
    }
    const preamble = chunkMarkdown("notes.md", "  First note\n\n# Title\nMore");
    expect(preamble.map(c => [c.startLine, c.endLine])).toEqual([[1, 1], [3, 4]]);
  });

  it.each(["\n", "\r\n"])("keeps ordinary fenced examples in their real section (%j)", (eol) => {
    const lines = ["# Setup", "", "```text", "# example comment", "Some text [[Guide]] #example", "## example subsection", "```", "", "## Next", "Done"];
    const chunks = chunkMarkdown("test.md", lines.join(eol));
    expect(chunks.map(c => [c.heading, c.startLine, c.endLine])).toEqual([
      ["Setup", 1, 7], ["Next", 9, 10],
    ]);
    expect(chunks[0].content).toBe(lines.slice(0, 7).join(eol));
    expect(chunks[0].wikilinks).toEqual(["Guide"]);
    expect(chunks[0].tags).toEqual(["example"]);
  });

  it("matches a closing fence of the same marker and sufficient length", () => {
    const lines = ["# Setup", "````text", "```", "## nested example", "~~~~", "# still example", "`````", "## Next", "Done"];
    const chunks = chunkMarkdown("test.md", lines.join("\n"));
    expect(chunks.map(c => [c.heading, c.startLine, c.endLine])).toEqual([
      ["Setup", 1, 7], ["Next", 8, 9],
    ]);
    expect(chunks[0].content).toBe(lines.slice(0, 7).join("\n"));
  });

  it("keeps ordinary tilde fences and an unclosed fence intact", () => {
    const lines = ["# Setup", "  ~~~text", "## example", "  ~~~~", "## Next", "```text", "## remaining example"];
    const chunks = chunkMarkdown("test.md", lines.join("\n"));
    expect(chunks.map(c => [c.heading, c.startLine, c.endLine])).toEqual([
      ["Setup", 1, 4], ["Next", 5, 7],
    ]);
    expect(chunks[1].content).toBe(lines.slice(4).join("\n"));
  });

  it("does not open a code fence on an invalid backtick info string", () => {
    const md = ["# Setup", "```example`inline```", "## Next", "Done"].join("\n");
    expect(chunkMarkdown("test.md", md).map(c => [c.heading, c.startLine, c.endLine])).toEqual([
      ["Setup", 1, 2], ["Next", 3, 4],
    ]);
  });

  it("refreshes old section-relative citations from an otherwise unchanged warm cache", async () => {
    const first = await indexWorkspace(tmpDir);
    const data = JSON.parse(await readFile(first.store.indexFile, "utf8")) as VectorIndexData;
    const cite = data.entries.find(entry => entry.chunk.filePath === "alpha.md" && entry.chunk.heading === "فارسی");
    expect(cite).toBeDefined();
    expect([cite!.chunk.startLine, cite!.chunk.endLine]).toEqual([4, 5]);
    cite!.chunk.startLine = 1;
    cite!.chunk.endLine = 2;
    await writeFile(first.store.indexFile, JSON.stringify(data));
    const refreshed = await indexWorkspace(tmpDir);
    expect(refreshed.updated).toBe(1);
    const saved = JSON.parse(await readFile(first.store.indexFile, "utf8")) as VectorIndexData;
    expect(saved.entries.find(entry => entry.chunk.id === cite!.chunk.id)?.chunk).toMatchObject({ startLine: 4, endLine: 5 });
    expect((await indexWorkspace(tmpDir)).updated).toBe(0);
  });

  it("computes deterministic local embeddings for LTR and RTL text", () => {
    const v1 = embedText("معماری مگامن");
    const v2 = embedText("معماری مگامن");
    const v3 = embedText("completely unrelated topic");
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(1.0, 4);
    expect(cosineSimilarity(v1, v3)).toBeLessThan(0.5);
  });

  it("does not return arbitrary notes for a query with no embedding signal", async () => {
    const { store } = await indexWorkspace(tmpDir);
    expect(store.search("!!!???", 5)).toEqual([]);
    expect(store.search("   ", 5)).toEqual([]);
    expect(store.search("Vector search", 5)[0]?.filePath).toBe("beta.md");
    expect(store.search("معماری مگامن", 5)[0]?.filePath).toBe("alpha.md");
  });

  it("retrieves only indexed chunks for an exact relative document path", async () => {
    await mkdir(path.join(tmpDir, "docs"));
    await writeFile(path.join(tmpDir, "docs", "guide.md"), "# Introduction\nFirst note.\n\n## Details\nSecond note.", "utf8");
    await writeFile(path.join(tmpDir, "guide.md"), "# Different note\nA distinct root document.", "utf8");
    const { store } = await indexWorkspace(tmpDir);
    const hits = store.search("docs/guide.md", 5);
    expect(hits).toHaveLength(2);
    expect(hits.every(hit => hit.filePath === "docs/guide.md")).toBe(true);
    expect(hits.map(hit => hit.startLine).sort((a, b) => a - b)).toEqual([1, 4]);
    expect(hits[0].score).toBeGreaterThanOrEqual(hits[1].score);
    expect(store.search(" docs/guide.md ", 1)).toEqual(hits.slice(0, 1));
    expect(store.search("guide.md", 5).map(hit => hit.filePath)).toEqual(["guide.md"]);
    for (const query of ["docs/guide", "DOCS/guide.md", "Vector search", "معماری مگامن"]) {
      expect(store.search(query, 5)).toHaveLength(5);
    }
  });

  it("restricts an exact unique Markdown basename to its indexed document", async () => {
    await mkdir(path.join(tmpDir, "docs"));
    await writeFile(path.join(tmpDir, "docs", "Runbook.md"), "# Setup\nDatabase startup.\n\n## Steps\nLocal runner.");
    await writeFile(path.join(tmpDir, "docs", "فارسی.md"), "# شرح\nراهنمای محصول");
    await writeFile(path.join(tmpDir, "other.md"), "# Runbook.md\nRunbook.md Runbook.md فارسی.md");
    const { store } = await indexWorkspace(tmpDir);
    for (const [query, expected, count] of [
      ["Runbook.md", "docs/Runbook.md", 2],
      [" Runbook.md ", "docs/Runbook.md", 2],
      ["فارسی.md", "docs/فارسی.md", 1],
    ] as const) {
      const hits = store.search(query, 5);
      expect(hits).toHaveLength(count);
      expect(hits.every(hit => hit.filePath === expected)).toBe(true);
      expect(store.search(query, 1)).toEqual(hits.slice(0, 1));
    }
  });

  it("preserves broad search for ambiguous, missing and non-exact basename queries", () => {
    const store = new VectorStore(tmpDir);
    store.upsertFile("a/Shared.md", "# Alpha\nShared notes.");
    store.upsertFile("b/Shared.md", "");
    store.upsertFile("docs/Unique.md", "# Note\nUnique material.");
    store.upsertFile("docs/two words.md", "# Note\nTwo words.");
    store.upsertFile("other.md", "# Other\nGeneral material.");
    // An empty sibling still counts as an indexed file with the same basename.
    for (const query of ["Shared.md", "shared.md", "Missing.md", "Unique.MD", "Unique", "two words.md", "read Unique.md", "missing/Unique.md"]) {
      const results = store.search(query, 5);
      expect(results.length).toBeGreaterThan(1);
    }
    // Exact root path retains precedence over a nested sibling.
    store.upsertFile("Shared.md", "# Root\nRoot material.");
    expect(store.search("Shared.md", 5).map(hit => hit.filePath)).toEqual(["Shared.md"]);
    expect(store.search("a/Shared.md", 5).map(hit => hit.filePath)).toEqual(["a/Shared.md"]);
    store.removeFile("Shared.md");
    store.removeFile("b/Shared.md");
    expect(store.search("Shared.md", 5).map(hit => hit.filePath)).toEqual(["a/Shared.md"]);
  });

  it("matches Windows-style relative document paths to the same indexed chunks", async () => {
    await mkdir(path.join(tmpDir, "docs", "nested"), { recursive: true });
    await writeFile(path.join(tmpDir, "docs", "nested", "guide.md"), "# Intro\nFirst note.\n\n## Details\nSecond note.", "utf8");
    await writeFile(path.join(tmpDir, "guide.md"), "# Other guide\nDistinct root note.", "utf8");
    const { store } = await indexWorkspace(tmpDir);
    const expected = store.search("docs/nested/guide.md", 5);
    expect(expected).toHaveLength(2);
    expect(expected.every(hit => hit.filePath === "docs/nested/guide.md")).toBe(true);
    for (const query of [String.raw`docs\nested\guide.md`, String.raw`docs/nested\guide.md`, String.raw` docs\nested\guide.md `]) {
      expect(store.search(query, 5)).toEqual(expected);
      expect(store.search(query, 1)).toEqual(expected.slice(0, 1));
    }
    // Unknown document names and ordinary queries remain broad searches.
    for (const query of [String.raw`docs\nested\missing.md`, String.raw`docs\nested\guide`, "Vector search", "معماری مگامن"]) {
      expect(store.search(query, 5)).toHaveLength(5);
    }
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

  it("resolves wikilinks accurately across upsertFile, removeFile, and load", async () => {
    const store = new VectorStore(tmpDir);
    store.upsertFile("docs/Guide.md", "# Guide\nLinks to [[Shared]] and [[docs/sub/Note]].");
    store.upsertFile("dirA/shared.md", "# Shared A\nBack to [[Guide]].");
    store.upsertFile("dirB/shared.md", "# Shared B\nAnother shared note.");

    // Exact full-path and basename matches (case-insensitive, with or without .md, Windows separators)
    expect(store.resolveWikilink("docs/guide")).toBe("docs/Guide.md");
    expect(store.resolveWikilink("DOCS\\Guide.MD")).toBe("docs/Guide.md");
    expect(store.resolveWikilink("guide")).toBe("docs/Guide.md");
    expect(store.resolveWikilink("missing")).toBeNull();

    // Basename collision resolves to first inserted file; full path resolves specifically
    expect(store.resolveWikilink("shared")).toBe("dirA/shared.md");
    expect(store.resolveWikilink("dirb/shared")).toBe("dirB/shared.md");

    // Incremental upsert after index is already built
    store.upsertFile("docs/sub/Note.md", "# Note\nLinks to [[dirB/shared]].");
    expect(store.resolveWikilink("docs/sub/note")).toBe("docs/sub/Note.md");
    expect(store.resolveWikilink("note")).toBe("docs/sub/Note.md");

    // Removing the first colliding file promotes the remaining file for basename lookup
    expect(store.removeFile("dirA/shared.md")).toBe(true);
    expect(store.resolveWikilink("dira/shared")).toBeNull();
    expect(store.resolveWikilink("shared")).toBe("dirB/shared.md");

    const related = store.getRelatedNotes("docs/Guide.md");
    expect(related.some((r) => r.filePath === "dirB/shared.md" && r.relation === "outgoing")).toBe(true);
    expect(related.some((r) => r.filePath === "docs/sub/Note.md" && r.relation === "outgoing")).toBe(true);

    const graph = store.getGraph();
    expect(graph.edges).toEqual(
      expect.arrayContaining([
        { source: "docs/Guide.md", target: "dirB/shared.md", type: "wikilink" },
        { source: "docs/Guide.md", target: "docs/sub/Note.md", type: "wikilink" },
        { source: "docs/sub/Note.md", target: "dirB/shared.md", type: "wikilink" },
      ]),
    );

    // Persisting and reloading into a fresh and an already-populated store keeps index in sync
    await store.save();

    const reloaded = new VectorStore(tmpDir);
    reloaded.upsertFile("stale.md", "# Stale");
    expect(reloaded.resolveWikilink("stale")).toBe("stale.md");
    expect(await reloaded.load()).toBe(true);
    expect(reloaded.resolveWikilink("stale")).toBeNull();
    expect(reloaded.resolveWikilink("shared")).toBe("dirB/shared.md");
    expect(reloaded.resolveWikilink("docs/guide")).toBe("docs/Guide.md");
  });

  it("writes concurrent saves to unique temporary files and leaves a valid index", async () => {
    const store = new VectorStore(tmpDir);
    store.upsertFile("concurrent.md", "# Concurrent\nSaved safely in parallel.");

    await Promise.all(Array.from({ length: 16 }, () => store.save()));

    const indexPath = path.join(tmpDir, ".megaman", "vectors", "index.json");
    const parsed = JSON.parse(await readFile(indexPath, "utf8")) as {
      entries: unknown[];
      files: Record<string, unknown>;
    };
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.files["concurrent.md"]).toBeDefined();

    const files = await readdir(path.dirname(indexPath));
    expect(files.filter((file) => file.startsWith("index.json.tmp-")).length).toBe(0);
  });
});
