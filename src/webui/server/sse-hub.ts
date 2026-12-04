import type { ServerResponse } from "node:http";

export class SseHub {
  private clients = new Set<ServerResponse>();

  public addClient(res: ServerResponse): void {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write("retry: 3000\n\n");
    this.clients.add(res);
    res.on("close", () => {
      this.clients.delete(res);
    });
  }

  public broadcast(event: string, payload: unknown): void {
    const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients) {
      client.write(msg);
    }
  }
}
