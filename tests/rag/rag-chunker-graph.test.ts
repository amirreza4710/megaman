import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { chunkParsedNote } from "../../src/rag/chunker.js";
import { MegamanIndexStore } from "../../src/rag/index-store.js";
import { parseMarkdownNote } from "../../src/rag/markdown-parser.js";

const tmpDirs: string[] = [];

afterEach(() => {
  for (const d of tmpDirs.splice(0)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe("Megaman .megaman/ Parser, Chunker & Hybrid Graph Store", () => {
  it("parses frontmatter, Persian wikilinks, and keeps code blocks atomic", () => {
    const md = `---
id: security-local-ui
title: قوانین امنیتی سرور محلی WebUI
type: rule
priority: critical
status: active
tags: [security, webui]
---

# قوانین امنیتی

این قوانین بر پایه [[THREAT_MODEL|مدل تهدید مگامن]] و [[ghost-note]] است.

\`\`\`ts
const host = "127.0.0.1";
const port = 4710;
\`\`\`
`;
    const parsed = parseMarkdownNote(".megaman/rules/security-local-ui.md", md);
    expect(parsed.frontmatter.id).toBe("security-local-ui");
    expect(parsed.frontmatter.priority).toBe("critical");
    expect(parsed.links.length).toBe(2);
    expect(parsed.links[0].alias).toBe("مدل تهدید مگامن");

    const chunks = chunkParsedNote(parsed);
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].embeddingText).toContain("passage: [rule | critical] security-local-ui >");
    expect(chunks.some((c) => c.content.includes('const host = "127.0.0.1";'))).toBe(true);
  });

  it("builds incremental manifest, ghost nodes, and ranks critical rules higher", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-rag-"));
    tmpDirs.push(tmp);
    const store = new MegamanIndexStore(tmp);

    const files = [
      {
        filePath: ".megaman/rules/security-local-ui.md",
        content: `---\nid: security-local-ui\ntitle: امنیت لوکال\ntype: rule\npriority: critical\nstatus: active\n---\n# امنیت\nسرور محلی باید روی 127.0.0.1 اجرا شود و به [[ollama-adapter]] متصل شود.`,
      },
      {
        filePath: ".megaman/sessions/s1.md",
        content: `---\nid: session-1\ntitle: نشست تست\ntype: session\npriority: low\nstatus: active\n---\n# نشست\nبررسی [[security-local-ui|قوانین امنیت]] برای سرور.`,
      },
    ];

    const res1 = store.indexFiles(files);
    expect(res1.updated).toBe(2);

    const res2 = store.indexFiles(files);
    expect(res2.updated).toBe(0);

    const graph = store.getGraph();
    expect(graph.nodes.some((n) => n.id === "ollama-adapter" && n.ghost === true)).toBe(true);

    const hits = store.search("127.0.0.1 امنیت سرور", 3);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].chunk.noteId).toBe("security-local-ui");
  });
});
