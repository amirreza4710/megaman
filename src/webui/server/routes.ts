import fs from "node:fs";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { MegamanIndexStore } from "../../rag/index-store.js";
import { parseMarkdownNote } from "../../rag/markdown-parser.js";
import { scanWorkspaceConflicts } from "../../linter/conflict-scanner.js";
import { TelemetryEventBus } from "../../telemetry/event-bus.js";
import { resolveSafeMarkdownPath } from "./security.js";
import type { SseHub } from "./sse-hub.js";

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const ch of req) chunks.push(ch as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function collectMarkdownFiles(workspaceRoot: string): Array<{ filePath: string; content: string }> {
  const results: Array<{ filePath: string; content: string }> = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "dist") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".md")) {
        const rel = path.relative(workspaceRoot, full).replace(/\\/g, "/");
        results.push({ filePath: rel, content: fs.readFileSync(full, "utf8") });
      }
    }
  };
  walk(workspaceRoot);
  return results;
}

export function createApiHandler(
  workspaceRoot: string,
  store: MegamanIndexStore,
  sse: SseHub,
  telemetry: TelemetryEventBus = new TelemetryEventBus(workspaceRoot),
) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;
    const method = (req.method ?? "GET").toUpperCase();

    if (pathname === "/api/health" && method === "GET") {
      const g = store.getGraph();
      sendJson(res, 200, {
        status: "ok",
        workspaceRoot,
        nodes: g.nodes.length,
        edges: g.edges.length,
        embedder: "bm25-lexical",
      });
      return true;
    }

    if (pathname === "/api/events" && method === "GET") {
      sse.addClient(res);
      return true;
    }

    if (pathname === "/api/tree" && method === "GET") {
      const files = collectMarkdownFiles(workspaceRoot).map((f) => {
        const parsed = parseMarkdownNote(f.filePath, f.content);
        return {
          path: f.filePath,
          id: parsed.frontmatter.id,
          title: parsed.frontmatter.title,
          type: parsed.frontmatter.type,
          priority: parsed.frontmatter.priority,
        };
      });
      sendJson(res, 200, { files });
      return true;
    }

    if (pathname === "/api/file" && method === "GET") {
      const rel = url.searchParams.get("path") ?? "";
      const safe = resolveSafeMarkdownPath(workspaceRoot, rel);
      if (!safe || !fs.existsSync(safe)) {
        sendJson(res, safe ? 404 : 403, { error: safe ? "Not found" : "Forbidden path" });
        return true;
      }
      const content = fs.readFileSync(safe, "utf8");
      const parsed = parseMarkdownNote(rel, content);
      const normalizedRel = rel.replace(/\\/g, "/");
      const rawNeighbors = store.search(parsed.frontmatter.title, 25);
      const bestByFile = new Map<string, (typeof rawNeighbors)[number]>();
      for (const n of rawNeighbors) {
        const nPath = n.chunk.filePath.replace(/\\/g, "/");
        if (nPath === normalizedRel) continue;
        const existing = bestByFile.get(nPath);
        if (!existing || n.score > existing.score) {
          bestByFile.set(nPath, n);
        }
      }
      const neighbors = Array.from(bestByFile.values())
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      sendJson(res, 200, {
        path: rel,
        content,
        frontmatter: parsed.frontmatter,
        links: parsed.links,
        neighbors,
      });
      return true;
    }

    if (pathname === "/api/file" && method === "PUT") {
      const body = await readJsonBody(req);
      const rel = String(body.path ?? "");
      const content = String(body.content ?? "");
      const safe = resolveSafeMarkdownPath(workspaceRoot, rel);
      if (!safe) {
        sendJson(res, 403, { error: "Forbidden path" });
        return true;
      }
      fs.mkdirSync(path.dirname(safe), { recursive: true });
      fs.writeFileSync(safe, content, "utf8");
      const stats = store.indexFiles(collectMarkdownFiles(workspaceRoot));
      sse.broadcast("file-updated", { path: rel, ...stats });
      sendJson(res, 200, { ok: true, path: rel, ...stats });
      return true;
    }

    if (pathname === "/api/file/create" && method === "POST") {
      const body = await readJsonBody(req);
      const rel = String(body.path ?? "");
      const title = String(body.title ?? path.basename(rel, ".md"));
      const type = String(body.type ?? "doc");
      const safe = resolveSafeMarkdownPath(workspaceRoot, rel);
      if (!safe) {
        sendJson(res, 403, { error: "Forbidden path" });
        return true;
      }
      const id = path.basename(rel, ".md");
      const content = `---\nid: ${id}\ntitle: ${title}\ntype: ${type}\npriority: normal\nstatus: active\n---\n\n# ${title}\n\n`;
      fs.mkdirSync(path.dirname(safe), { recursive: true });
      fs.writeFileSync(safe, content, "utf8");
      store.indexFiles(collectMarkdownFiles(workspaceRoot));
      sse.broadcast("file-updated", { path: rel, created: true });
      sendJson(res, 201, { ok: true, path: rel, content });
      return true;
    }

    if (pathname === "/api/search" && method === "GET") {
      const q = url.searchParams.get("q") ?? "";
      const topK = Number(url.searchParams.get("topK") ?? "10");
      const typeFilter = url.searchParams.get("type");
      let results = q ? store.search(q, topK) : [];
      if (typeFilter) results = results.filter((r) => r.chunk.type === typeFilter);
      sendJson(res, 200, { results });
      return true;
    }

    if (pathname === "/api/graph" && method === "GET") {
      const g = store.getGraph();
      const focus = url.searchParams.get("focus");
      if (!focus) {
        sendJson(res, 200, g);
        return true;
      }
      const edges = g.edges.filter((e) => e.source === focus || e.target === focus);
      const keepIds = new Set([focus, ...edges.flatMap((e) => [e.source, e.target])]);
      const nodes = g.nodes.filter((n) => keepIds.has(n.id));
      sendJson(res, 200, { nodes, edges });
      return true;
    }

    if (pathname === "/api/reindex" && method === "POST") {
      const t0 = Date.now();
      const stats = store.indexFiles(collectMarkdownFiles(workspaceRoot));
      sse.broadcast("index-completed", stats);
      sendJson(res, 200, { ...stats, durationMs: Date.now() - t0 });
      return true;
    }

    if (pathname === "/api/conflicts" && method === "GET") {
      const conflicts = scanWorkspaceConflicts(workspaceRoot);
      sendJson(res, 200, { conflicts });
      return true;
    }

    if (pathname === "/api/activity" && method === "GET") {
      const limit = Number(url.searchParams.get("limit") ?? "50");
      const events = telemetry.getRecent(Number.isFinite(limit) && limit > 0 ? limit : 50);
      sendJson(res, 200, { events });
      return true;
    }

    return false;
  };
}
