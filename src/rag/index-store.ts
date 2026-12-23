import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { SecurityError } from "../security/errors.js";
import { assertCacheByteLimit, RAG_CACHE_LIMITS, readBoundedCacheSync } from "./cache-bounds.js";
import { assertSafeWorkspaceDirectory, assertSafeWorkspacePath } from "../security/pathValidator.js";
import { chunkParsedNote, type StructuredChunk } from "./chunker.js";
import { computeBm25Score, cosineSimilarity, embedLexicalVector, tokenizeMultilingual } from "./embedder.js";
import { parseMarkdownNote, type ParsedNote } from "./markdown-parser.js";

export interface GraphNode {
  id: string;
  title: string;
  type: string;
  priority: string;
  ghost: boolean;
  degree: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  heading?: string;
  kind: "wikilink" | "markdown";
}

export interface GraphCache {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface ManifestEntry {
  sha256: string;
  chunkIds: string[];
}

export interface HybridSearchResult {
  chunk: StructuredChunk;
  score: number;
  relatedContext?: string[];
}

const PRIORITY_WEIGHT: Record<string, number> = { critical: 1.0, normal: 0.5, low: 0.3 };
const O_NOFOLLOW = fs.constants.O_NOFOLLOW ?? 0;
const STATE_DIR_REL = path.join(".megaman", "state");
const VECTORS_DIR_REL = path.join(".megaman", "vectors");
const MANIFEST_FILE_REL = path.join(STATE_DIR_REL, "index-manifest.json");
const GRAPH_FILE_REL = path.join(STATE_DIR_REL, "graph-cache.json");
const CHUNKS_FILE_REL = path.join(VECTORS_DIR_REL, "chunks.json");

export class MegamanIndexStore {
  private manifest: Record<string, ManifestEntry> = {};
  private chunks: Map<string, StructuredChunk & { vector: number[] }> = new Map();
  private graph: GraphCache = { nodes: [], edges: [] };

  constructor(private rootDir: string) {
    this.ensureSafeDirectory(STATE_DIR_REL);
    this.ensureSafeDirectory(VECTORS_DIR_REL);
    this.load();
  }

  private ensureSafeDirectory(relativeDir: string): string {
    const before = assertSafeWorkspaceDirectory(this.rootDir, relativeDir);
    fs.mkdirSync(before.resolvedPath, { recursive: true });
    const after = assertSafeWorkspaceDirectory(this.rootDir, relativeDir);
    return after.resolvedPath;
  }

  private readSafeJsonFile(relativeFile: string, limit: number): string | null {
    const checked = assertSafeWorkspacePath(this.rootDir, relativeFile);
    if (!checked.exists) return null;

    let fd: number;
    try {
      fd = fs.openSync(checked.resolvedPath, fs.constants.O_RDONLY | O_NOFOLLOW);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "ENOENT") return null;
      if (code === "ELOOP" || code === "ENOTDIR") {
        throw new SecurityError("E_PATH_FORBIDDEN", "Symbolic links are not allowed in workspace paths");
      }
      throw err;
    }

    try {
      const stat = fs.fstatSync(fd);
      if (!stat.isFile()) {
        throw new SecurityError("E_PATH_FORBIDDEN", "Target path must be a regular file");
      }
      return readBoundedCacheSync(fd, stat.size, limit);
    } finally {
      fs.closeSync(fd);
    }
  }

  private commitTempFileSync(tmpPath: string, relativeFile: string, targetPath: string): void {
    try {
      fs.renameSync(tmpPath, targetPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code !== "EPERM" && code !== "EEXIST" && code !== "ENOTEMPTY") throw error;
      const retryTarget = assertSafeWorkspacePath(this.rootDir, relativeFile);
      try {
        fs.unlinkSync(retryTarget.resolvedPath);
      } catch (unlinkError) {
        if ((unlinkError as NodeJS.ErrnoException)?.code !== "ENOENT") throw unlinkError;
      }
      const finalTarget = assertSafeWorkspacePath(this.rootDir, relativeFile);
      fs.renameSync(tmpPath, finalTarget.resolvedPath);
    }
  }

  private writeSafeJsonFileAtomic(relativeDir: string, relativeFile: string, content: string): void {
    const safeDir = this.ensureSafeDirectory(relativeDir);
    const preWrite = assertSafeWorkspacePath(this.rootDir, relativeFile);
    const tmpPath = path.join(safeDir, `${path.basename(preWrite.resolvedPath)}.tmp-${randomUUID()}`);

    try {
      fs.writeFileSync(tmpPath, content, { encoding: "utf8", flag: "wx" });
      const preRename = assertSafeWorkspacePath(this.rootDir, relativeFile);
      this.commitTempFileSync(tmpPath, relativeFile, preRename.resolvedPath);
    } catch (err) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // Ignore temp cleanup errors so the original error propagates
      }
      throw err;
    }
  }

  private load(): void {
    const manifestRaw = this.readSafeJsonFile(MANIFEST_FILE_REL, RAG_CACHE_LIMITS.webuiManifest);
    if (manifestRaw !== null) {
      this.manifest = JSON.parse(manifestRaw);
    }
    const vectorsRaw = this.readSafeJsonFile(CHUNKS_FILE_REL, RAG_CACHE_LIMITS.webuiChunks);
    if (vectorsRaw !== null) {
      const arr: Array<StructuredChunk & { vector: number[] }> = JSON.parse(vectorsRaw);
      for (const c of arr) this.chunks.set(c.chunkId, c);
    }
    const graphRaw = this.readSafeJsonFile(GRAPH_FILE_REL, RAG_CACHE_LIMITS.webuiGraph);
    if (graphRaw !== null) {
      this.graph = JSON.parse(graphRaw);
    }
  }

  private save(): void {
    assertSafeWorkspacePath(this.rootDir, MANIFEST_FILE_REL);
    assertSafeWorkspacePath(this.rootDir, CHUNKS_FILE_REL);
    assertSafeWorkspacePath(this.rootDir, GRAPH_FILE_REL);

    const manifest = JSON.stringify(this.manifest, null, 2);
    const chunks = JSON.stringify(Array.from(this.chunks.values()));
    const graph = JSON.stringify(this.graph, null, 2);
    // Check every serialized size before the first write so a size rejection
    // cannot leave the manifest, chunks, and graph at different generations.
    assertCacheByteLimit(Buffer.byteLength(manifest, "utf8"), RAG_CACHE_LIMITS.webuiManifest);
    assertCacheByteLimit(Buffer.byteLength(chunks, "utf8"), RAG_CACHE_LIMITS.webuiChunks);
    assertCacheByteLimit(Buffer.byteLength(graph, "utf8"), RAG_CACHE_LIMITS.webuiGraph);
    this.writeSafeJsonFileAtomic(STATE_DIR_REL, MANIFEST_FILE_REL, manifest);
    this.writeSafeJsonFileAtomic(VECTORS_DIR_REL, CHUNKS_FILE_REL, chunks);
    this.writeSafeJsonFileAtomic(STATE_DIR_REL, GRAPH_FILE_REL, graph);
  }

  public indexFiles(files: Array<{ filePath: string; content: string }>): { updated: number; removed: number } {
    let updated = 0;
    let removed = 0;
    const seenPaths = new Set<string>();
    const parsedNotes: ParsedNote[] = [];

    for (const f of files) {
      seenPaths.add(f.filePath);
      const parsed = parseMarkdownNote(f.filePath, f.content);
      parsedNotes.push(parsed);
      const hash = createHash("sha256").update(f.content).digest("hex");
      const prev = this.manifest[f.filePath];
      if (prev && prev.sha256 === hash) continue;

      if (prev) {
        for (const cid of prev.chunkIds) this.chunks.delete(cid);
      }
      const newChunks = chunkParsedNote(parsed);
      for (const ch of newChunks) {
        const vector = embedLexicalVector(ch.embeddingText);
        this.chunks.set(ch.chunkId, { ...ch, vector });
      }
      this.manifest[f.filePath] = { sha256: hash, chunkIds: newChunks.map((c) => c.chunkId) };
      updated++;
    }

    for (const oldPath of Object.keys(this.manifest)) {
      if (!seenPaths.has(oldPath)) {
        for (const cid of this.manifest[oldPath].chunkIds) this.chunks.delete(cid);
        delete this.manifest[oldPath];
        removed++;
      }
    }

    this.rebuildGraph(parsedNotes);
    this.save();
    return { updated, removed };
  }

  private rebuildGraph(notes: ParsedNote[]): void {
    const nodeMap = new Map<string, GraphNode>();
    const slugToId = new Map<string, string>();
    for (const n of notes) {
      const id = n.frontmatter.id;
      slugToId.set(id.toLowerCase(), id);
      slugToId.set(path.basename(n.filePath, ".md").toLowerCase(), id);
      nodeMap.set(id, {
        id,
        title: n.frontmatter.title,
        type: n.frontmatter.type,
        priority: n.frontmatter.priority,
        ghost: false,
        degree: 0,
      });
    }

    const edges: GraphEdge[] = [];
    for (const n of notes) {
      const srcId = n.frontmatter.id;
      for (const lnk of n.links) {
        const resolved = slugToId.get(lnk.target.toLowerCase()) ?? lnk.target;
        if (!nodeMap.has(resolved)) {
          nodeMap.set(resolved, {
            id: resolved,
            title: lnk.alias ?? resolved,
            type: "doc",
            priority: "low",
            ghost: true,
            degree: 0,
          });
        }
        edges.push({ source: srcId, target: resolved, heading: lnk.heading, kind: lnk.kind });
        nodeMap.get(srcId)!.degree++;
        nodeMap.get(resolved)!.degree++;
      }
    }
    this.graph = { nodes: Array.from(nodeMap.values()), edges };
  }

  public getGraph(): GraphCache {
    return this.graph;
  }

  public search(query: string, topK = 5): HybridSearchResult[] {
    const qVec = embedLexicalVector(`query: ${query}`);
    const qTokens = tokenizeMultilingual(query);
    const results: HybridSearchResult[] = [];

    for (const ch of this.chunks.values()) {
      if (ch.status === "deprecated") continue;
      const vScore = Math.max(0, cosineSimilarity(qVec, ch.vector));
      const bScore = computeBm25Score(qTokens, tokenizeMultilingual(ch.content));
      const pWeight = PRIORITY_WEIGHT[ch.priority] ?? 0.5;
      const score = 0.65 * vScore + 0.25 * bScore + 0.1 * pWeight;
      results.push({ chunk: ch, score: Number(score.toFixed(4)) });
    }

    results.sort((a, b) => b.score - a.score);
    const top = results.slice(0, topK);

    // 1-Hop Graph Expansion for critical linked rules on top result
    if (top.length > 0 && top[0].chunk.links.length > 0) {
      const related: string[] = [];
      for (const target of top[0].chunk.links) {
        for (const ch of this.chunks.values()) {
          if (ch.noteId.toLowerCase() === target.toLowerCase() && ch.priority === "critical") {
            related.push(`[${ch.noteId}] ${ch.content.slice(0, 200)}`);
            break;
          }
        }
      }
      if (related.length > 0) top[0].relatedContext = related;
    }

    return top;
  }
}
