// src/rag/vectorStore.ts
import { constants } from "node:fs";
import { randomUUID } from "node:crypto";
import { mkdir, open, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { SecurityError } from "../security/errors.js";
import { assertCacheByteLimit, RAG_CACHE_LIMITS, readBoundedCache } from "./cache-bounds.js";
import { assertSafeWorkspaceDirectory, assertSafeWorkspacePath, validateNotePath } from "../security/pathValidator.js";
import { chunkMarkdown, extractTags, extractWikilinks, hashContent } from "./chunker.js";
import { cosineSimilarity, EMBEDDING_DIM, embedText } from "./embeddings.js";
import type {
  GraphEdge,
  GraphNode,
  IndexStats,
  KnowledgeGraph,
  RelatedNote,
  SearchResult,
  VectorIndexData,
  VectorEntry,
} from "./types.js";

const INDEX_VERSION = 1;
const O_NOFOLLOW = constants.O_NOFOLLOW ?? 0;
const STORE_DIR_REL = path.join(".megaman", "vectors");
const INDEX_FILE_REL = path.join(STORE_DIR_REL, "index.json");

export function toPosix(p: string): string {
  return p.replace(/\\/g, "/");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** A cache is only reusable when every declared chunk and its owning file agree. */
function isConsistentIndex(value: unknown): value is VectorIndexData {
  if (!isRecord(value) || value.version !== INDEX_VERSION || value.dimension !== EMBEDDING_DIM ||
      !isRecord(value.files) || !Array.isArray(value.entries)) return false;

  const owners = new Map<string, string>();
  for (const [filePath, file] of Object.entries(value.files)) {
    if (validateNotePath(filePath) !== filePath || !isRecord(file) || file.filePath !== filePath ||
        typeof file.hash !== "string" || !/^[a-f0-9]{64}$/.test(file.hash) ||
        typeof file.mtimeMs !== "number" || !Number.isFinite(file.mtimeMs) ||
        !isStringArray(file.chunkIds) || !isStringArray(file.wikilinks) || !isStringArray(file.tags)) return false;
    for (const id of file.chunkIds) {
      if (!id || owners.has(id)) return false;
      owners.set(id, filePath);
    }
  }

  for (const entry of value.entries) {
    if (!isRecord(entry) || !isRecord(entry.chunk) || !Array.isArray(entry.vector) ||
        entry.vector.length !== EMBEDDING_DIM ||
        !entry.vector.every((n) => typeof n === "number" && Number.isFinite(n))) return false;
    const chunk = entry.chunk;
    if (typeof chunk.id !== "string" || typeof chunk.filePath !== "string" ||
        owners.get(chunk.id) !== chunk.filePath ||
        typeof chunk.heading !== "string" || typeof chunk.content !== "string" ||
        !isStringArray(chunk.wikilinks) || !isStringArray(chunk.tags) ||
        typeof chunk.startLine !== "number" || !Number.isSafeInteger(chunk.startLine) || chunk.startLine < 1 ||
        typeof chunk.endLine !== "number" || !Number.isSafeInteger(chunk.endLine) || chunk.endLine < chunk.startLine) return false;
    // Consume each declared ID exactly once: duplicate or orphan entries fail.
    owners.delete(chunk.id);
  }
  return owners.size === 0;
}

export class VectorStore {
  public readonly storeDir: string;
  public readonly indexFile: string;
  private data: VectorIndexData = {
    version: INDEX_VERSION,
    dimension: EMBEDDING_DIM,
    files: {},
    entries: [],
  };
  private wikilinkIndex: Map<string, string> | null = null;
  // A structurally valid disk cache is not evidence of source authenticity.
  // Track only disk-loaded entries until each source file is re-derived.
  private unverifiedFiles = new Set<string>();
  private loadedEntries = new Map<string, VectorEntry>();
  private saveCommitQueue: Promise<void> = Promise.resolve();

  constructor(public readonly rootDir: string) {
    this.storeDir = path.join(rootDir, ".megaman", "vectors");
    this.indexFile = path.join(this.storeDir, "index.json");
  }

  async load(): Promise<boolean> {
    // Never serve a previous snapshot if the persisted cache is missing or invalid.
    this.data = { version: INDEX_VERSION, dimension: EMBEDDING_DIM, files: {}, entries: [] };
    this.wikilinkIndex = null;
    this.unverifiedFiles.clear();
    this.loadedEntries.clear();
    const checked = assertSafeWorkspacePath(this.rootDir, INDEX_FILE_REL);
    if (!checked.exists) return false;

    let raw: string;
    try {
      const handle = await open(checked.resolvedPath, constants.O_RDONLY | O_NOFOLLOW);
      try {
        const stat = await handle.stat();
        if (!stat.isFile()) {
          throw new SecurityError("E_PATH_FORBIDDEN", "Target path must be a regular file");
        }
        raw = await readBoundedCache(handle, stat.size, RAG_CACHE_LIMITS.vectorIndex);
      } finally {
        await handle.close();
      }
    } catch (error) {
      if (error instanceof SecurityError) throw error;
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === "ELOOP" || code === "ENOTDIR") {
        throw new SecurityError("E_PATH_FORBIDDEN", "Symbolic links are not allowed in workspace paths");
      }
      return false;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (isConsistentIndex(parsed)) {
        this.data = parsed;
        this.unverifiedFiles = new Set(Object.keys(parsed.files));
        this.loadedEntries = new Map(parsed.entries.map((entry) => [entry.chunk.id, entry]));
        this.wikilinkIndex = null;
        return true;
      }
    } catch {
      // Corrupt or inconsistent index; caller can rebuild from the workspace
    }
    return false;
  }

  async save(): Promise<void> {
    const serialized = JSON.stringify(this.data);
    assertCacheByteLimit(Buffer.byteLength(serialized, "utf8"), RAG_CACHE_LIMITS.vectorIndex);
    const preMkdirDir = assertSafeWorkspaceDirectory(this.rootDir, STORE_DIR_REL);
    await mkdir(preMkdirDir.resolvedPath, { recursive: true });
    const postMkdirDir = assertSafeWorkspaceDirectory(this.rootDir, STORE_DIR_REL);
    assertSafeWorkspacePath(this.rootDir, INDEX_FILE_REL);

    const tmpPath = path.join(postMkdirDir.resolvedPath, `index.json.tmp-${randomUUID()}`);
    try {
      await writeFile(tmpPath, serialized, { encoding: "utf8", flag: "wx" });
    } catch (error) {
      await this.cleanupTempFile(tmpPath);
      throw error;
    }

    const commit = this.saveCommitQueue.then(() => this.commitTempFile(tmpPath));
    this.saveCommitQueue = commit.catch(() => undefined);
    try {
      await commit;
    } catch (error) {
      await this.cleanupTempFile(tmpPath);
      throw error;
    }
  }

  private async commitTempFile(tmpPath: string): Promise<void> {
    const preRename = assertSafeWorkspacePath(this.rootDir, INDEX_FILE_REL);
    try {
      await rename(tmpPath, preRename.resolvedPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EPERM" && code !== "EEXIST" && code !== "ENOTEMPTY") throw error;
      const retryTarget = assertSafeWorkspacePath(this.rootDir, INDEX_FILE_REL);
      await unlink(retryTarget.resolvedPath).catch((unlinkError) => {
        if ((unlinkError as NodeJS.ErrnoException).code !== "ENOENT") throw unlinkError;
      });
      const finalTarget = assertSafeWorkspacePath(this.rootDir, INDEX_FILE_REL);
      await rename(tmpPath, finalTarget.resolvedPath);
    }
  }

  private async cleanupTempFile(tmpPath: string): Promise<void> {
    await unlink(tmpPath).catch((cleanupError) => {
      if ((cleanupError as NodeJS.ErrnoException).code !== "ENOENT") throw cleanupError;
    });
  }

  hasFileHash(relPath: string, hash: string): boolean {
    const norm = toPosix(relPath);
    return this.data.files[norm]?.hash === hash;
  }

  getIndexedFiles(): string[] {
    return Object.keys(this.data.files).sort();
  }

  private clearUnverified(filePath: string): void {
    if (!this.unverifiedFiles.delete(filePath)) return;
    for (const id of this.data.files[filePath]?.chunkIds ?? []) {
      this.loadedEntries.delete(id);
    }
  }

  upsertFile(relPath: string, content: string, mtimeMs = Date.now()): boolean {
    const norm = toPosix(relPath);
    const hash = hashContent(content);
    const previous = this.data.files[norm];
    const needsVerification = this.unverifiedFiles.has(norm);
    if (previous?.hash === hash && !needsVerification) return false;

    const entries = chunkMarkdown(norm, content).map((chunk) => ({
      chunk,
      vector: embedText(`${chunk.heading}\n${chunk.content}`),
    }));
    const chunkIds = entries.map((entry) => entry.chunk.id);
    const wikilinks = extractWikilinks(content);
    const tags = extractTags(content);

    // Re-derive even when the disk cache claims the correct file hash.
    // The format is generated by this store; mismatched content or vector
    // values (or metadata) are replaced, not served as verified results.
    const verified = needsVerification && previous?.hash === hash &&
      JSON.stringify(previous.chunkIds) === JSON.stringify(chunkIds) &&
      JSON.stringify(previous.wikilinks) === JSON.stringify(wikilinks) &&
      JSON.stringify(previous.tags) === JSON.stringify(tags) &&
      entries.every((entry) => {
        const cached = this.loadedEntries.get(entry.chunk.id);
        return cached !== undefined &&
          JSON.stringify(cached.chunk) === JSON.stringify(entry.chunk) &&
          cached.vector.every((value, i) => value === entry.vector[i]);
      });
    this.clearUnverified(norm);
    if (verified) return false;

    // Remove previous entries for this file and replace with source-derived entries.
    this.data.entries = this.data.entries.filter((e) => e.chunk.filePath !== norm);
    for (const entry of entries) this.data.entries.push(entry);

    const existed = previous !== undefined;
    this.data.files[norm] = { filePath: norm, hash, mtimeMs, chunkIds, wikilinks, tags };
    if (!existed && this.wikilinkIndex !== null) {
      this.indexFileWikilinkKeys(this.wikilinkIndex, norm);
    }
    return true;
  }

  removeFile(relPath: string): boolean {
    const norm = toPosix(relPath);
    if (!this.data.files[norm]) return false;
    this.clearUnverified(norm);
    delete this.data.files[norm];
    this.data.entries = this.data.entries.filter((e) => e.chunk.filePath !== norm);
    this.wikilinkIndex = null;
    return true;
  }

  search(query: string, topK = 5): SearchResult[] {
    if (!query.trim() || this.data.entries.length === 0) return [];
    // Exact indexed relative paths accept either path separator. Normalize only
    // when an indexed document matches; ordinary queries retain original scoring.
    // This compares index keys, never accesses the filesystem.
    const exactPath = toPosix(query.trim());
    const exactEntries = this.data.entries.filter((entry) => entry.chunk.filePath === exactPath);
    let candidates = exactEntries.length > 0 ? exactEntries : this.data.entries;
    // A bare, case-sensitive Markdown filename resolves only when unique among
    // indexed files (including those without chunks). Ambiguity stays a broad query.
    if (exactEntries.length === 0 && exactPath.length > 3 && exactPath.endsWith(".md") && !/[\s/\\]/.test(exactPath)) {
      const matches = Object.keys(this.data.files).filter(filePath => path.posix.basename(filePath) === exactPath);
      if (matches.length === 1) candidates = this.data.entries.filter(entry => entry.chunk.filePath === matches[0]);
    }
    const scoringQuery = exactEntries.length > 0 ? toPosix(query) : query;
    const qVec = embedText(scoringQuery);
    if (qVec.every((value) => value === 0)) return [];
    const qTerms = scoringQuery.toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
    const scored = candidates.map((entry) => {
      let score = cosineSimilarity(qVec, entry.vector);
      const hay = `${entry.chunk.heading}\n${entry.chunk.content}`.toLowerCase();
      for (const term of qTerms) {
        if (hay.includes(term)) score += 0.08;
      }
      return { entry, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK).map(({ entry, score }) => ({
      filePath: entry.chunk.filePath,
      heading: entry.chunk.heading,
      content: entry.chunk.content,
      score: Number(score.toFixed(4)),
      wikilinks: entry.chunk.wikilinks,
      startLine: entry.chunk.startLine,
      endLine: entry.chunk.endLine,
    }));
  }

  private indexFileWikilinkKeys(index: Map<string, string>, filePath: string): void {
    const noExt = filePath.replace(/\.md$/i, "").toLowerCase();
    const base = path.posix.basename(noExt);
    if (!index.has(noExt)) {
      index.set(noExt, filePath);
    }
    if (!index.has(base)) {
      index.set(base, filePath);
    }
  }

  private getWikilinkIndex(): Map<string, string> {
    if (this.wikilinkIndex === null) {
      const index = new Map<string, string>();
      for (const filePath of Object.keys(this.data.files)) {
        this.indexFileWikilinkKeys(index, filePath);
      }
      this.wikilinkIndex = index;
    }
    return this.wikilinkIndex;
  }

  resolveWikilink(target: string): string | null {
    const clean = toPosix(target.trim()).replace(/\.md$/i, "").toLowerCase();
    return this.getWikilinkIndex().get(clean) ?? null;
  }

  getRelatedNotes(notePath: string, topSemantic = 5): RelatedNote[] {
    const norm = toPosix(notePath);
    const meta = this.data.files[norm];
    const results: RelatedNote[] = [];
    const seen = new Set<string>([norm]);

    if (meta) {
      for (const link of meta.wikilinks) {
        const resolved = this.resolveWikilink(link) ?? link;
        if (!seen.has(resolved)) {
          seen.add(resolved);
          results.push({ filePath: resolved, relation: "outgoing" });
        }
      }
    }

    for (const [otherPath, otherMeta] of Object.entries(this.data.files)) {
      if (otherPath === norm) continue;
      const linksHere = otherMeta.wikilinks.some((l) => this.resolveWikilink(l) === norm);
      if (linksHere && !seen.has(otherPath)) {
        seen.add(otherPath);
        results.push({ filePath: otherPath, relation: "backlink" });
      }
    }

    // Semantic neighbors using first chunk of the note
    const noteEntry = this.data.entries.find((e) => e.chunk.filePath === norm);
    if (noteEntry) {
      const fileScores = new Map<string, number>();
      for (const entry of this.data.entries) {
        if (seen.has(entry.chunk.filePath)) continue;
        const s = cosineSimilarity(noteEntry.vector, entry.vector);
        const prev = fileScores.get(entry.chunk.filePath) ?? -1;
        if (s > prev) fileScores.set(entry.chunk.filePath, s);
      }
      const semantic = [...fileScores.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, topSemantic);
      for (const [fp, score] of semantic) {
        results.push({ filePath: fp, relation: "semantic", score: Number(score.toFixed(4)) });
      }
    }

    return results;
  }

  getGraph(): KnowledgeGraph {
    const nodesMap = new Map<string, GraphNode>();
    const edges: GraphEdge[] = [];
    const edgeKeys = new Set<string>();

    for (const [fp, meta] of Object.entries(this.data.files)) {
      nodesMap.set(fp, {
        id: fp,
        label: path.posix.basename(fp, ".md"),
        tags: meta.tags,
        degree: 0,
      });
    }

    for (const [fp, meta] of Object.entries(this.data.files)) {
      for (const link of meta.wikilinks) {
        const target = this.resolveWikilink(link);
        if (!target || target === fp) continue;
        const key = `${fp}->${target}`;
        if (!edgeKeys.has(key)) {
          edgeKeys.add(key);
          edges.push({ source: fp, target, type: "wikilink" });
          const srcNode = nodesMap.get(fp);
          const tgtNode = nodesMap.get(target);
          if (srcNode) srcNode.degree++;
          if (tgtNode) tgtNode.degree++;
        }
      }
    }

    return { nodes: [...nodesMap.values()], edges };
  }

  getStats(): IndexStats {
    const totalLinks = Object.values(this.data.files).reduce(
      (sum, f) => sum + f.wikilinks.length,
      0,
    );
    return {
      totalFiles: Object.keys(this.data.files).length,
      totalChunks: this.data.entries.length,
      totalLinks,
      storePath: this.storeDir,
    };
  }
}
