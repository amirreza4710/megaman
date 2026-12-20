import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { RemoteKnowledge, type ServerIdentity } from "./remote-knowledge.js";
import { logger } from "../security/logger.js";

const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_ACTIVE_REQUESTS = 8;

interface HttpOptions {
  identity: ServerIdentity;
  directory: string;
  documents: readonly string[];
  port: number;
  access: "public" | "tunnel";
}

class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function errorResponse(res: ServerResponse, status: number, message: string): void {
  if (res.destroyed) return;
  if (res.headersSent) { res.destroy(); return; }
  res.writeHead(status, { "Content-Type": "application/json", "Connection": "close" });
  res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32000, message } }));
}

async function parseBody(req: IncomingMessage): Promise<unknown> {
  const type = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json") throw new HttpError(415, "Expected application/json");
  if (Number(req.headers["content-length"]) > MAX_REQUEST_BYTES) {
    throw new HttpError(413, "Request exceeds 64 KiB");
  }
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_REQUEST_BYTES) throw new HttpError(413, "Request exceeds 64 KiB");
    chunks.push(buffer);
  }
  let body: unknown;
  try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new HttpError(400, "Invalid JSON"); }
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Expected a single JSON-RPC object");
  }
  return body;
}

export function httpOptionsFromEnv(identity: ServerIdentity, env = process.env): HttpOptions {
  const access = env.MEGAMAN_HTTP_ACCESS;
  if (access !== "public" && access !== "tunnel") {
    throw new Error("Set MEGAMAN_HTTP_ACCESS to public (reviewed public documents) or tunnel (private secure tunnel)");
  }
  const portValue = env.MEGAMAN_HTTP_PORT ?? "4711";
  if (!/^\d{1,5}$/.test(portValue) || Number(portValue) > 65535 || Number(portValue) < 1) {
    throw new Error("MEGAMAN_HTTP_PORT must be 1–65535");
  }
  if (!env.MEGAMAN_HTTP_DOCS_DIR || !env.MEGAMAN_HTTP_DOCS) {
    throw new Error("Set MEGAMAN_HTTP_DOCS_DIR and MEGAMAN_HTTP_DOCS to explicitly select the shared documents");
  }
  return { identity, access, port: Number(portValue), directory: env.MEGAMAN_HTTP_DOCS_DIR,
    documents: env.MEGAMAN_HTTP_DOCS.split(",").map(name => name.trim()) };
}

/**
 * Opt-in stateless MCP HTTP endpoint on loopback only. Access control is at the
 * Secure MCP Tunnel / authenticated edge; public mode is only for public data.
 */
export async function startHttpServer(options: HttpOptions): Promise<Server> {
  if (options.access !== "public" && options.access !== "tunnel") throw new Error("Explicit access mode required");
  const knowledge = new RemoteKnowledge(options.directory, options.documents);
  let active = 0;
  const http = createServer({ requestTimeout: 15_000, headersTimeout: 10_000, keepAliveTimeout: 5_000, maxHeaderSize: 8192 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      const port = (http.address() as AddressInfo).port;
      const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
      const origin = req.headers.origin;
      if (!allowedHosts.has(req.headers.host ?? "") ||
          (origin !== undefined && origin !== "https://chatgpt.com" &&
            !Array.from(allowedHosts).some(host => origin === `http://${host}`))) {
        errorResponse(res, 403, "Forbidden Host or Origin"); return;
      }
      if (req.url !== "/mcp") { errorResponse(res, 404, "Not found"); return; }
      if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        errorResponse(res, 405, "Method not allowed"); return;
      }
      if (active >= MAX_ACTIVE_REQUESTS) { errorResponse(res, 503, "Server busy"); return; }
      active++;
      let server: McpServer | undefined;
      res.once("close", () => {
        active--;
        void server?.close().catch(() => logger.warn("remote_mcp_close_failed"));
      });
      try {
        const body = await parseBody(req);
        if (res.destroyed) return;
        // Stateless MCP requires a new server/transport for every POST.
        server = new McpServer(options.identity);
        knowledge.register(server, options.identity);
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        await server.connect(transport);
        await transport.handleRequest(req, res, body);
      } catch (error) {
        if (error instanceof HttpError) errorResponse(res, error.status, error.message);
        else { logger.warn("remote_mcp_request_failed"); errorResponse(res, 500, "Internal server error"); }
      }
    });
  http.maxConnections = 32;
  http.setTimeout(20_000, socket => socket.destroy());
  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(options.port, "127.0.0.1", () => { http.off("error", reject); resolve(); });
  });
  logger.info("megaman-mcp HTTP started", { port: (http.address() as AddressInfo).port, access: options.access });
  return http;
}
