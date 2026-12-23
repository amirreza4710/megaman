import http from "node:http";
import { MegamanIndexStore } from "../../rag/index-store.js";
import { TelemetryEventBus } from "../../telemetry/event-bus.js";
import { renderWebUiHtml } from "../client/render-html.js";
import { createApiHandler } from "./routes.js";
import { applySecurityHeaders, validateHostAndOrigin } from "./security.js";
import { SseHub } from "./sse-hub.js";

export interface WebUiServerHandle {
  server: http.Server;
  port: number;
  close: () => Promise<void>;
}

function listenOnce(server: http.Server, port: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const onError = (err: NodeJS.ErrnoException) => {
      server.removeListener("listening", onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, "127.0.0.1");
  });
}

function buildPortCandidates(requestedPort: number): number[] {
  if (requestedPort === 0) return [0];
  const raw = [
    requestedPort,
    requestedPort + 1,
    requestedPort + 2,
    requestedPort + 3,
    requestedPort + 4,
    requestedPort + 5,
    14710,
    24710,
    34710,
    0,
  ];
  const seen = new Set<number>();
  const candidates: number[] = [];
  for (const p of raw) {
    if (p >= 0 && p <= 65535 && !seen.has(p)) {
      seen.add(p);
      candidates.push(p);
    }
  }
  return candidates;
}

async function listenWithFallback(server: http.Server, requestedPort: number): Promise<number> {
  const candidates = buildPortCandidates(requestedPort);
  let firstErrorCode: string | undefined;
  let lastError: unknown;

  for (const candidate of candidates) {
    try {
      await listenOnce(server, candidate);
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : candidate;
      if (firstErrorCode) {
        console.warn(`Port ${requestedPort} unavailable (${firstErrorCode}). Switched to http://127.0.0.1:${actualPort}`);
      }
      return actualPort;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "EACCES" || code === "EADDRINUSE") {
        if (!firstErrorCode) firstErrorCode = code;
        lastError = err;
        continue;
      }
      throw err;
    }
  }

  throw lastError ?? new Error(`Failed to bind WebUI server on port ${requestedPort}`);
}

export async function startSecureWebUiServer(workspaceRoot: string, port = 4710): Promise<WebUiServerHandle> {
  const store = new MegamanIndexStore(workspaceRoot);
  const sse = new SseHub();
  const telemetry = new TelemetryEventBus(workspaceRoot);
  const unsubscribeTelemetry = telemetry.subscribe((event) => {
    sse.broadcast("telemetry", event);
  });
  const apiHandler = createApiHandler(workspaceRoot, store, sse, telemetry);

  const server = http.createServer(async (req, res) => {
    try {
      applySecurityHeaders(res);
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      if (!validateHostAndOrigin(req, actualPort)) {
        res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Forbidden Host or Origin" }));
        return;
      }

      const handled = await apiHandler(req, res);
      if (handled) return;

      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderWebUiHtml());
    } catch {
      if (!res.headersSent && !res.writableEnded) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Internal Server Error" }));
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  });

  const actualPort = await listenWithFallback(server, port);

  return {
    server,
    port: actualPort,
    close: () =>
      new Promise<void>((resolve, reject) => {
        unsubscribeTelemetry();
        server.close((err) => (err ? reject(err) : resolve()));
        sse.close();
      }),
  };
}
