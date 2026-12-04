// src/rag/indexer.ts
import { watch, type FSWatcher } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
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
        results.push(toPosix(path.relative(rootDir, fullPath)));
      }
    }
  }

  await walk(rootDir);
  return results.sort();
}

export async function indexWorkspace(
  rootDir: string,
  existingStore?: VectorStore,
): Promise<{ store: VectorStore; stats: IndexStats; updated: number; removed: number }> {
  const store = existingStore ?? new VectorStore(rootDir);
  await store.load();

  const mdFiles = await collectMarkdownFiles(rootDir);
  const currentSet = new Set(mdFiles);
  let updated = 0;
  let removed = 0;

  for (const indexed of store.getIndexedFiles()) {
    if (!currentSet.has(indexed)) {
      if (store.removeFile(indexed)) removed++;
    }
  }

  for (const relPath of mdFiles) {
    const fullPath = path.join(rootDir, relPath);
    try {
      const [content, st] = await Promise.all([readFile(fullPath, "utf8"), stat(fullPath)]);
      if (store.upsertFile(relPath, content, st.mtimeMs)) {
        updated++;
      }
    } catch {
      // Skip unreadable file
    }
  }

  if (updated > 0 || removed > 0 || mdFiles.length === 0) {
    await store.save();
  }

  return { store, stats: store.getStats(), updated, removed };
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
    if (!rel.toLowerCase().endsWith(".md")) return;
    if (rel.split("/").some((seg) => IGNORED_DIRS.has(seg))) return;

    const prev = timers.get(rel);
    if (prev) clearTimeout(prev);

    timers.set(
      rel,
      setTimeout(async () => {
        timers.delete(rel);
        const fullPath = path.join(rootDir, rel);
        try {
          const [content, st] = await Promise.all([readFile(fullPath, "utf8"), stat(fullPath)]);
          if (store.upsertFile(rel, content, st.mtimeMs)) {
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
