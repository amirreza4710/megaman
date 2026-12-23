import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startSecureWebUiServer, type WebUiServerHandle } from "../../src/webui/server/index.js";
import { MAX_JSON_BODY_BYTES, WEBUI_MARKDOWN_LIMITS } from "../../src/webui/server/routes.js";
import { resolveSafeMarkdownPath } from "../../src/webui/server/security.js";
import { MegamanIndexStore } from "../../src/rag/index-store.js";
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
  it("bounds live SSE clients, keeps health available, and closes active streams on shutdown", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-sse-"));
    tmpDirs.push(tmp);
    const srv = await startSecureWebUiServer(tmp, 0);
    const requests: http.ClientRequest[] = [];
    try {
      for (let i = 0; i < 16; i++) {
        const status = await new Promise<number>((resolve, reject) => {
          const req = http.get({ host: "127.0.0.1", port: srv.port, path: "/api/events", agent: false }, (res) => {
            res.resume();
            resolve(res.statusCode ?? 0);
          });
          requests.push(req);
          req.on("error", reject);
        });
        expect(status).toBe(200);
      }
      const overflow = await rawRequest(srv.port, "/api/events");
      expect(overflow.status).toBe(429);
      expect((await rawRequest(srv.port, "/api/health")).status).toBe(200);
      // Do not close the clients ourselves before shutdown.
      await srv.close();
    } finally {
      for (const req of requests) req.destroy();
      if (srv.server.listening) await srv.close();
    }
  });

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

  it("rejects oversized Markdown reads and full-workspace scans without losing health", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-bounds-"));
    tmpDirs.push(tmp);
    const fd = fs.openSync(path.join(tmp, "large.md"), "wx+");
    try { fs.ftruncateSync(fd, 1024 * 1024 + 1); } finally { fs.closeSync(fd); }
    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    const base = `http://127.0.0.1:${srv.port}`;
    for (const [url, method] of [["/api/file?path=large.md", "GET"], ["/api/tree", "GET"], ["/api/reindex", "POST"]]) {
      const res = await fetch(base + url, { method });
      expect(res.status).toBe(413);
      expect(await res.json()).toMatchObject({ code: "E_RESOURCE_LIMIT" });
    }
    expect((await fetch(base + "/api/health")).status).toBe(200);
  });

  it("preflights workspace limits before editing or creating a note", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-bounds-edit-"));
    tmpDirs.push(tmp);
    const existing = path.join(tmp, "existing.md");
    fs.writeFileSync(existing, "# Original", { flag: "wx" });
    const fd = fs.openSync(path.join(tmp, "large.md"), "wx+");
    try { fs.ftruncateSync(fd, WEBUI_MARKDOWN_LIMITS.maxFileBytes + 1); } finally { fs.closeSync(fd); }
    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    const base = `http://127.0.0.1:${srv.port}`;
    const put = (notePath: string, content: string) => fetch(base + "/api/file", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: notePath, content }),
    });
    expect((await put("existing.md", "# Changed")).status).toBe(413);
    expect((await fetch(base + "/api/file?path=existing.md").then(r => r.json())).content).toBe("# Original");
    const create = await fetch(base + "/api/file/create", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "new.md", title: "New" }),
    });
    expect(create.status).toBe(413);
    expect((await fetch(base + "/api/file?path=new.md")).status).toBe(404);
    // Replacing the oversized target itself is a supported remediation.
    expect((await put("large.md", "# Small")).status).toBe(200);
    expect((await fetch(base + "/api/tree")).status).toBe(200);
  });

  it("rejects aggregate Markdown bytes even when every note is within the individual cap", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-bounds-total-"));
    tmpDirs.push(tmp);
    const limits = WEBUI_MARKDOWN_LIMITS;
    for (let i = 0; i <= limits.maxTotalBytes / limits.maxFileBytes; i++) {
      const fd = fs.openSync(path.join(tmp, `note-${i}.md`), "wx+");
      try { fs.ftruncateSync(fd, limits.maxFileBytes); } finally { fs.closeSync(fd); }
    }
    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    expect((await rawRequest(srv.port, "/api/tree")).status).toBe(413);
    expect((await rawRequest(srv.port, "/api/health")).status).toBe(200);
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

  it("rejects intra-workspace symlinks to .env, key files, .git targets, and symlinked parent directories", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-symlink-"));
    tmpDirs.push(tmp);

    fs.mkdirSync(path.join(tmp, "docs"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "secrets"), { recursive: true });
    fs.mkdirSync(path.join(tmp, ".git"), { recursive: true });

    const envPath = path.join(tmp, ".env");
    const keyPath = path.join(tmp, "secrets", "private.key");
    const gitCanaryPath = path.join(tmp, ".git", "canary-target");
    const realNotePath = path.join(tmp, "docs", "real.md");

    fs.writeFileSync(envPath, "CANARY_SECRET=placeholder_value\n", "utf8");
    fs.writeFileSync(keyPath, "CANARY_PRIVATE_KEY_MATERIAL\n", "utf8");
    fs.writeFileSync(gitCanaryPath, "ORIGINAL_GIT_CANARY\n", "utf8");
    fs.writeFileSync(realNotePath, "# Real Note\n", "utf8");

    fs.symlinkSync("../.env", path.join(tmp, "docs", "note.md"));
    fs.symlinkSync("../secrets/private.key", path.join(tmp, "docs", "key-link.md"));
    fs.symlinkSync("../.git/canary-target", path.join(tmp, "docs", "git-link.md"));
    fs.symlinkSync("./real.md", path.join(tmp, "docs", "md-link.md"));
    fs.symlinkSync(path.join(tmp, ".git"), path.join(tmp, "docs", "git-dir-link"), "dir");
    fs.symlinkSync(path.join(tmp, "docs"), path.join(tmp, "linked-docs"), "dir");

    const srv = await startSecureWebUiServer(tmp, 0);
    handles.push(srv);
    const base = `http://127.0.0.1:${srv.port}`;

    // Intra-workspace symlinked files (.env, .key, .git, and even another .md)
    for (const relPath of ["docs/note.md", "docs/key-link.md", "docs/git-link.md", "docs/md-link.md"]) {
      const getRes = await fetch(`${base}/api/file?path=${encodeURIComponent(relPath)}`);
      expect(getRes.status).toBe(403);
      expect(await getRes.json()).toEqual({ error: "Forbidden path" });

      const putRes = await fetch(`${base}/api/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relPath, content: "CANARY_OVERWRITE\n" }),
      });
      expect(putRes.status).toBe(403);
      expect(await putRes.json()).toEqual({ error: "Forbidden path" });

      const postRes = await fetch(`${base}/api/file/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relPath, title: "Canary", type: "doc" }),
      });
      expect(postRes.status).toBe(403);
      expect(await postRes.json()).toEqual({ error: "Forbidden path" });
    }

    // Intra-workspace symlinked parent directories (both existing and non-existent targets)
    for (const relPath of [
      "docs/git-dir-link/canary-target.md",
      "linked-docs/real.md",
      "linked-docs/new-note.md",
    ]) {
      const getRes = await fetch(`${base}/api/file?path=${encodeURIComponent(relPath)}`);
      expect(getRes.status).toBe(403);

      const putRes = await fetch(`${base}/api/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relPath, content: "# through symlink dir" }),
      });
      expect(putRes.status).toBe(403);

      const postRes = await fetch(`${base}/api/file/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relPath, title: "Symlink Dir", type: "doc" }),
      });
      expect(postRes.status).toBe(403);
    }

    // Direct .git and secret-file paths (non-existent and existing)
    for (const relPath of [".git/notes.md", ".git/hooks/note.md", ".env.md", "docs/.env.local.md"]) {
      const getRes = await fetch(`${base}/api/file?path=${encodeURIComponent(relPath)}`);
      expect(getRes.status).toBe(403);

      const putRes = await fetch(`${base}/api/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relPath, content: "# blocked" }),
      });
      expect(putRes.status).toBe(403);

      const postRes = await fetch(`${base}/api/file/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relPath, title: "Blocked", type: "doc" }),
      });
      expect(postRes.status).toBe(403);
    }

    // Regular .md reads/writes remain unaffected
    const validGet = await fetch(`${base}/api/file?path=docs/real.md`);
    expect(validGet.status).toBe(200);
    const validPayload = (await validGet.json()) as { content: string };
    expect(validPayload.content).toBe("# Real Note\n");

    // All canary files remain completely untouched
    expect(fs.readFileSync(envPath, "utf8")).toBe("CANARY_SECRET=placeholder_value\n");
    expect(fs.readFileSync(keyPath, "utf8")).toBe("CANARY_PRIVATE_KEY_MATERIAL\n");
    expect(fs.readFileSync(gitCanaryPath, "utf8")).toBe("ORIGINAL_GIT_CANARY\n");
    expect(fs.readFileSync(realNotePath, "utf8")).toBe("# Real Note\n");
    expect(fs.existsSync(path.join(tmp, ".git", "notes.md"))).toBe(false);
    expect(fs.existsSync(path.join(tmp, ".env.md"))).toBe(false);
  });

  it("resolveSafeMarkdownPath returns canonical paths for valid Markdown files and rejects directories/symlinks/.git/secrets", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-resolve-"));
    tmpDirs.push(tmp);

    const realRoot = fs.realpathSync(tmp);
    fs.mkdirSync(path.join(tmp, ".megaman", "notes"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "folder.md"), { recursive: true });
    const upperMd = path.join(tmp, ".megaman", "notes", "README.MD");
    fs.writeFileSync(upperMd, "# Uppercase MD\n", "utf8");

    expect(resolveSafeMarkdownPath(tmp, ".megaman/notes/README.MD")).toBe(fs.realpathSync(upperMd));
    expect(resolveSafeMarkdownPath(tmp, ".megaman/notes/new-note.md")).toBe(
      path.join(realRoot, ".megaman", "notes", "new-note.md"),
    );
    expect(resolveSafeMarkdownPath(tmp, "folder.md")).toBeNull();
    expect(resolveSafeMarkdownPath(tmp, ".git/HEAD.md")).toBeNull();
    expect(resolveSafeMarkdownPath(tmp, ".GIT/nested/note.md")).toBeNull();
    expect(resolveSafeMarkdownPath(tmp, ".env.md")).toBeNull();
    expect(resolveSafeMarkdownPath(tmp, "notes/secret.key")).toBeNull();
  });

  it("rejects invalid /api/search topK values with 400 JSON error before calling store.search", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-search-invalid-"));
    let srv: WebUiServerHandle | undefined;
    const searchSpy = vi.spyOn(MegamanIndexStore.prototype, "search");
    try {
      fs.writeFileSync(
        path.join(tmp, "note.md"),
        "---\nid: note-1\ntitle: Search Target\ntype: doc\npriority: normal\nstatus: active\n---\n# Search Target\nneedle token\n",
        "utf8",
      );
      srv = await startSecureWebUiServer(tmp, 0);
      const base = `http://127.0.0.1:${srv.port}`;

      const reindexRes = await fetch(`${base}/api/reindex`, { method: "POST" });
      expect(reindexRes.status).toBe(200);

      const invalidQueries = [
        "?q=needle&topK=-1",
        "?q=needle&topK=0",
        "?q=needle&topK=1.5",
        "?q=needle&topK=21",
        "?q=needle&topK=1e9",
        "?q=needle&topK=Infinity",
        "?q=needle&topK=-Infinity",
        "?q=needle&topK=NaN",
        "?q=needle&topK=abc",
        "?q=needle&topK=",
        "?q=needle&topK=%20%20%20",
        "?q=needle&topK=0&topK=5",
        "?q=&topK=0",
      ];

      for (const query of invalidQueries) {
        searchSpy.mockClear();
        const res = await fetch(`${base}/api/search${query}`);
        expect(res.status, `expected 400 for ${query}`).toBe(400);
        expect(res.headers.get("content-type") ?? "", `expected JSON content-type for ${query}`).toContain(
          "application/json",
        );
        expect(await res.json(), `expected exact error body for ${query}`).toEqual({
          error: "topK must be an integer between 1 and 20",
        });
        expect(searchSpy, `store.search should not be called for ${query}`).not.toHaveBeenCalled();
      }

      const healthRes = await fetch(`${base}/api/health`);
      expect(healthRes.status).toBe(200);
    } finally {
      searchSpy.mockRestore();
      if (srv) await srv.close();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("accepts valid /api/search topK values, preserves coercion/first-wins/filtering, and skips search on empty q", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-search-valid-"));
    let srv: WebUiServerHandle | undefined;
    const searchSpy = vi.spyOn(MegamanIndexStore.prototype, "search");
    try {
      for (let i = 1; i <= 25; i++) {
        const noteType = i % 2 === 0 ? "rule" : "doc";
        fs.writeFileSync(
          path.join(tmp, `note-${i}.md`),
          `---\nid: note-${i}\ntitle: Note ${i}\ntype: ${noteType}\npriority: normal\nstatus: active\n---\n# Note ${i}\ncommonsearchtoken item-${i}\n`,
          "utf8",
        );
      }

      srv = await startSecureWebUiServer(tmp, 0);
      const base = `http://127.0.0.1:${srv.port}`;

      const reindexRes = await fetch(`${base}/api/reindex`, { method: "POST" });
      expect(reindexRes.status).toBe(200);

      const validCases: Array<{ query: string; expectedTopK: number }> = [
        { query: "?q=commonsearchtoken", expectedTopK: 10 },
        { query: "?q=commonsearchtoken&topK=1", expectedTopK: 1 },
        { query: "?q=commonsearchtoken&topK=8", expectedTopK: 8 },
        { query: "?q=commonsearchtoken&topK=20", expectedTopK: 20 },
        { query: "?q=commonsearchtoken&topK=1.0", expectedTopK: 1 },
        { query: "?q=commonsearchtoken&topK=1e1", expectedTopK: 10 },
        { query: "?q=commonsearchtoken&topK=0xA", expectedTopK: 10 },
        { query: "?q=commonsearchtoken&topK=%205%20", expectedTopK: 5 },
        { query: "?q=commonsearchtoken&topK=5&topK=0", expectedTopK: 5 },
      ];

      for (const { query, expectedTopK } of validCases) {
        searchSpy.mockClear();
        const res = await fetch(`${base}/api/search${query}`);
        expect(res.status, `expected 200 for ${query}`).toBe(200);
        expect(res.headers.get("content-type") ?? "").toContain("application/json");
        const payload = (await res.json()) as {
          results: Array<{ chunk: { type: string; filePath: string; content: string }; score: number }>;
        };
        expect(searchSpy).toHaveBeenCalledTimes(1);
        expect(searchSpy).toHaveBeenCalledWith("commonsearchtoken", expectedTopK);
        expect(payload.results).toHaveLength(expectedTopK);
        expect(payload.results[0]).toMatchObject({
          chunk: {
            type: expect.any(String),
            filePath: expect.any(String),
            content: expect.stringContaining("commonsearchtoken"),
          },
          score: expect.any(Number),
        });
      }

      // Verify type filtering preserves DTO shape and filters results after store.search
      searchSpy.mockClear();
      const filteredRes = await fetch(`${base}/api/search?q=commonsearchtoken&topK=20&type=rule`);
      expect(filteredRes.status).toBe(200);
      const filteredPayload = (await filteredRes.json()) as {
        results: Array<{ chunk: { type: string; filePath: string }; score: number }>;
      };
      expect(searchSpy).toHaveBeenCalledTimes(1);
      expect(searchSpy).toHaveBeenCalledWith("commonsearchtoken", 20);
      expect(filteredPayload.results.length).toBeGreaterThan(0);
      expect(filteredPayload.results.length).toBeLessThan(20);
      expect(filteredPayload.results.every((r) => r.chunk.type === "rule")).toBe(true);

      // Verify empty q with valid topK does not call store.search
      searchSpy.mockClear();
      const emptyQRes = await fetch(`${base}/api/search?q=&topK=5`);
      expect(emptyQRes.status).toBe(200);
      expect(await emptyQRes.json()).toEqual({ results: [] });
      expect(searchSpy).not.toHaveBeenCalled();

      // Verify /api/health remains healthy
      const healthRes = await fetch(`${base}/api/health`);
      expect(healthRes.status).toBe(200);
      expect(await healthRes.json()).toMatchObject({ status: "ok" });
    } finally {
      searchSpy.mockRestore();
      if (srv) await srv.close();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("bounds /api/activity limit to positive integers capped at 500 with 50 fallback and no file mutation", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-activity-limit-"));
    let srv: WebUiServerHandle | undefined;
    try {
      const telemetryDir = path.join(tmp, ".megaman");
      const activityPath = path.join(telemetryDir, "activity.jsonl");
      fs.mkdirSync(telemetryDir, { recursive: true });

      const seededEvents = Array.from({ length: 600 }, (_, index) => {
        const seq = index + 1;
        return {
          id: `evt-${String(seq).padStart(3, "0")}`,
          timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, seq)).toISOString(),
          type: "system" as const,
          source: "activity-limit-test",
          message: `seeded event ${seq}`,
          metadata: { seq },
        };
      });
      const seededContent = `${seededEvents.map((event) => JSON.stringify(event)).join("\n")}\n`;
      fs.writeFileSync(activityPath, seededContent, "utf8");
      const expectedFileBytes = fs.readFileSync(activityPath);

      srv = await startSecureWebUiServer(tmp, 0);
      const base = `http://127.0.0.1:${srv.port}`;

      const cases: Array<{ query: string; expectedCount: number }> = [
        // Default, boundary, and upper cap
        { query: "", expectedCount: 50 },
        { query: "?limit=1", expectedCount: 1 },
        { query: "?limit=50", expectedCount: 50 },
        { query: "?limit=500", expectedCount: 500 },
        { query: "?limit=501", expectedCount: 500 },
        { query: "?limit=1e9", expectedCount: 500 },
        { query: "?limit=1e308", expectedCount: 500 },
        // Invalid and fractional values fall back to 50
        { query: "?limit=1.5", expectedCount: 50 },
        { query: "?limit=0", expectedCount: 50 },
        { query: "?limit=-1", expectedCount: 50 },
        { query: "?limit=Infinity", expectedCount: 50 },
        { query: "?limit=-Infinity", expectedCount: 50 },
        { query: "?limit=NaN", expectedCount: 50 },
        { query: "?limit=abc", expectedCount: 50 },
        { query: "?limit=", expectedCount: 50 },
        { query: "?limit=%20%20%20", expectedCount: 50 },
        // Valid Number(...) integer notations
        { query: "?limit=1.0", expectedCount: 1 },
        { query: "?limit=1e1", expectedCount: 10 },
        { query: "?limit=0xA", expectedCount: 10 },
        { query: "?limit=%205%20", expectedCount: 5 },
        // Repeated query parameter first-wins semantics
        { query: "?limit=5&limit=501", expectedCount: 5 },
        { query: "?limit=0&limit=5", expectedCount: 50 },
      ];

      for (const { query, expectedCount } of cases) {
        const res = await fetch(`${base}/api/activity${query}`);
        expect(res.status, `expected 200 for ${query || "(omitted)"}`).toBe(200);
        expect(res.headers.get("content-type") ?? "", `expected JSON content-type for ${query || "(omitted)"}`).toContain(
          "application/json",
        );
        const payload = (await res.json()) as { events: typeof seededEvents };
        expect(payload, `expected exact tail of ${expectedCount} events for ${query || "(omitted)"}`).toEqual({
          events: seededEvents.slice(-expectedCount),
        });
        expect(
          fs.readFileSync(activityPath).equals(expectedFileBytes),
          `expected activity.jsonl bytes unchanged after ${query || "(omitted)"}`,
        ).toBe(true);
      }

      const healthRes = await fetch(`${base}/api/health`);
      expect(healthRes.status).toBe(200);
      expect(await healthRes.json()).toMatchObject({ status: "ok" });
    } finally {
      if (srv) await srv.close();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("preserves /api/activity last-N nonempty line filtering without backfill on mixed invalid tail", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-ui-activity-mixed-"));
    let srv: WebUiServerHandle | undefined;
    try {
      const telemetryDir = path.join(tmp, ".megaman");
      const activityPath = path.join(telemetryDir, "activity.jsonl");
      fs.mkdirSync(telemetryDir, { recursive: true });

      const validPrefix = Array.from({ length: 590 }, (_, index) => {
        const seq = index + 1;
        return {
          id: `prefix-${String(seq).padStart(3, "0")}`,
          timestamp: new Date(Date.UTC(2026, 0, 2, 0, 0, seq)).toISOString(),
          type: "tool_call" as const,
          source: "mixed-tail-test",
          message: `prefix event ${seq}`,
        };
      });

      const validTail1 = {
        id: "tail-valid-1",
        timestamp: "2026-01-02T01:00:01.000Z",
        type: "tool_result" as const,
        source: "mixed-tail-test",
        message: "tail valid 1",
      };
      const validTail2 = {
        id: "tail-valid-2",
        timestamp: "2026-01-02T01:00:02.000Z",
        type: "lint_run" as const,
        source: "mixed-tail-test",
        message: "tail valid 2",
      };
      const validTail3 = {
        id: "tail-valid-3",
        timestamp: "2026-01-02T01:00:03.000Z",
        type: "system" as const,
        source: "mixed-tail-test",
        message: "tail valid 3",
      };

      // Last 10 nonempty lines: 3 valid events mixed with 7 malformed/invalid-shape entries
      const tailLines = [
        JSON.stringify(validTail1),
        "{not-valid-json",
        JSON.stringify({ id: "bad-type", timestamp: "2026-01-02T01:00:00.000Z", type: "invalid_type", source: "x", message: "y" }),
        "",
        "   ",
        JSON.stringify({ id: "missing-message", timestamp: "2026-01-02T01:00:00.000Z", type: "system", source: "x" }),
        JSON.stringify(validTail2),
        JSON.stringify(["not", "an", "object"]),
        JSON.stringify({ id: "bad-meta", timestamp: "2026-01-02T01:00:00.000Z", type: "system", source: "x", message: "y", metadata: ["bad"] }),
        "null",
        JSON.stringify(validTail3),
        "{\"truncated\": true",
        "",
      ];

      const rawContent = `${[...validPrefix.map((e) => JSON.stringify(e)), ...tailLines].join("\n")}\n`;
      fs.writeFileSync(activityPath, rawContent, "utf8");
      const expectedFileBytes = fs.readFileSync(activityPath);

      srv = await startSecureWebUiServer(tmp, 0);
      const base = `http://127.0.0.1:${srv.port}`;

      // limit=10 slices last 10 nonempty lines and returns only the 3 valid ones in order (no backfill from prefix)
      const tailRes = await fetch(`${base}/api/activity?limit=10`);
      expect(tailRes.status).toBe(200);
      expect(tailRes.headers.get("content-type") ?? "").toContain("application/json");
      expect(await tailRes.json()).toEqual({
        events: [validTail1, validTail2, validTail3],
      });
      expect(fs.readFileSync(activityPath).equals(expectedFileBytes)).toBe(true);

      // limit=501 caps at 500 nonempty lines (490 from prefix + 10 tail lines -> 493 valid events)
      const cappedRes = await fetch(`${base}/api/activity?limit=501`);
      expect(cappedRes.status).toBe(200);
      expect(await cappedRes.json()).toEqual({
        events: [...validPrefix.slice(-490), validTail1, validTail2, validTail3],
      });
      expect(fs.readFileSync(activityPath).equals(expectedFileBytes)).toBe(true);

      // limit=1.5 falls back to 50 nonempty lines (40 from prefix + 10 tail lines -> 43 valid events)
      const fracRes = await fetch(`${base}/api/activity?limit=1.5`);
      expect(fracRes.status).toBe(200);
      expect(await fracRes.json()).toEqual({
        events: [...validPrefix.slice(-40), validTail1, validTail2, validTail3],
      });
      expect(fs.readFileSync(activityPath).equals(expectedFileBytes)).toBe(true);

      const healthRes = await fetch(`${base}/api/health`);
      expect(healthRes.status).toBe(200);
      expect(await healthRes.json()).toMatchObject({ status: "ok" });
    } finally {
      if (srv) await srv.close();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
