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

export async function startSecureWebUiServer(workspaceRoot: string, port = 4710): Promise<WebUiServerHandle> {
  const store = new MegamanIndexStore(workspaceRoot);
  const sse = new SseHub();
  const telemetry = new TelemetryEventBus(workspaceRoot);
  const unsubscribeTelemetry = telemetry.subscribe((event) => {
    sse.broadcast("telemetry", event);
  });
  const apiHandler = createApiHandler(workspaceRoot, store, sse, telemetry);

  const server = http.createServer(async (req, res) => {
    applySecurityHeaders(res);
    const addr = server.address();
    const actualPort = typeof addr === "object" && addr ? addr.port : port;
    if (!validateHostAndOrigin(req, actualPort)) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Forbidden Host or Origin" }));
      return;
    }

    const handled = await apiHandler(req, res);
    if (handled) return;

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderWebUiHtml());
  });

  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", () => resolve()));
  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;

  return {
    server,
    port: actualPort,
    close: () =>
      new Promise<void>((resolve, reject) => {
        unsubscribeTelemetry();
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
