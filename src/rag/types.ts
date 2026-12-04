// src/rag/types.ts
export interface DocumentChunk {
  id: string;
  filePath: string;
  heading: string;
  content: string;
  wikilinks: string[];
  tags: string[];
  startLine: number;
  endLine: number;
}

export interface VectorEntry {
  chunk: DocumentChunk;
  vector: number[];
}

export interface IndexedFileMeta {
  filePath: string;
  hash: string;
  mtimeMs: number;
  chunkIds: string[];
  wikilinks: string[];
  tags: string[];
}

export interface VectorIndexData {
  version: number;
  dimension: number;
  files: Record<string, IndexedFileMeta>;
  entries: VectorEntry[];
}

export interface SearchResult {
  filePath: string;
  heading: string;
  content: string;
  score: number;
  wikilinks: string[];
  startLine: number;
  endLine: number;
}

export interface RelatedNote {
  filePath: string;
  relation: "outgoing" | "backlink" | "semantic";
  score?: number;
}

export interface GraphNode {
  id: string;
  label: string;
  tags: string[];
  degree: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: "wikilink";
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface IndexStats {
  totalFiles: number;
  totalChunks: number;
  totalLinks: number;
  storePath: string;
}
