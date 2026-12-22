import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { MegamanIndexStore } from "../../rag/index-store.js";
import { parseMarkdownNote } from "../../rag/markdown-parser.js";
import { scanWorkspaceConflicts } from "../../linter/conflict-scanner.js";
import { SecurityError } from "../../security/errors.js";
import { TelemetryEventBus } from "../../telemetry/event-bus.js";
import { resolveSafeMarkdownPath } from "./security.js";
import type { SseHub } from "./sse-hub.js";

export const MAX_JSON_BODY_BYTES = 1024 * 1024; // 1 MiB

const O_NOFOLLOW = fs.constants.O_NOFOLLOW ?? 0;
const ALLOWED_NOTE_TYPES = new Set(["doc", "rule", "module", "decision", "session"]);
const YAML_SPECIAL_RE = /^[\s"'`!%&*?|>{}\[\],#@-]|[:#]|\s$/;

function readRegularFileNoFollow(filePath: string): string {
  let fd: number;
  try {
    fd = fs.openSync(filePath, fs.constants.O_RDONLY | O_NOFOLLOW);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      throw new HttpError(404, "Not found");
    }
    if (code === "ELOOP" || code === "ENOTDIR") {
      throw new HttpError(403, "Forbidden path");
    }
    throw err;
  }

  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      throw new HttpError(403, "Forbidden path");
    }
    return fs.readFileSync(fd, "utf8");
  } finally {
    fs.closeSync(fd);
  }
}

function writeRegularFileNoFollow(filePath: string, content: string): void {
  const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | O_NOFOLLOW;
  let fd: number;
  try {
    fd = fs.openSync(filePath, flags, 0o644);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ELOOP" || code === "EISDIR" || code === "ENOTDIR") {
      throw new HttpError(403, "Forbidden path");
    }
    throw err;
  }

  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      throw new HttpError(403, "Forbidden path");
    }
    fs.writeFileSync(fd, content, "utf8");
  } finally {
    fs.closeSync(fd);
  }
}

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

function sendJson(res: ServerResponse, status: number, data: unknown, extraHeaders: Record<string, string> = {}): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...extraHeaders });
  res.end(JSON.stringify(data));
}

function sanitizeFrontmatterText(value: string, fallback: string): string {
  const cleaned = value
    .replace(/[\r\n\u2028\u2029]+/g, " ")
    .replace(/[\x00-\x1f\x7f-\x9f\ufeff]/g, "")
    .trim();
  return cleaned || fallback;
}

function formatYamlScalar(value: string): string {
  if (YAML_SPECIAL_RE.test(value) || value.includes("\\") || value.includes('"')) {
    return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  }
  return value;
}

function readJsonBody(req: IncomingMessage, maxBytes: number = MAX_JSON_BODY_BYTES): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const rejectTooLargeAfterDrain = () => {
      req.resume();
      req.once("end", () => reject(new HttpError(413, "Payload Too Large")));
      req.once("error", (err) => reject(err));
    };

    const contentLength = Number(req.headers["content-length"]);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      rejectTooLargeAfterDrain();
      return;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const cleanup = () => {
      req.removeListener("data", onData);
      req.removeListener("end", onEnd);
      req.removeListener("error", onError);
      req.removeListener("aborted", onAborted);
    };

    const onData = (chunk: Buffer | string) => {
      if (settled) return;
      const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
      totalBytes += buf.byteLength;
      if (totalBytes > maxBytes) {
        chunks.length = 0;
        cleanup();
        rejectTooLargeAfterDrain();
        return;
      }
      chunks.push(buf);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const raw = Buffer.concat(chunks, totalBytes).toString("utf8");
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        const parsed: unknown = JSON.parse(raw);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(new HttpError(400, "Invalid JSON body: expected an object"));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new HttpError(400, "Invalid JSON body"));
      }
    };

    const onError = (err: Error) => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      reject(err);
    };

    const onAborted = () => {
      onError(new Error("Request aborted"));
    };

    req.on("data", onData);
    req.on("end", onEnd);
    req.on("error", onError);
    req.on("aborted", onAborted);
  });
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
    try {
      return await handleRequest(req, res);
    } catch (err) {
      if (err instanceof HttpError) {
        if (!res.headersSent && !res.writableEnded) {
          const extraHeaders: Record<string, string> = err.status === 413 ? { Connection: "close" } : {};
          res.writeHead(err.status, { "Content-Type": "application/json; charset=utf-8", ...extraHeaders });
          res.end(JSON.stringify({ error: err.message }), () => {
            if (err.status === 413) req.destroy();
          });
        } else if (!res.writableEnded) {
          res.end();
        }
        return true;
      }
      if (err instanceof SecurityError) {
        if (!res.headersSent && !res.writableEnded) {
          const status = err.code === "E_PATH_FORBIDDEN" ? 403 : 400;
          sendJson(res, status, { error: err.message, code: err.code });
        } else if (!res.writableEnded) {
          res.end();
        }
        return true;
      }
      throw err;
    }
  };

  async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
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
      if (!safe) {
        sendJson(res, 403, { error: "Forbidden path" });
        return true;
      }
      const content = readRegularFileNoFollow(safe);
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
      writeRegularFileNoFollow(safe, content);
      const stats = store.indexFiles(collectMarkdownFiles(workspaceRoot));
      sse.broadcast("file-updated", { path: rel, ...stats });
      sendJson(res, 200, { ok: true, path: rel, ...stats });
      return true;
    }

    if (pathname === "/api/file/create" && method === "POST") {
      const body = await readJsonBody(req);
      const rel = String(body.path ?? "");
      const safe = resolveSafeMarkdownPath(workspaceRoot, rel);
      if (!safe) {
        sendJson(res, 403, { error: "Forbidden path" });
        return true;
      }
      const id = sanitizeFrontmatterText(path.basename(rel, ".md"), "note");
      const rawTitle = typeof body.title === "string" ? body.title : id;
      const title = sanitizeFrontmatterText(rawTitle, id);
      const rawType = typeof body.type === "string" ? body.type.trim().toLowerCase() : "";
      const type = ALLOWED_NOTE_TYPES.has(rawType) ? rawType : "doc";
      const content = `---\nid: ${formatYamlScalar(id)}\ntitle: ${formatYamlScalar(title)}\ntype: ${type}\npriority: normal\nstatus: active\n---\n\n# ${title}\n\n`;
      fs.mkdirSync(path.dirname(safe), { recursive: true });
      writeRegularFileNoFollow(safe, content);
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
  }
}
