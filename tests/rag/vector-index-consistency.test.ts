import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { VectorStore } from "../../src/rag/vectorStore.js";
import { indexWorkspace } from "../../src/rag/indexer.js";
import type { VectorIndexData } from "../../src/rag/types.js";

describe("persisted vector index consistency", () => {
  let root: string;
  let store: VectorStore;
  let data: VectorIndexData;
  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "megaman-rag-consistency-"));
    await writeFile(path.join(root, "real.md"), "# Real\nActual note.");
    store = (await indexWorkspace(root)).store;
    data = JSON.parse(await readFile(store.indexFile, "utf8")) as VectorIndexData;
  });
  afterEach(async () => rm(root, { recursive: true, force: true }));

  it("rejects orphaned chunks and rebuilds exclusively from workspace Markdown", async () => {
    const orphan = structuredClone(data.entries[0]);
    orphan.chunk.filePath = "ghost.md";
    orphan.chunk.id = "orphan";
    orphan.chunk.content = "synthetic orphan canary";
    data.entries.push(orphan);
    await writeFile(store.indexFile, JSON.stringify(data));
    const reloaded = new VectorStore(root);
    expect(await reloaded.load()).toBe(false);
    expect(reloaded.search("synthetic orphan canary")).toEqual([]);
    const rebuilt = await indexWorkspace(root);
    expect(rebuilt.updated).toBe(1);
    expect(rebuilt.store.search("synthetic orphan canary").map(x => x.filePath)).toEqual(["real.md"]);
    expect(JSON.parse(await readFile(store.indexFile, "utf8")).entries).toHaveLength(1);
  });

  it("rejects unreferenced or duplicated chunks for an existing indexed file", async () => {
    for (const duplicate of [false, true]) {
      const corrupted = structuredClone(data);
      const copy = structuredClone(data.entries[0]);
      if (!duplicate) copy.chunk.id = "unreferenced";
      corrupted.entries.push(copy);
      await writeFile(store.indexFile, JSON.stringify(corrupted));
      expect(await new VectorStore(root).load()).toBe(false);
    }
  });

  it("clears prior in-memory cache when persisted metadata is malformed or incomplete", async () => {
    expect(store.search("actual note")).not.toEqual([]);
    const broken = structuredClone(data);
    broken.files["real.md"].chunkIds.push("missing");
    await writeFile(store.indexFile, JSON.stringify(broken));
    expect(await store.load()).toBe(false);
    expect(store.search("actual note")).toEqual([]);
    expect(store.getIndexedFiles()).toEqual([]);
  });

  it("rejects a malformed vector or inconsistent file metadata", async () => {
    const wrongDimension = structuredClone(data);
    wrongDimension.entries[0].vector = [1];
    await writeFile(store.indexFile, JSON.stringify(wrongDimension));
    expect(await new VectorStore(root).load()).toBe(false);
    const wrongFile = structuredClone(data);
    wrongFile.files["real.md"].filePath = "other.md";
    await writeFile(store.indexFile, JSON.stringify(wrongFile));
    expect(await new VectorStore(root).load()).toBe(false);
  });

  it("preserves valid cache and incremental index behavior", async () => {
    const reloaded = new VectorStore(root);
    expect(await reloaded.load()).toBe(true);
    expect(reloaded.search("actual note")[0]?.filePath).toBe("real.md");
    expect((await indexWorkspace(root)).updated).toBe(0);
  });
});
