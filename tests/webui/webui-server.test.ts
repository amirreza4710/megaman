import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { startSecureWebUiServer, type WebUiServerHandle } from "../../src/webui/server/index.js";
import { MAX_JSON_BODY_BYTES } from "../../src/webui/server/routes.js";
import { parseMarkdownNote } from "../../src/rag/markdown-parser.js";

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

  it("rejects oversized JSON request bodies with 413 Payload Too Large", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-"));
    tmpDirs.push(tmp);
    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    const base = `http://127.0.0.1:${srv.port}`;

    const hugeContent = "a".repeat(MAX_JSON_BODY_BYTES + 1024);
    const res = await fetch(`${base}/api/file`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "big.md", content: hugeContent }),
    });
    expect(res.status).toBe(413);
    const json = (await res.json()) as { error: string };
    expect(json.error).toMatch(/Payload Too Large/i);

    // Also test chunked streaming without Content-Length header
    const chunkedStatus = await new Promise<number>((resolve, reject) => {
      const req = http.request(
        {
          host: "127.0.0.1",
          port: srv.port,
          path: "/api/file",
          method: "PUT",
          headers: { "Content-Type": "application/json", "Transfer-Encoding": "chunked" },
        },
        (r) => {
          r.resume();
          r.on("end", () => resolve(r.statusCode ?? 0));
        },
      );
      req.on("error", () => {
        // socket may close once 413 is flushed
      });
      const chunk = Buffer.alloc(256 * 1024, "x");
      for (let i = 0; i < 6; i++) {
        if (!req.destroyed) req.write(chunk);
      }
      if (!req.destroyed) req.end();
      setTimeout(() => reject(new Error("Timed out waiting for chunked 413 response")), 5000).unref();
    });
    expect(chunkedStatus).toBe(413);
    expect(fs.existsSync(path.join(tmp, "big.md"))).toBe(false);
  });

  it("returns 400 Bad Request on invalid JSON syntax without crashing", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-"));
    tmpDirs.push(tmp);
    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    const base = `http://127.0.0.1:${srv.port}`;

    const badSyntax = await fetch(`${base}/api/file`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: "{not valid json",
    });
    expect(badSyntax.status).toBe(400);
    const badJson = (await badSyntax.json()) as { error: string };
    expect(badJson.error).toMatch(/Invalid JSON/i);

    const badCreate = await fetch(`${base}/api/file/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "[]",
    });
    expect(badCreate.status).toBe(400);

    // Server remains healthy after bad requests
    const health = await fetch(`${base}/api/health`);
    expect(health.status).toBe(200);
  });

  it("rejects writes through symlinked parent directories or dangling symlinks with 403", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-ws-"));
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-outside-"));
    tmpDirs.push(tmp, outside);

    fs.symlinkSync(outside, path.join(tmp, "escape-dir"), "dir");
    fs.symlinkSync(path.join(outside, "dangling-target.md"), path.join(tmp, "dangling.md"));

    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    const base = `http://127.0.0.1:${srv.port}`;

    const putRes = await fetch(`${base}/api/file`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "escape-dir/nested/pwn.md", content: "# escaped" }),
    });
    expect(putRes.status).toBe(403);

    const createRes = await fetch(`${base}/api/file/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "escape-dir/pwn-create.md", title: "Escape", type: "doc" }),
    });
    expect(createRes.status).toBe(403);

    const danglingRes = await fetch(`${base}/api/file`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "dangling.md", content: "# dangling" }),
    });
    expect(danglingRes.status).toBe(403);

    expect(fs.readdirSync(outside)).toEqual([]);
  });

  it("sanitizes frontmatter newlines/control characters and allowlists type on /api/file/create", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-"));
    tmpDirs.push(tmp);
    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    const base = `http://127.0.0.1:${srv.port}`;

    const createRes = await fetch(`${base}/api/file/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: "notes/injected.md",
        title: "Safe Title\npriority: critical\r\nstatus: deprecated\u2028\x07",
        type: "rule\npriority: critical",
      }),
    });
    expect(createRes.status).toBe(201);
    const payload = (await createRes.json()) as { content: string };

    const parsed = parseMarkdownNote("notes/injected.md", payload.content);
    expect(parsed.frontmatter.priority).toBe("normal");
    expect(parsed.frontmatter.status).toBe("active");
    expect(parsed.frontmatter.type).toBe("doc");
    expect(parsed.frontmatter.title).not.toMatch(/[\r\n\u2028\u2029\x00-\x1f\x7f]/);

    // Frontmatter block must contain exactly the 5 expected keys
    const fmMatch = payload.content.match(/^---\n([\s\S]*?)\n---\n/);
    expect(fmMatch).not.toBeNull();
    const fmLines = fmMatch![1].split("\n");
    expect(fmLines).toHaveLength(5);
    expect(fmLines.map((l) => l.split(":")[0])).toEqual(["id", "title", "type", "priority", "status"]);
  });
});
