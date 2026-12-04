import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { startSecureWebUiServer, type WebUiServerHandle } from "../../src/webui/server/index.js";

const handles: WebUiServerHandle[] = [];
const tmpDirs: string[] = [];

afterEach(async () => {
  for (const h of handles.splice(0)) await h.close();
  for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function rawRequest(port: number, reqPath: string, headers: Record<string, string> = {}): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: reqPath, method: "GET", headers }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

describe("Megaman Secure WebUI Server", () => {
  it("blocks DNS rebinding (evil.com Host) and Path Traversal with 403", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-"));
    tmpDirs.push(tmp);
    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);

    const evilRes = await rawRequest(srv.port, "/api/health", { Host: "evil.com" });
    expect(evilRes.status).toBe(403);

    const travRes = await fetch(`http://127.0.0.1:${srv.port}/api/file?path=../../etc/passwd`);
    expect(travRes.status).toBe(403);
  });

  it("supports /api/file/create, PUT /api/file, /api/tree, /api/graph, and /api/search", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-"));
    tmpDirs.push(tmp);
    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    const base = `http://127.0.0.1:${srv.port}`;

    const createRes = await fetch(`${base}/api/file/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: ".megaman/rules/net.md", title: "امنیت شبکه", type: "rule" }),
    });
    expect(createRes.status).toBe(201);

    const putRes = await fetch(`${base}/api/file`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: ".megaman/rules/net.md",
        content: "---\nid: net\ntitle: امنیت شبکه\ntype: rule\npriority: critical\nstatus: active\n---\n# امنیت\nبایند روی 127.0.0.1 و لینک به [[ghost-node]]",
      }),
    });
    expect(putRes.status).toBe(200);

    const treeRes = await fetch(`${base}/api/tree`).then((r) => r.json() as Promise<{ files: unknown[] }>);
    expect(treeRes.files.length).toBe(1);

    const graphRes = await fetch(`${base}/api/graph`).then((r) => r.json() as Promise<{ nodes: Array<{ id: string; ghost: boolean }> }>);
    expect(graphRes.nodes.some((n) => n.id === "ghost-node" && n.ghost)).toBe(true);

    const searchRes = await fetch(`${base}/api/search?q=${encodeURIComponent("127.0.0.1 امنیت")}`).then(
      (r) => r.json() as Promise<{ results: unknown[] }>
    );
    expect(searchRes.results.length).toBeGreaterThan(0);
  });
});
