// src/rag/indexer.ts
import { watch, type FSWatcher } from "node:fs";
import { open, readdir } from "node:fs/promises";
import path from "node:path";
import { SecurityError } from "../security/errors.js";
import type { IndexStats } from "./types.js";
import { toPosix, VectorStore } from "./vectorStore.js";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  ".megaman",
  ".gemini",
  ".next",
  "coverage",
]);

export function isExcludedMarkdownPath(filePath: string): boolean {
  const normalized = toPosix(filePath).toLowerCase();
  const basename = path.posix.basename(normalized);
  return basename === "soul.md" || basename === "soul.local.md";
}

/** Conservative local-first bounds; these prevent accidental workspace-wide DoS. */
export const RAG_LIMITS = Object.freeze({
  maxFiles: 10_000,
  maxFileBytes: 1_048_576,
  maxTotalBytes: 20 * 1_048_576,
});

const indexLocks = new Map<string, Promise<unknown>>();

async function readBoundedUtf8(filePath: string, maxBytes: number): Promise<string> {
  const handle = await open(filePath, "r");
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (total <= maxBytes) {
      const buffer = Buffer.allocUnsafe(Math.min(64 * 1024, maxBytes + 1 - total));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, null);
      if (bytesRead === 0) break;
      total += bytesRead;
      chunks.push(buffer.subarray(0, bytesRead));
    }
  } finally {
    await handle.close();
  }
  if (total > maxBytes) {
    throw new SecurityError("E_RESOURCE_LIMIT", `${filePath} exceeds ${maxBytes} bytes`);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function collectMarkdownFiles(rootDir: string): Promise<string[]> {
  const results: string[] = [];

  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
        const relativePath = toPosix(path.relative(rootDir, fullPath));
        if (isExcludedMarkdownPath(relativePath)) continue;
        results.push(relativePath);
        if (results.length > RAG_LIMITS.maxFiles) {
          throw new SecurityError("E_RESOURCE_LIMIT", `RAG index exceeds ${RAG_LIMITS.maxFiles} Markdown files`);
        }
      }
    }
  }

  await walk(rootDir);
  return results.sort();
}

async function indexWorkspaceUnlocked(
  rootDir: string,
  existingStore?: VectorStore,
): Promise<{ store: VectorStore; stats: IndexStats; updated: number; removed: number }> {
  const store = existingStore ?? new VectorStore(rootDir);
  await store.load();

  const mdFiles = await collectMarkdownFiles(rootDir);
  const currentSet = new Set(mdFiles);
  let updated = 0;
  let removed = 0;
  let totalBytes = 0;

  for (const indexed of store.getIndexedFiles()) {
    if (!currentSet.has(indexed)) {
      if (store.removeFile(indexed)) removed++;
    }
  }

  for (const relPath of mdFiles) {
    const fullPath = path.join(rootDir, relPath);
    try {
      const content = await readBoundedUtf8(fullPath, RAG_LIMITS.maxFileBytes);
      const fileBytes = Buffer.byteLength(content, "utf8");
      totalBytes += fileBytes;
      if (totalBytes > RAG_LIMITS.maxTotalBytes) {
        throw new SecurityError("E_RESOURCE_LIMIT", `RAG index exceeds ${RAG_LIMITS.maxTotalBytes} total bytes`);
      }
      if (store.upsertFile(relPath, content)) {
        updated++;
      }
    } catch (error) {
      if (error instanceof SecurityError) throw error;
      // Never keep a disk-cached entry for a source we could not verify.
      if (store.removeFile(relPath)) removed++;
    }
  }

  if (updated > 0 || removed > 0 || mdFiles.length === 0) {
    await store.save();
  }

  return { store, stats: store.getStats(), updated, removed };
}

/** Serialize index passes per workspace, preventing lost updates and corrupt snapshots. */
export async function indexWorkspace(
  rootDir: string,
  existingStore?: VectorStore,
): Promise<{ store: VectorStore; stats: IndexStats; updated: number; removed: number }> {
  const key = path.resolve(rootDir);
  const previous = indexLocks.get(key) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(() => indexWorkspaceUnlocked(rootDir, existingStore));
  indexLocks.set(key, current);
  try {
    return await current;
  } finally {
    if (indexLocks.get(key) === current) indexLocks.delete(key);
  }
}

export function watchWorkspace(
  rootDir: string,
  store: VectorStore,
  onUpdate?: (relPath: string) => void,
): FSWatcher {
  const timers = new Map<string, NodeJS.Timeout>();

  return watch(rootDir, { recursive: true }, (_event, filename) => {
    if (!filename) return;
    const rel = toPosix(filename.toString());
    if (!rel.toLowerCase().endsWith(".md") || isExcludedMarkdownPath(rel)) return;
    if (rel.split("/").some((seg) => IGNORED_DIRS.has(seg))) return;

    const prev = timers.get(rel);
    if (prev) clearTimeout(prev);

    timers.set(
      rel,
      setTimeout(async () => {
        timers.delete(rel);
        const fullPath = path.join(rootDir, rel);
        try {
          const content = await readBoundedUtf8(fullPath, RAG_LIMITS.maxFileBytes);
          if (store.upsertFile(rel, content)) {
            await store.save();
            onUpdate?.(rel);
          }
        } catch {
          if (store.removeFile(rel)) {
            await store.save();
            onUpdate?.(rel);
          }
        }
      }, 250),
    );
  });
}
