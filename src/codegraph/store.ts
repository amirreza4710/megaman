import { mkdir, open, rm, lstat, realpath } from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { SecurityError } from "../security/errors.js";
import type { GraphEdge, GraphNode, GraphSnapshot } from "./types.js";
import { CODEGRAPH_SCHEMA_VERSION } from "./types.js";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS graph_owner (workspace_id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS snapshots (
  snapshot_id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  file_count INTEGER NOT NULL,
  node_count INTEGER NOT NULL,
  edge_count INTEGER NOT NULL,
  complete INTEGER NOT NULL CHECK (complete = 1)
);
CREATE TABLE IF NOT EXISTS nodes (
  snapshot_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  module_id TEXT NOT NULL,
  PRIMARY KEY (snapshot_id, node_id),
  FOREIGN KEY (snapshot_id) REFERENCES snapshots(snapshot_id)
);
CREATE TABLE IF NOT EXISTS edges (
  snapshot_id TEXT NOT NULL,
  from_node_id TEXT NOT NULL,
  to_node_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  PRIMARY KEY (snapshot_id, from_node_id, to_node_id, kind),
  FOREIGN KEY (snapshot_id) REFERENCES snapshots(snapshot_id)
);
CREATE INDEX IF NOT EXISTS nodes_lookup ON nodes(snapshot_id, name, file_path);
CREATE INDEX IF NOT EXISTS edges_reverse ON edges(snapshot_id, to_node_id);
`;

export interface LookupResult {
  snapshot: GraphSnapshot;
  results: Array<{ nodeId: string; kind: string; name: string; filePath: string; moduleId: string }>;
  truncated: boolean;
}

export interface BlastResult {
  snapshot: GraphSnapshot;
  root: { nodeId: string; kind: string; name: string; filePath: string; moduleId: string };
  results: Array<{ nodeId: string; kind: string; name: string; filePath: string; moduleId: string; distance: number }>;
  truncated: boolean;
}

const MAX_DB_BYTES = 64 * 1024 * 1024;
const MAX_NODES = 100_000;
const MAX_EDGES = 100_000;
function samePath(a: string, b: string): boolean {
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}

async function scope(rootDir: string, create: boolean) {
  const root = await realpath(rootDir);
  const configured = process.env.MEGAMAN_CODEGRAPH_DB_PATH?.trim();
  if (configured && (!path.isAbsolute(configured) || path.basename(configured) !== "codegraph.sqlite")) {
    throw new SecurityError("E_INPUT_INVALID", "Code graph DB needs an absolute configured codegraph.sqlite path");
  }
  const defaultDbPath = path.join(root, ".megaman", "state", "codegraph.sqlite");
  const dbPath = configured ? path.resolve(configured) : defaultDbPath;
  // The only allowed in-workspace DB is the ignored state location; a host
  // override must live outside the workspace, never inside packaged dist.
  const relative = path.relative(root, dbPath);
  const inside = relative === "" || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep));
  if (inside && !samePath(dbPath, defaultDbPath)) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Configured graph DB must be in local state or outside the workspace");
  }
  const parent = path.dirname(dbPath);
  // Validate the existing ancestor before creating any missing directory.
  let ancestor = parent;
  while (true) {
    try {
      const actual = await realpath(ancestor);
      if (!samePath(actual, ancestor)) throw new SecurityError("E_PATH_FORBIDDEN", "Code graph DB directory links are forbidden");
      break;
    } catch (error) {
      if (!create || (error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      const next = path.dirname(ancestor);
      if (next === ancestor) throw error;
      ancestor = next;
    }
  }
  if (create) await mkdir(parent, { recursive: true, mode: 0o700 });
  if (!samePath(await realpath(parent), parent)) throw new SecurityError("E_PATH_FORBIDDEN", "Code graph DB directory is not canonical");
  const workspaceId = createHash("sha256").update(process.platform === "win32" ? root.toLowerCase() : root).digest("hex");
  return { dbPath, workspaceId };
}

async function assertReadableDatabase(dbPath: string): Promise<void> {
  const stat = await lstat(dbPath);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1 || !samePath(await realpath(dbPath), dbPath)) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Code graph database must be a regular unlinked file");
  }
  for (const suffix of ["-wal", "-shm", "-journal"]) {
    try {
      const sidecar = await lstat(dbPath + suffix);
      if (!sidecar.isFile() || sidecar.isSymbolicLink() || sidecar.nlink !== 1) throw new SecurityError("E_PATH_FORBIDDEN", "Invalid code graph sidecar");
      if (sidecar.size > MAX_DB_BYTES) throw new SecurityError("E_RESOURCE_LIMIT", "Code graph sidecar exceeds size limit");
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  }
  if (stat.size > MAX_DB_BYTES) throw new SecurityError("E_RESOURCE_LIMIT", "Code graph database exceeds size limit");
}

async function sqlite(): Promise<typeof import("node:sqlite")> {
  try { return await import("node:sqlite"); }
  catch { throw new SecurityError("E_INPUT_INVALID", "Code graph requires node:sqlite (Node 22.13+ without experimental flags)"); }
}

function assertOwner(db: import("node:sqlite").DatabaseSync, workspaceId: string) {
  const rows = db.prepare("SELECT workspace_id FROM graph_owner LIMIT 2").all();
  if (rows.length !== 1 || rows[0].workspace_id !== workspaceId) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Code graph snapshot does not belong to this workspace");
  }
}

export async function writeSnapshot(rootDir: string, nodes: GraphNode[], edges: GraphEdge[], fileCount: number): Promise<GraphSnapshot> {
  if (nodes.length > MAX_NODES || edges.length > MAX_EDGES) throw new SecurityError("E_RESOURCE_LIMIT", "Code graph exceeds node or edge limit");
  const { dbPath, workspaceId } = await scope(rootDir, true);
  const lockPath = `${dbPath}.lock`;
  let lockHandle: Awaited<ReturnType<typeof open>> | undefined;
  try {
    try { lockHandle = await open(lockPath, "wx", 0o600); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new SecurityError("E_TIMEOUT", "Code graph indexer is already running or requires lock recovery", true);
      throw error;
    }
    const { DatabaseSync } = await sqlite();
    let fresh = false;
    try {
      const file = await open(dbPath, "wx", 0o600);
      await file.close();
      fresh = true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    await assertReadableDatabase(dbPath);
    let db: import("node:sqlite").DatabaseSync | undefined;
    let committed = false;
    try {
      db = new DatabaseSync(dbPath);
      // Disable trusted schema before any owner-table query on persisted data.
      db.exec("PRAGMA trusted_schema=OFF;");
      if (!fresh) assertOwner(db, workspaceId);
      db.exec("PRAGMA foreign_keys=ON; PRAGMA max_page_count=16384;");
      db.exec("BEGIN IMMEDIATE");
      try {
        if (fresh) {
          db.exec(SCHEMA_SQL);
          db.prepare("INSERT INTO graph_owner (workspace_id) VALUES (?)").run(workspaceId);
        }
        // Keep exactly one snapshot; readers see the old or the new transaction.
        db.exec("DELETE FROM edges; DELETE FROM nodes; DELETE FROM snapshots;");
        const snapshotId = randomUUID();
        const createdAt = new Date().toISOString();
        db.prepare("INSERT INTO snapshots (snapshot_id, created_at, schema_version, file_count, node_count, edge_count, complete) VALUES (?, ?, ?, ?, ?, ?, 1)").run(snapshotId, createdAt, CODEGRAPH_SCHEMA_VERSION, fileCount, nodes.length, edges.length);
        const insertNode = db.prepare("INSERT INTO nodes (snapshot_id, node_id, kind, name, file_path, module_id) VALUES (?, ?, ?, ?, ?, ?)");
        for (const node of nodes) insertNode.run(snapshotId, node.nodeId, node.kind, node.name, node.filePath, node.moduleId);
        const insertEdge = db.prepare("INSERT INTO edges (snapshot_id, from_node_id, to_node_id, kind) VALUES (?, ?, ?, ?)");
        for (const edge of edges) insertEdge.run(snapshotId, edge.fromNodeId, edge.toNodeId, edge.kind);
        db.exec("COMMIT");
        committed = true;
        return { snapshotId, createdAt, fileCount, nodeCount: nodes.length, edgeCount: edges.length, coverage: "partial-static-module" };
      } catch (error) {
        try { db.exec("ROLLBACK"); } catch { /* already aborted */ }
        throw error;
      }
    } finally {
      db?.close();
      if (fresh && !committed) await rm(dbPath, { force: true });
    }
  } finally {
    if (lockHandle) {
      await lockHandle.close();
      await rm(lockPath, { force: true });
    }
  }
}

async function openReadOnly(rootDir: string) {
  const { dbPath, workspaceId } = await scope(rootDir, false);
  await assertReadableDatabase(dbPath);
  const { DatabaseSync } = await sqlite();
  let db: import("node:sqlite").DatabaseSync | undefined;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    db.exec("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; BEGIN");
    assertOwner(db, workspaceId);
    return { db };
  } catch (error) {
    db?.close();
    throw error;
  }
}

function latestSnapshot(db: { prepare(sql: string): { get(...args: unknown[]): unknown } }): GraphSnapshot {
  const row = db.prepare("SELECT snapshot_id as snapshotId, created_at as createdAt, file_count as fileCount, node_count as nodeCount, edge_count as edgeCount FROM snapshots WHERE complete = 1 AND schema_version = ? ORDER BY created_at DESC LIMIT 1").get(CODEGRAPH_SCHEMA_VERSION) as GraphSnapshot | undefined;
  if (!row) throw new Error("No valid code graph snapshot is available");
  return {...row, coverage: "partial-static-module"};
}

export async function lookup(rootDir: string, name: string, filePath: string | undefined, limit: number): Promise<LookupResult> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new SecurityError("E_INPUT_INVALID", "Invalid graph limit");
  const { db } = await openReadOnly(rootDir);
  try {
    const snapshot = latestSnapshot(db);
    const rows = (db.prepare("SELECT node_id as nodeId, kind, name, file_path as filePath, module_id as moduleId FROM nodes WHERE snapshot_id = ? AND name = ? AND (? IS NULL OR file_path = ?) ORDER BY file_path, kind, node_id LIMIT ?").all(snapshot.snapshotId, name, filePath ?? null, filePath ?? null, limit + 1) as LookupResult["results"]);
    return { snapshot, results: rows.slice(0, limit), truncated: rows.length > limit };
  } finally {
    db.close();
  }
}

export async function blastRadius(rootDir: string, name: string, filePath: string | undefined, depth: number, limit: number): Promise<BlastResult> {
  if (!Number.isInteger(depth) || depth < 1 || depth > 3) throw new SecurityError("E_INPUT_INVALID", "Invalid graph depth");
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new SecurityError("E_INPUT_INVALID", "Invalid graph limit");
  const { db } = await openReadOnly(rootDir);
  try {
    const snapshot = latestSnapshot(db);
    const matches = db.prepare("SELECT node_id as nodeId, kind, name, file_path as filePath, module_id as moduleId FROM nodes WHERE snapshot_id = ? AND name = ? AND (? IS NULL OR file_path = ?) ORDER BY file_path, kind, node_id LIMIT 2").all(snapshot.snapshotId, name, filePath ?? null, filePath ?? null) as BlastResult["root"][];
    if (matches.length > 1) throw new SecurityError("E_INPUT_INVALID", "Ambiguous graph name; supply an exact filePath");
    const roots = matches[0];
    if (!roots) throw new SecurityError("E_INPUT_INVALID", "Code graph symbol was not found");
    const rootModule = roots.moduleId;
    const seen = new Set([rootModule]);
    const queue: Array<{ nodeId: string; distance: number }> = [{ nodeId: rootModule, distance: 0 }];
    const results: BlastResult["results"] = [];
    const edgeQuery = db.prepare("SELECT from_node_id as fromNodeId FROM edges WHERE snapshot_id = ? AND to_node_id = ? ORDER BY from_node_id LIMIT ?");
    const nodeQuery = db.prepare("SELECT node_id as nodeId, kind, name, file_path as filePath, module_id as moduleId FROM nodes WHERE snapshot_id = ? AND node_id = ?");
    let truncated = false;
    let scanned = 0;
    const maxScan = 10_000;
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      if (current.distance >= depth) continue;
      const remaining = maxScan - scanned;
      if (remaining <= 0) { truncated = true; break; }
      const parents = edgeQuery.all(snapshot.snapshotId, current.nodeId, remaining + 1) as Array<{ fromNodeId: string }>;
      if (parents.length > remaining) truncated = true;
      for (const parent of parents.slice(0, remaining)) {
        scanned++;
        if (seen.has(parent.fromNodeId)) continue;
        seen.add(parent.fromNodeId);
        const node = nodeQuery.get(snapshot.snapshotId, parent.fromNodeId) as BlastResult["root"] | undefined;
        if (!node) throw new Error("Invalid code graph edge");
        if (results.length === limit) return { snapshot, root: roots, results, truncated: true };
        results.push({ ...node, distance: current.distance + 1 });
        queue.push({ nodeId: parent.fromNodeId, distance: current.distance + 1 });
      }
    }
    return { snapshot, root: roots, results, truncated };
  } finally {
    db.close();
  }
}
