import type { ServerResponse } from "node:http";

const MAX_SSE_CLIENTS = 16;

export class SseHub {
  private clients = new Set<ServerResponse>();

  public addClient(res: ServerResponse): void {
    if (this.clients.size >= MAX_SSE_CLIENTS) {
      res.writeHead(429, {
        "Content-Type": "application/json; charset=utf-8",
        "Retry-After": "3",
      });
      res.end(JSON.stringify({ error: "Too many SSE clients" }));
      return;
    }
    this.clients.add(res);
    res.once("close", () => this.clients.delete(res));
    res.once("error", () => this.disconnect(res));
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    if (!res.write("retry: 3000\n\n")) this.disconnect(res);
  }

  private disconnect(client: ServerResponse): void {
    this.clients.delete(client);
    client.destroy();
  }

  public close(): void {
    for (const client of this.clients) this.disconnect(client);
  }

  public broadcast(event: string, payload: unknown): void {
    const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients) {
      // Drop slow clients rather than growing their pending write buffers.
      if (client.destroyed || client.writableEnded || !client.write(msg)) {
        this.disconnect(client);
      }
    }
  }
}
