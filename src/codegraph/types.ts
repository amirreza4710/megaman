export const CODEGRAPH_SCHEMA_VERSION = 1;
export interface GraphNode {
  nodeId: string; kind: "module" | "symbol"; name: string; filePath: string; moduleId: string;
}
export interface GraphEdge { fromNodeId: string; toNodeId: string; kind: "imports" }
export interface GraphSnapshot { snapshotId: string; createdAt: string; fileCount: number; nodeCount: number; edgeCount: number; coverage: "partial-static-module" }
