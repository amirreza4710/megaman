import { mkdir, readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { collectMarkdownFiles, indexWorkspace, RAG_LIMITS } from "../../src/rag/indexer.js";
import { SecurityError } from "../../src/security/errors.js";

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function tempWorkspace(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "megaman-index-hardening-"));
  dirs.push(dir);
  return dir;
}

describe("RAG index hardening", () => {
  it("excludes SOUL and legacy local preferences from collection and vector-store writes while keeping ordinary Markdown", async () => {
    const dir = await tempWorkspace();
    await writeFile(path.join(dir, "SOUL.md"), "# Private behavioral constitution", "utf8");
    await mkdir(path.join(dir, "nested"), { recursive: true });
    await writeFile(path.join(dir, "nested", "SOUL.MD"), "# Nested constitution", "utf8");
    await writeFile(path.join(dir, "SOUL.local.md"), "# Legacy local preference", "utf8");
    await writeFile(path.join(dir, "nested", "SOUL.LOCAL.MD"), "# Nested legacy preference", "utf8");
    await writeFile(path.join(dir, "ordinary.md"), "# Ordinary note", "utf8");

    await expect(collectMarkdownFiles(dir)).resolves.toEqual(["ordinary.md"]);
    const result = await indexWorkspace(dir);
    expect(result.stats.totalFiles).toBe(1);
    const persisted = JSON.parse(await readFile(path.join(dir, ".megaman/vectors/index.json"), "utf8")) as {
      files: Record<string, unknown>;
    };
    expect(Object.keys(persisted.files)).toEqual(["ordinary.md"]);
  });

  it("serializes concurrent indexing and leaves a valid single snapshot", async () => {
    const dir = await tempWorkspace();
    await writeFile(path.join(dir, "note.md"), "# Note\nConcurrent indexing must be safe.", "utf8");

    const results = await Promise.all([indexWorkspace(dir), indexWorkspace(dir), indexWorkspace(dir)]);
    expect(results.map((result) => result.stats.totalFiles)).toEqual([1, 1, 1]);
    const persisted = JSON.parse(await readFile(path.join(dir, ".megaman/vectors/index.json"), "utf8")) as {
      files: Record<string, unknown>;
      entries: unknown[];
    };
    expect(Object.keys(persisted.files)).toEqual(["note.md"]);
    expect(persisted.entries.length).toBeGreaterThan(0);
  });

  it("fails closed when a Markdown file exceeds the resource limit", async () => {
    const dir = await tempWorkspace();
    await writeFile(path.join(dir, "oversized.md"), "x".repeat(RAG_LIMITS.maxFileBytes + 1), "utf8");
    await expect(indexWorkspace(dir)).rejects.toMatchObject({ code: "E_RESOURCE_LIMIT" } satisfies Partial<SecurityError>);
  });

  it("indexes a bounded representative workspace within the benchmark budget", async () => {
    const dir = await tempWorkspace();
    await Promise.all(
      Array.from({ length: 250 }, (_, i) =>
        writeFile(path.join(dir, `note-${i}.md`), `# Note ${i}\nLocal RAG benchmark content ${i}.`, "utf8"),
      ),
    );
    const started = performance.now();
    const result = await indexWorkspace(dir);
    const elapsedMs = performance.now() - started;
    expect(result.stats.totalFiles).toBe(250);
    expect(elapsedMs).toBeLessThan(5_000);
  });
});
