import { realpathSync } from "node:fs";
import path from "node:path";
import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type ServerResponse } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { JSONRPCMessageSchema, SUPPORTED_PROTOCOL_VERSIONS, type JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";
import { SecurityError, toStructuredError } from "../security/errors.js";
import { isContainedWithin } from "../security/pathValidator.js";
import { registerCodeGraphTools } from "./tools/codegraph-tools.js";
import { HttpError, parseBody } from "./http-body.js";
import { RemoteKnowledge, type ServerIdentity } from "./remote-knowledge.js";

const digest = (value: string) => createHash("sha256").update(value).digest();

function reject(res: ServerResponse, status: number) {
  if (res.destroyed || res.writableEnded) return;
  if (res.headersSent) return res.destroy();
  if (status === 401) res.setHeader("WWW-Authenticate", "Bearer");
  const code = status === 401 ? "E_AUTH_REQUIRED" : status === 403 ? "E_AUTH_INVALID"
    : [413, 429, 503].includes(status) ? "E_RESOURCE_LIMIT" : "E_INPUT_INVALID";
  const error = status === 500 ? new Error() : new SecurityError(code, "Request rejected", status === 429 || status === 503);
  res.writeHead(status, { "Content-Type": "application/json", Connection: "close" });
  res.end(JSON.stringify(toStructuredError(error)));
}

// SDK validation errors can echo arguments. Preserve RPC framing, never forward diagnostics.
class RemoteTransport extends StreamableHTTPServerTransport {
  override send(message: JSONRPCMessage, options?: Parameters<StreamableHTTPServerTransport["send"]>[1]) {
    if ("error" in message) {
      const data = toStructuredError(new SecurityError("E_INPUT_INVALID", "Invalid MCP request"));
      message = { ...message, error: { code: message.error.code, message: data.error.message, data } };
    } else if ("result" in message && message.result.isError) {
      const text = JSON.stringify(toStructuredError(new Error()));
      message = { ...message, result: { isError: true, content: [{ type: "text", text }] } };
    }
    return super.send(message, options);
  }
}

function resolveWorkspace(directory: string) {
  const denied = new SecurityError("E_PATH_FORBIDDEN", "Invalid workspace document directory");
  if (!path.isAbsolute(directory)) throw denied;
  let workspaceRoot: string, docsRoot: string;
  try {
    workspaceRoot = realpathSync.native(process.cwd());
    docsRoot = realpathSync.native(directory);
  } catch {
    throw denied;
  }
  if (docsRoot !== workspaceRoot && !isContainedWithin(workspaceRoot, docsRoot)) throw denied;
  return { workspaceRoot, docsRoot };
}

export async function startAuthenticatedHttp(identity: ServerIdentity, env = process.env, host = "0.0.0.0") {
  const token = env.MEGAMAN_AUTH_TOKEN ?? "";
  if (!/^[A-Za-z0-9._~+/-]{32,256}={0,2}$/.test(token) || new Set(token).size < 12 ||
      /^(.+)\1+$/.test(token)) throw new Error("Strong host token required");
  const { workspaceRoot, docsRoot } = resolveWorkspace(env.MEGAMAN_HTTP_DOCS_DIR ?? "");
  const knowledge = new RemoteKnowledge(docsRoot,
    env.MEGAMAN_HTTP_DOCS?.split(",").map(name => name.trim()) ?? []);
  const expected = digest("Bearer " + token);
  const port = env.PORT ?? env.MEGAMAN_HTTP_PORT ?? "4711";
  if (!/^\d{1,5}$/.test(port) || Number(port) > 65535) throw new Error("Invalid port");
  const origins = new Set(env.MEGAMAN_HTTP_ORIGINS?.split(",").map(value => value.trim()));
  for (const origin of origins) {
    if (!origin.startsWith("https://") || new URL(origin).origin !== origin) throw new Error("Invalid origin");
  }

  // One private replica behind a proxy. Keep the authenticated MCP work budget
  // separate from cheap unauthenticated rejections and CORS preflights.
  // Never identify callers by untrusted forwarded IPs or bearer strings.
  type Budget = "authenticated" | "rejected" | "preflight";
  let reset = 0, active = 0;
  let counts: Record<Budget, number> = { authenticated: 0, rejected: 0, preflight: 0 };
  function takeBudget(budget: Budget): boolean {
    const now = Date.now();
    if (now >= reset) {
      reset = now + 60000;
      counts = { authenticated: 0, rejected: 0, preflight: 0 };
    }
    if (counts[budget] >= 120) return false;
    counts[budget]++;
    return true;
  }
  const http = createServer({ requestTimeout: 15000, headersTimeout: 10000, maxHeaderSize: 8192 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Vary", "Origin");
      res.setHeader("X-Content-Type-Options", "nosniff");
      const origin = req.headers.origin;
      if (origin !== undefined) {
        if (!origins.has(origin)) return reject(res, 403);
        res.setHeader("Access-Control-Allow-Origin", origin);
      }
      if (req.url === "/healthz" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end('{"ok":true}');
      }
      if (origin && req.method === "OPTIONS" && req.url === "/mcp") {
        if (!takeBudget("preflight")) return reject(res, 429);
        res.setHeader("Access-Control-Allow-Methods", "POST");
        res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, MCP-Protocol-Version");
        res.writeHead(204);
        return res.end();
      }
      // Classify only after the constant-time digest comparison (input size
      // is bounded by the HTTP header limit). Rejections never parse the body
      // or occupy authenticated concurrency slots.
      if (!timingSafeEqual(expected, digest(req.headers.authorization ?? "")) ||
          req.headersDistinct.authorization?.length !== 1) {
        return reject(res, takeBudget("rejected") ? 401 : 429);
      }
      if (!takeBudget("authenticated")) return reject(res, 429);
      if (req.url !== "/mcp") return reject(res, 404);
      if (req.method !== "POST") return reject(res, 405);
      if (active >= 8) return reject(res, 503);
      active++;
      let server: McpServer | undefined;
      res.once("close", () => {
        active--;
        void server?.close().catch(() => {});
      });
      try {
        const body = await parseBody(req);
        if (res.destroyed) return;
        const version = req.headers["mcp-protocol-version"];
        if (version !== undefined && (typeof version !== "string" || !SUPPORTED_PROTOCOL_VERSIONS.includes(version))) return reject(res, 400);
        const accept = req.headers.accept;
        if (!accept?.includes("application/json") || !accept.includes("text/event-stream")) return reject(res, 406);
        const parsed = JSONRPCMessageSchema.safeParse(body);
        if (!parsed.success) return reject(res, 400);
        const message = parsed.data;
        if ("method" in message && message.method === "tools/call") {
          const args = message.params?.arguments;
          if (args && typeof args === "object" && Object.keys(args).some(key =>
            /^(sql|querySql|db_?path|database_?path|MEGAMAN_CODEGRAPH_DB_PATH)$/i.test(key))) {
            return reject(res, 400);
          }
        }
        server = new McpServer(identity);
        knowledge.register(server, identity);
        registerCodeGraphTools(server, workspaceRoot);
        const transport = new RemoteTransport({ sessionIdGenerator: undefined, enableJsonResponse: false });
        await server.connect(transport);
        await transport.handleRequest(req, res, body);
      } catch (error) {
        reject(res, error instanceof HttpError ? error.status : 500);
      }
    });
  http.maxConnections = 32;
  http.setTimeout(45000, socket => socket.destroy());
  await new Promise<void>((resolve, fail) => {
    http.once("error", fail);
    http.listen(Number(port), host, () => { http.off("error", fail); resolve(); });
  });
  return http;
}
