import { EventEmitter } from "node:events";
import type { ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { SseHub } from "../../src/webui/server/sse-hub.js";

function response() {
  const res = Object.assign(new EventEmitter(), {
    writeHead: vi.fn(),
    write: vi.fn().mockReturnValue(true),
    end: vi.fn(),
    destroy: vi.fn(),
  });
  return { res, client: res as unknown as ServerResponse };
}

describe("WebUI SSE resource bounds", () => {
  it("caps persistent streams and recovers capacity when a client closes", () => {
    const hub = new SseHub();
    const live = Array.from({ length: 16 }, response);
    for (const { client } of live) hub.addClient(client);
    const overflow = response();
    hub.addClient(overflow.client);
    expect(overflow.res.writeHead).toHaveBeenCalledWith(429, expect.objectContaining({ "Retry-After": "3" }));
    expect(overflow.res.end).toHaveBeenCalledOnce();
    expect(overflow.res.write).not.toHaveBeenCalled();
    live[0].res.emit("close");
    const replacement = response();
    hub.addClient(replacement.client);
    expect(replacement.res.writeHead).toHaveBeenCalledWith(200, expect.anything());
  });

  it("closes every active stream and releases capacity", () => {
    const hub = new SseHub();
    const clients = Array.from({ length: 16 }, response);
    for (const { client } of clients) hub.addClient(client);
    hub.close();
    for (const { res } of clients) expect(res.destroy).toHaveBeenCalledOnce();
    hub.close();
    const replacement = response();
    hub.addClient(replacement.client);
    expect(replacement.res.writeHead).toHaveBeenCalledWith(200, expect.anything());
  });

  it("disconnects a backpressured stream without affecting healthy streams", () => {
    const hub = new SseHub();
    const slow = response();
    const healthy = response();
    hub.addClient(slow.client);
    hub.addClient(healthy.client);
    slow.res.write.mockReturnValue(false);
    hub.broadcast("telemetry", { synthetic: 1 });
    expect(slow.res.destroy).toHaveBeenCalledOnce();
    hub.broadcast("telemetry", { synthetic: 2 });
    expect(slow.res.write).toHaveBeenCalledTimes(2);
    expect(healthy.res.write).toHaveBeenCalledTimes(3);
  });
});
