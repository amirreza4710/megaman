import { existsSync, mkdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../../src/cli.js";
import { registerRagTools } from "../../src/mcp/tools/rag-tools.js";
import { MegamanIndexStore } from "../../src/rag/index-store.js";
import { VectorStore } from "../../src/rag/vectorStore.js";
import { SecurityError } from "../../src/security/errors.js";
import { assertSafeWorkspaceDirectory } from "../../src/security/pathValidator.js";
import { startSecureWebUiServer } from "../../src/webui/server/index.js";

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function expectPathForbiddenWithoutHostPath(err: unknown, forbiddenFragment: string): void {
  expect(err).toBeInstanceOf(SecurityError);
  const secErr = err as SecurityError;
  expect(secErr.code).toBe("E_PATH_FORBIDDEN");
  expect(secErr.message).not.toContain(forbiddenFragment);
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("assertSafeWorkspaceDirectory", () => {
  it("accepts normal and not-yet-created directories inside workspace and rejects escapes or symlinks", async () => {
    const parent = await makeTempDir("megaman-dir-validator-");
    const workspace = path.join(parent, "ws");
    const outsideDir = path.join(parent, "outside");
    await mkdir(workspace, { recursive: true });
    await mkdir(outsideDir, { recursive: true });

    const missing = assertSafeWorkspaceDirectory(workspace, path.join(".megaman", "vectors"));
    expect(missing.exists).toBe(false);

    await mkdir(path.join(workspace, ".megaman", "vectors"), { recursive: true });
    const existing = assertSafeWorkspaceDirectory(workspace, path.join(".megaman", "vectors"));
    expect(existing.exists).toBe(true);

    await writeFile(path.join(workspace, "regular.txt"), "data", "utf8");
    expect(() => assertSafeWorkspaceDirectory(workspace, "regular.txt")).toThrowError(SecurityError);
    expect(() => assertSafeWorkspaceDirectory(workspace, "../outside")).toThrowError(SecurityError);

    symlinkSync(outsideDir, path.join(workspace, "linked-dir"), "dir");
    try {
      assertSafeWorkspaceDirectory(workspace, "linked-dir");
      expect.unreachable("Expected SecurityError for symlinked directory");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
  });
});

describe("MegamanIndexStore symlink containment", () => {
  it("rejects symlinked .megaman, .megaman/state, and .megaman/vectors directories", async () => {
    const parent = await makeTempDir("megaman-index-store-dirs-");
    const outsideDir = path.join(parent, "outside");
    await mkdir(outsideDir, { recursive: true });

    // Symlinked .megaman
    const ws1 = path.join(parent, "ws1");
    await mkdir(ws1, { recursive: true });
    symlinkSync(outsideDir, path.join(ws1, ".megaman"), "dir");
    try {
      new MegamanIndexStore(ws1);
      expect.unreachable("Expected SecurityError for symlinked .megaman");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(existsSync(path.join(outsideDir, "state"))).toBe(false);
    expect(existsSync(path.join(outsideDir, "vectors"))).toBe(false);

    // Symlinked .megaman/state
    const ws2 = path.join(parent, "ws2");
    await mkdir(path.join(ws2, ".megaman"), { recursive: true });
    symlinkSync(outsideDir, path.join(ws2, ".megaman", "state"), "dir");
    try {
      new MegamanIndexStore(ws2);
      expect.unreachable("Expected SecurityError for symlinked .megaman/state");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }

    // Symlinked .megaman/vectors
    const ws3 = path.join(parent, "ws3");
    await mkdir(path.join(ws3, ".megaman"), { recursive: true });
    symlinkSync(outsideDir, path.join(ws3, ".megaman", "vectors"), "dir");
    try {
      new MegamanIndexStore(ws3);
      expect.unreachable("Expected SecurityError for symlinked .megaman/vectors");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
  });

  it("rejects symlinked index JSON files on load() and on post-init save() without overwriting canary", async () => {
    const parent = await makeTempDir("megaman-index-store-files-");
    const outside = path.join(parent, "outside");
    await mkdir(outside, { recursive: true });
    const canary = path.join(outside, "canary.json");
    await writeFile(canary, "{}", "utf8");

    const targets: Array<[string, string]> = [
      ["state", "index-manifest.json"],
      ["state", "graph-cache.json"],
      ["vectors", "chunks.json"],
    ];

    for (const [subDir, fileName] of targets) {
      const ws = path.join(parent, `ws-load-${fileName}`);
      await mkdir(path.join(ws, ".megaman", subDir), { recursive: true });
      symlinkSync(canary, path.join(ws, ".megaman", subDir, fileName), "file");

      try {
        new MegamanIndexStore(ws);
        expect.unreachable(`Expected SecurityError for symlinked ${fileName}`);
      } catch (err) {
        expectPathForbiddenWithoutHostPath(err, parent);
      }
      expect(readFileSync(canary, "utf8")).toBe("{}");
    }

    // Dangling file symlink on load()
    const wsDangling = path.join(parent, "ws-dangling");
    await mkdir(path.join(wsDangling, ".megaman", "state"), { recursive: true });
    symlinkSync(path.join(outside, "missing.json"), path.join(wsDangling, ".megaman", "state", "index-manifest.json"), "file");
    try {
      new MegamanIndexStore(wsDangling);
      expect.unreachable("Expected SecurityError for dangling symlink");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }

    // Post-init symlink swap before indexFiles() / save()
    const wsSwap = path.join(parent, "ws-swap");
    await mkdir(wsSwap, { recursive: true });
    const store = new MegamanIndexStore(wsSwap);
    const manifestPath = path.join(wsSwap, ".megaman", "state", "index-manifest.json");
    if (existsSync(manifestPath)) unlinkSync(manifestPath);
    symlinkSync(canary, manifestPath, "file");

    try {
      store.indexFiles([{ filePath: "note.md", content: "# Note\nHello world" }]);
      expect.unreachable("Expected SecurityError on save() after symlink swap");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(readFileSync(canary, "utf8")).toBe("{}");
    const stateEntries = await readdir(path.join(wsSwap, ".megaman", "state"));
    expect(stateEntries.filter((f) => f.includes(".tmp-"))).toEqual([]);
  });

  it("persists and reloads normally including under a symlinked workspace parent directory", async () => {
    const parent = await makeTempDir("megaman-index-store-normal-");
    const workspace = path.join(parent, "workspace");
    await mkdir(workspace, { recursive: true });
    const workspaceLink = path.join(parent, "workspace-link");
    symlinkSync(workspace, workspaceLink, "dir");

    const store = new MegamanIndexStore(workspaceLink);
    const stats = store.indexFiles([{ filePath: "guide.md", content: "# Guide\nSafe local indexing." }]);
    expect(stats.updated).toBe(1);

    const manifest = JSON.parse(
      await readFile(path.join(workspace, ".megaman", "state", "index-manifest.json"), "utf8"),
    ) as Record<string, { sha256: string; chunkIds: string[] }>;
    expect(manifest["guide.md"]).toBeDefined();

    const reloaded = new MegamanIndexStore(workspaceLink);
    expect(reloaded.getGraph().nodes.length).toBe(1);
    expect(reloaded.search("Safe local indexing", 3).length).toBeGreaterThan(0);
  });
});

describe("VectorStore symlink containment", () => {
  it("rejects symlinked .megaman, .megaman/vectors, and index.json on load() and save()", async () => {
    const parent = await makeTempDir("megaman-vector-store-symlink-");
    const outsideVectors = path.join(parent, "outside-vectors");
    await mkdir(outsideVectors, { recursive: true });
    const canary = path.join(outsideVectors, "canary.json");
    await writeFile(canary, "{}", "utf8");

    // 1. Symlinked .megaman directory
    const ws1 = path.join(parent, "ws1");
    await mkdir(ws1, { recursive: true });
    symlinkSync(outsideVectors, path.join(ws1, ".megaman"), "dir");
    const store1 = new VectorStore(ws1);
    store1.upsertFile("a.md", "# A\nContent");
    await expect(store1.load()).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    await expect(store1.save()).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    expect(existsSync(path.join(outsideVectors, "vectors"))).toBe(false);

    // 2. Symlinked .megaman/vectors directory
    const ws2 = path.join(parent, "ws2");
    await mkdir(path.join(ws2, ".megaman"), { recursive: true });
    symlinkSync(outsideVectors, path.join(ws2, ".megaman", "vectors"), "dir");
    const store2 = new VectorStore(ws2);
    store2.upsertFile("a.md", "# A\nContent");
    await expect(store2.load()).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    try {
      await store2.save();
      expect.unreachable("Expected SecurityError for symlinked .megaman/vectors");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(existsSync(path.join(outsideVectors, "index.json"))).toBe(false);

    // 3. Symlinked .megaman/vectors/index.json (pointing to canary)
    const ws3 = path.join(parent, "ws3");
    await mkdir(path.join(ws3, ".megaman", "vectors"), { recursive: true });
    symlinkSync(canary, path.join(ws3, ".megaman", "vectors", "index.json"), "file");
    const store3 = new VectorStore(ws3);
    store3.upsertFile("a.md", "# A\nContent");
    await expect(store3.load()).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    await expect(store3.save()).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    expect(readFileSync(canary, "utf8")).toBe("{}");

    // 4. Dangling .megaman/vectors/index.json
    const ws4 = path.join(parent, "ws4");
    await mkdir(path.join(ws4, ".megaman", "vectors"), { recursive: true });
    symlinkSync(path.join(outsideVectors, "does-not-exist.json"), path.join(ws4, ".megaman", "vectors", "index.json"), "file");
    const store4 = new VectorStore(ws4);
    store4.upsertFile("a.md", "# A\nContent");
    await expect(store4.load()).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    await expect(store4.save()).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    expect(existsSync(path.join(outsideVectors, "does-not-exist.json"))).toBe(false);
  });

  it("persists and loads normally under a symlinked workspace parent directory", async () => {
    const parent = await makeTempDir("megaman-vector-store-parent-link-");
    const workspace = path.join(parent, "workspace");
    await mkdir(workspace, { recursive: true });
    const workspaceLink = path.join(parent, "workspace-link");
    symlinkSync(workspace, workspaceLink, "dir");

    const store = new VectorStore(workspaceLink);
    store.upsertFile("note.md", "# Note\nCanonical workspace containment.");
    await store.save();

    const reloaded = new VectorStore(workspaceLink);
    expect(await reloaded.load()).toBe(true);
    expect(reloaded.getIndexedFiles()).toEqual(["note.md"]);
  });
});

describe("WebUI, CLI, and MCP callers surface SecurityError safely", () => {
  it("WebUI fails closed at startup and on POST /api/reindex without overwriting canary or leaking host paths", async () => {
    const parent = await makeTempDir("megaman-webui-rag-symlink-");
    const outside = path.join(parent, "outside");
    await mkdir(outside, { recursive: true });
    const canary = path.join(outside, "canary.json");
    await writeFile(canary, "{}", "utf8");

    // Startup rejection when symlink already exists
    const wsStartup = path.join(parent, "ws-startup");
    mkdirSync(path.join(wsStartup, ".megaman", "state"), { recursive: true });
    symlinkSync(canary, path.join(wsStartup, ".megaman", "state", "index-manifest.json"), "file");
    try {
      await startSecureWebUiServer(wsStartup, 0);
      expect.unreachable("Expected WebUI startup to reject symlinked index-manifest.json");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(readFileSync(canary, "utf8")).toBe("{}");

    // Runtime rejection on POST /api/reindex after symlink swap
    const wsRuntime = path.join(parent, "ws-runtime");
    await mkdir(wsRuntime, { recursive: true });
    await writeFile(path.join(wsRuntime, "doc.md"), "# Doc\nHello", "utf8");
    const srv = await startSecureWebUiServer(wsRuntime, 0);
    try {
      const manifestPath = path.join(wsRuntime, ".megaman", "state", "index-manifest.json");
      if (existsSync(manifestPath)) unlinkSync(manifestPath);
      symlinkSync(canary, manifestPath, "file");

      const res = await fetch(`http://127.0.0.1:${srv.port}/api/reindex`, {
        method: "POST",
        headers: {
          Origin: `http://127.0.0.1:${srv.port}`,
        },
      });
      expect(res.status).toBe(403);
      const body = (await res.json()) as { error: string; code: string };
      expect(body.code).toBe("E_PATH_FORBIDDEN");
      expect(body.error).not.toContain(parent);
      expect(readFileSync(canary, "utf8")).toBe("{}");
    } finally {
      await srv.close();
    }
  });

  it("CLI `megaman index` fails closed without creating external index or leaking host paths", async () => {
    const parent = await makeTempDir("megaman-cli-rag-symlink-");
    const outsideVectors = path.join(parent, "outside-vectors");
    const wsCli = path.join(parent, "ws-cli");
    await mkdir(outsideVectors, { recursive: true });
    await mkdir(path.join(wsCli, ".megaman"), { recursive: true });
    writeFileSync(path.join(wsCli, "note.md"), "# CLI Note\nBody", "utf8");
    symlinkSync(outsideVectors, path.join(wsCli, ".megaman", "vectors"), "dir");

    const logs: string[] = [];
    const code = await runCli(["index"], { cwd: wsCli, stdout: (msg) => logs.push(msg) });
    expect(code).toBe(1);
    const output = logs.join("\n");
    expect(output).toContain("E_PATH_FORBIDDEN");
    expect(output).not.toContain(parent);
    expect(existsSync(path.join(outsideVectors, "index.json"))).toBe(false);
  });

  it("MCP search_knowledge returns structured E_PATH_FORBIDDEN without leaking host paths", async () => {
    const parent = await makeTempDir("megaman-mcp-rag-symlink-");
    const outsideVectors = path.join(parent, "outside-vectors");
    const wsMcp = path.join(parent, "ws-mcp");
    await mkdir(outsideVectors, { recursive: true });
    await mkdir(path.join(wsMcp, ".megaman"), { recursive: true });
    await writeFile(path.join(wsMcp, "note.md"), "# MCP Note\nBody", "utf8");
    symlinkSync(outsideVectors, path.join(wsMcp, ".megaman", "vectors"), "dir");

    const server = new McpServer({ name: "test-megaman", version: "0.2.6" });
    registerRagTools(server, wsMcp);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "1.0.0" });
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const response = await client.callTool({
        name: "search_knowledge",
        arguments: { query: "MCP Note" },
      });
      expect(response.isError).toBe(true);
      const text = (response.content[0] as { type: "text"; text: string }).text;
      expect(text).not.toContain(parent);
      expect(JSON.parse(text).error.code).toBe("E_PATH_FORBIDDEN");
      expect(existsSync(path.join(outsideVectors, "index.json"))).toBe(false);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });
});
