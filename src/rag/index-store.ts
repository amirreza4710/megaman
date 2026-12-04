import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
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

export class MegamanIndexStore {
  private manifestPath: string;
  private graphPath: string;
  private vectorsPath: string;
  private manifest: Record<string, ManifestEntry> = {};
  private chunks: Map<string, StructuredChunk & { vector: number[] }> = new Map();
  private graph: GraphCache = { nodes: [], edges: [] };

  constructor(private rootDir: string) {
    const stateDir = path.join(rootDir, ".megaman", "state");
    const vecDir = path.join(rootDir, ".megaman", "vectors");
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(vecDir, { recursive: true });
    this.manifestPath = path.join(stateDir, "index-manifest.json");
    this.graphPath = path.join(stateDir, "graph-cache.json");
    this.vectorsPath = path.join(vecDir, "chunks.json");
    this.load();
  }

  private load(): void {
    if (fs.existsSync(this.manifestPath)) {
      this.manifest = JSON.parse(fs.readFileSync(this.manifestPath, "utf8"));
    }
    if (fs.existsSync(this.vectorsPath)) {
      const arr: Array<StructuredChunk & { vector: number[] }> = JSON.parse(fs.readFileSync(this.vectorsPath, "utf8"));
      for (const c of arr) this.chunks.set(c.chunkId, c);
    }
    if (fs.existsSync(this.graphPath)) {
      this.graph = JSON.parse(fs.readFileSync(this.graphPath, "utf8"));
    }
  }

  private save(): void {
    fs.writeFileSync(this.manifestPath, JSON.stringify(this.manifest, null, 2), "utf8");
    fs.writeFileSync(this.vectorsPath, JSON.stringify(Array.from(this.chunks.values())), "utf8");
    fs.writeFileSync(this.graphPath, JSON.stringify(this.graph, null, 2), "utf8");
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
