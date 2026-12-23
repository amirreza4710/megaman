import fs from "node:fs";
import { mkdir, mkdtemp, open, readFile, rm, truncate, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VectorStore } from "../../src/rag/vectorStore.js";
import { MegamanIndexStore } from "../../src/rag/index-store.js";
import { RAG_CACHE_LIMITS, readBoundedCache, readBoundedCacheSync } from "../../src/rag/cache-bounds.js";

const roots: string[] = [];
async function fixture(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "megaman-cache-bounds-"));
  roots.push(root);
  await mkdir(path.join(root, ".megaman", "state"), { recursive: true });
  await mkdir(path.join(root, ".megaman", "vectors"), { recursive: true });
  return root;
}
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("RAG persisted JSON byte limits", () => {
  it("rejects an oversized local vector index before reading or parsing it", async () => {
    const root = await fixture();
    const store = new VectorStore(root);
    // Sparse synthetic file; the guard must reject based on descriptor size.
    await writeFile(store.indexFile, "{}");
    await truncate(store.indexFile, 64 * 1024 * 1024 + 1);
    await expect(store.load()).rejects.toMatchObject({ code: "E_RESOURCE_LIMIT" });
    expect(store.getIndexedFiles()).toEqual([]);
  });

  it.each([
    ["state", "index-manifest.json", 8],
    ["state", "graph-cache.json", 8],
    ["vectors", "chunks.json", 64],
  ])("rejects oversized WebUI cache %s/%s before parsing", async (dir, name, limitMiB) => {
    const root = await fixture();
    const file = path.join(root, ".megaman", dir, name);
    await writeFile(file, "{}");
    await truncate(file, limitMiB * 1024 * 1024 + 1);
    const readWhole = vi.spyOn(fs, "readFileSync");
    expect(() => new MegamanIndexStore(root)).toThrow(expect.objectContaining({ code: "E_RESOURCE_LIMIT" }));
    expect(readWhole).not.toHaveBeenCalled();
  });

  it("detects growth after a descriptor size observation, sync and async", async () => {
    const root = await fixture();
    // Create each synthetic file exclusively and mutate it through the same
    // descriptor. No path-based reopen or check/use race is needed.
    const handle = await open(path.join(root, "growing-async.json"), "wx+");
    try {
      await handle.write(Buffer.from("12"), 0, 2, 0);
      const observedSize = (await handle.stat()).size;
      await handle.write(Buffer.from("34"), 0, 2, 2);
      await expect(readBoundedCache(handle, observedSize, 8)).rejects.toMatchObject({ code: "E_RESOURCE_LIMIT" });
    } finally {
      await handle.close();
    }
    const fd = fs.openSync(path.join(root, "growing-sync.json"), "wx+");
    try {
      fs.writeSync(fd, Buffer.from("12"), 0, 2, 0);
      const observedSize = fs.fstatSync(fd).size;
      fs.writeSync(fd, Buffer.from("34"), 0, 2, 2);
      expect(() => readBoundedCacheSync(fd, observedSize, 8)).toThrow(expect.objectContaining({ code: "E_RESOURCE_LIMIT" }));
    } finally {
      fs.closeSync(fd);
    }
    const exact = await open(path.join(root, "exact.json"), "wx+");
    try {
      await exact.write(Buffer.from("1234"), 0, 4, 0);
      const observedSize = (await exact.stat()).size;
      await expect(readBoundedCache(exact, observedSize, 4)).resolves.toBe("1234");
    } finally {
      await exact.close();
    }
  });

  it("rejects an oversize serialized local index without replacing the previous file", async () => {
    const root = await fixture();
    const store = new VectorStore(root);
    store.upsertFile("real.md", "# Real");
    await store.save();
    const previous = await readFile(store.indexFile, "utf8");
    store.upsertFile("real.md", "# Real\nsynthetic write size canary");
    const byteLength = Buffer.byteLength.bind(Buffer);
    vi.spyOn(Buffer, "byteLength").mockImplementation((value, encoding) =>
      typeof value === "string" && value.includes("synthetic write size canary")
        ? RAG_CACHE_LIMITS.vectorIndex + 1 : byteLength(value, encoding));
    await expect(store.save()).rejects.toMatchObject({ code: "E_RESOURCE_LIMIT" });
    expect(await readFile(store.indexFile, "utf8")).toBe(previous);
  });

  it("checks all WebUI serialized sizes before replacing any cache file", async () => {
    const root = await fixture();
    const store = new MegamanIndexStore(root);
    store.indexFiles([{ filePath: "real.md", content: "# Original" }]);
    const files = [
      path.join(root, ".megaman", "state", "index-manifest.json"),
      path.join(root, ".megaman", "vectors", "chunks.json"),
      path.join(root, ".megaman", "state", "graph-cache.json"),
    ];
    const previous = await Promise.all(files.map(file => readFile(file, "utf8")));
    const byteLength = Buffer.byteLength.bind(Buffer);
    vi.spyOn(Buffer, "byteLength").mockImplementation((value, encoding) =>
      typeof value === "string" && value.includes('"nodes"') && value.includes('"edges"')
        ? RAG_CACHE_LIMITS.webuiGraph + 1 : byteLength(value, encoding));
    expect(() => store.indexFiles([{ filePath: "real.md", content: "# Modified" }]))
      .toThrow(expect.objectContaining({ code: "E_RESOURCE_LIMIT" }));
    expect(await Promise.all(files.map(file => readFile(file, "utf8")))).toEqual(previous);
  });

  it("keeps normal local and WebUI cache round trips intact", async () => {
    const root = await fixture();
    const store = new VectorStore(root);
    store.upsertFile("real.md", "# Real\nBounded cache.");
    await store.save();
    expect(await new VectorStore(root).load()).toBe(true);
    const web = new MegamanIndexStore(root);
    web.indexFiles([{ filePath: "real.md", content: "# Real\nBounded cache." }]);
    expect(new MegamanIndexStore(root).getGraph().nodes.length).toBe(1);
  });
});
