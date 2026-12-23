import { constants as fsConstants, existsSync, readFileSync, realpathSync, symlinkSync } from "node:fs";
import { mkdir, mkdtemp, open, opendir, readdir, readFile, realpath, rm, writeFile, link, rename, truncate } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCli } from "../../src/cli.js";
import { loadLatestCheckpoint, saveCheckpoint } from "../../src/handoff/checkpoint-store.js";
import { registerHandoffTools } from "../../src/mcp/tools/handoff-tools.js";
import { SecurityError } from "../../src/security/errors.js";

vi.mock("node:fs/promises", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs/promises")>();
  return { ...original, open: vi.fn(original.open), opendir: vi.fn(original.opendir) };
});

const DIR_LINK_TYPE: "junction" | "dir" = process.platform === "win32" ? "junction" : "dir";
const tempDirs: string[] = [];

const SYNTHETIC_GIT = {
  isGitRepo: false,
  branch: null,
  status: [] as string[],
  recentCommits: [] as string[],
  diffStat: "",
};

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
  vi.mocked(open).mockReset();
  const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
  vi.mocked(open).mockImplementation(actual.open);
  vi.mocked(opendir).mockReset();
  vi.mocked(opendir).mockImplementation(actual.opendir);
  await Promise.all(
    tempDirs
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })),
  );
});

describe("saveCheckpoint path containment (MM-STITCH-PILOT-01)", () => {
  it("succeeds for normal direct, CLI, and MCP handoffs including under a linked workspace root", async () => {
    const parent = await makeTempDir("megaman-cp-normal-");
    const workspace = path.join(parent, "ws");
    const linkedWorkspace = path.join(parent, "ws-link");
    await mkdir(workspace, { recursive: true });
    symlinkSync(workspace, linkedWorkspace, DIR_LINK_TYPE);

    const canonicalWorkspace = realpathSync(workspace);

    // 1. Direct saveCheckpoint under linked workspace root
    const saved = await saveCheckpoint(
      {
        summary: "Direct synthetic handoff",
        nextSteps: ["Verify containment"],
        git: SYNTHETIC_GIT,
        now: new Date("2026-12-22T10:00:00.000Z"),
      },
      linkedWorkspace,
    );
    expect(saved.id).toBe("handoff-2026-12-22T10-00-00-000Z");
    expect(saved.filePath).toBe(
      path.join(canonicalWorkspace, ".megaman", "sessions", `${saved.id}.md`),
    );
    expect(await realpath(saved.filePath)).toBe(
      path.join(await realpath(workspace), ".megaman", "sessions", `${saved.id}.md`),
    );
    expect(existsSync(saved.filePath)).toBe(true);

    // Verify exclusive safe open flags
    const openCalls = vi.mocked(open).mock.calls;
    expect(openCalls.length).toBeGreaterThanOrEqual(1);
    const flags = openCalls[0][1] as number;
    const requiredBaseFlags = fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL;
    expect(flags & requiredBaseFlags).toBe(requiredBaseFlags);
    if (process.platform === "win32") {
      expect(fsConstants.O_NOFOLLOW).toBeUndefined();
    } else {
      expect(flags & fsConstants.O_NOFOLLOW).toBe(fsConstants.O_NOFOLLOW);
    }

    // 2. Normal CLI `megaman handoff create`
    const cliWs = path.join(parent, "ws-cli");
    await mkdir(cliWs, { recursive: true });
    const logs: string[] = [];
    const cliCode = await runCli(["handoff", "create", "--summary", "CLI normal handoff"], {
      cwd: cliWs,
      stdout: (msg) => logs.push(msg),
    });
    expect(cliCode).toBe(0);
    expect(logs.join("\n")).toContain("Saved handoff handoff-");
    const cliLoaded = await loadLatestCheckpoint(cliWs);
    expect(cliLoaded?.metadata.summary).toBe("CLI normal handoff");

    // 3. Normal MCP `create_handoff`
    const mcpWs = path.join(parent, "ws-mcp");
    await mkdir(mcpWs, { recursive: true });
    const server = new McpServer({ name: "test-megaman", version: "0.2.6" });
    registerHandoffTools(server, { cwd: mcpWs });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "1.0.0" });
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const res = await client.callTool({
        name: "create_handoff",
        arguments: { summary: "MCP normal handoff" },
      });
      expect(res.isError).toBeFalsy();
      const payload = JSON.parse(
        (res.content as { type: "text"; text: string }[])[0].text,
      ) as { id: string; filePath: string };
      expect(payload.id).toMatch(/^handoff-/);
      expect(existsSync(payload.filePath)).toBe(true);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  it("rejects linked .megaman and .megaman/sessions directories (symlink/junction) before writing outside", async () => {
    const parent = await makeTempDir("megaman-cp-dir-link-");
    const outside1 = path.join(parent, "outside-1");
    const outside2 = path.join(parent, "outside-2");
    await mkdir(outside1, { recursive: true });
    await mkdir(outside2, { recursive: true });

    // Linked .megaman -> outside1
    const ws1 = path.join(parent, "ws-linked-megaman");
    await mkdir(ws1, { recursive: true });
    symlinkSync(outside1, path.join(ws1, ".megaman"), DIR_LINK_TYPE);

    try {
      await saveCheckpoint(
        { summary: "Escape via .megaman", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:01:00.000Z") },
        ws1,
      );
      expect.unreachable("Expected SecurityError for linked .megaman");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(await readdir(outside1)).toEqual([]);

    // Linked .megaman/sessions -> outside2
    const ws2 = path.join(parent, "ws-linked-sessions");
    await mkdir(path.join(ws2, ".megaman"), { recursive: true });
    symlinkSync(outside2, path.join(ws2, ".megaman", "sessions"), DIR_LINK_TYPE);

    try {
      await saveCheckpoint(
        { summary: "Escape via sessions", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:02:00.000Z") },
        ws2,
      );
      expect.unreachable("Expected SecurityError for linked .megaman/sessions");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(await readdir(outside2)).toEqual([]);

    // CLI handoff create fails closed with E_PATH_FORBIDDEN and no host path leak
    const logs: string[] = [];
    const cliCode = await runCli(["handoff", "create", "--summary", "CLI escape attempt"], {
      cwd: ws2,
      stdout: (msg) => logs.push(msg),
    });
    expect(cliCode).toBe(1);
    const cliOutput = logs.join("\n");
    expect(cliOutput).toContain("E_PATH_FORBIDDEN");
    expect(cliOutput).not.toContain(parent);
    expect(await readdir(outside2)).toEqual([]);

    // MCP create_handoff returns structured E_PATH_FORBIDDEN without host path leak
    const server = new McpServer({ name: "test-megaman", version: "0.2.6" });
    registerHandoffTools(server, { cwd: ws2 });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "1.0.0" });
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const res = await client.callTool({
        name: "create_handoff",
        arguments: { summary: "MCP escape attempt" },
      });
      expect(res.isError).toBe(true);
      const rawText = (res.content as { type: "text"; text: string }[])[0].text;
      expect(rawText).not.toContain(parent);
      expect(JSON.parse(rawText).error.code).toBe("E_PATH_FORBIDDEN");
      expect(await readdir(outside2)).toEqual([]);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  it("rejects dangling directory links and dangling final file links without creating external targets", async () => {
    const parent = await makeTempDir("megaman-cp-dangling-");
    const outside = path.join(parent, "outside");
    await mkdir(outside, { recursive: true });

    // Dangling .megaman directory link
    const missingDir1 = path.join(outside, "nonexistent-megaman");
    const ws1 = path.join(parent, "ws-dangling-megaman");
    await mkdir(ws1, { recursive: true });
    symlinkSync(missingDir1, path.join(ws1, ".megaman"), DIR_LINK_TYPE);

    try {
      await saveCheckpoint(
        { summary: "Dangling .megaman", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:03:00.000Z") },
        ws1,
      );
      expect.unreachable("Expected SecurityError for dangling .megaman link");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(existsSync(missingDir1)).toBe(false);

    // Dangling .megaman/sessions directory link
    const missingDir2 = path.join(outside, "nonexistent-sessions");
    const ws2 = path.join(parent, "ws-dangling-sessions");
    await mkdir(path.join(ws2, ".megaman"), { recursive: true });
    symlinkSync(missingDir2, path.join(ws2, ".megaman", "sessions"), DIR_LINK_TYPE);

    try {
      await saveCheckpoint(
        { summary: "Dangling sessions", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:04:00.000Z") },
        ws2,
      );
      expect.unreachable("Expected SecurityError for dangling .megaman/sessions link");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(existsSync(missingDir2)).toBe(false);

    // Dangling final checkpoint file symlink
    const now = new Date("2026-12-22T10:05:00.000Z");
    const expectedName = "handoff-2026-12-22T10-05-00-000Z.md";
    const missingFile = path.join(outside, "created-via-dangling.md");
    const ws3 = path.join(parent, "ws-dangling-file");
    await mkdir(path.join(ws3, ".megaman", "sessions"), { recursive: true });
    symlinkSync(missingFile, path.join(ws3, ".megaman", "sessions", expectedName), "file");

    try {
      await saveCheckpoint({ summary: "Dangling target file", git: SYNTHETIC_GIT, now }, ws3);
      expect.unreachable("Expected SecurityError for dangling target file link");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(existsSync(missingFile)).toBe(false);
  });

  it("rejects parent file collisions and final target collisions without overwriting existing files or canaries", async () => {
    const parent = await makeTempDir("megaman-cp-collision-");
    const outside = path.join(parent, "outside");
    await mkdir(outside, { recursive: true });
    const canary = path.join(outside, "canary.md");
    await writeFile(canary, "CANARY_UNTOUCHED", "utf8");

    // 1. Regular file at .megaman
    const wsFileMegaman = path.join(parent, "ws-file-megaman");
    await mkdir(wsFileMegaman, { recursive: true });
    const megamanFile = path.join(wsFileMegaman, ".megaman");
    await writeFile(megamanFile, "KEEP_MEGAMAN_FILE", "utf8");

    try {
      await saveCheckpoint(
        { summary: "Collide .megaman", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:06:00.000Z") },
        wsFileMegaman,
      );
      expect.unreachable("Expected SecurityError when .megaman is a file");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(readFileSync(megamanFile, "utf8")).toBe("KEEP_MEGAMAN_FILE");

    // 2. Regular file at .megaman/sessions
    const wsFileSessions = path.join(parent, "ws-file-sessions");
    await mkdir(path.join(wsFileSessions, ".megaman"), { recursive: true });
    const sessionsFile = path.join(wsFileSessions, ".megaman", "sessions");
    await writeFile(sessionsFile, "KEEP_SESSIONS_FILE", "utf8");

    try {
      await saveCheckpoint(
        { summary: "Collide sessions", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:07:00.000Z") },
        wsFileSessions,
      );
      expect.unreachable("Expected SecurityError when .megaman/sessions is a file");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(readFileSync(sessionsFile, "utf8")).toBe("KEEP_SESSIONS_FILE");

    // 3. Existing regular checkpoint file collision (no overwrite)
    const now = new Date("2026-12-22T10:08:00.000Z");
    const wsExisting = path.join(parent, "ws-existing-target");
    await mkdir(wsExisting, { recursive: true });
    const first = await saveCheckpoint({ summary: "First immutable checkpoint", git: SYNTHETIC_GIT, now }, wsExisting);
    const firstBytes = await readFile(first.filePath, "utf8");

    try {
      await saveCheckpoint({ summary: "Second colliding checkpoint", git: SYNTHETIC_GIT, now }, wsExisting);
      expect.unreachable("Expected SecurityError on colliding checkpoint target");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(await readFile(first.filePath, "utf8")).toBe(firstBytes);

    // 4. Final target is a symlink to external canary file
    const wsFileLink = path.join(parent, "ws-target-symlink");
    await mkdir(path.join(wsFileLink, ".megaman", "sessions"), { recursive: true });
    symlinkSync(
      canary,
      path.join(wsFileLink, ".megaman", "sessions", "handoff-2026-12-22T10-08-00-000Z.md"),
      "file",
    );

    try {
      await saveCheckpoint({ summary: "Overwrite canary attempt", git: SYNTHETIC_GIT, now }, wsFileLink);
      expect.unreachable("Expected SecurityError when target is a symlink");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
    expect(readFileSync(canary, "utf8")).toBe("CANARY_UNTOUCHED");

    // 5. Final target is a directory
    const wsTargetDir = path.join(parent, "ws-target-dir");
    await mkdir(
      path.join(wsTargetDir, ".megaman", "sessions", "handoff-2026-12-22T10-08-00-000Z.md"),
      { recursive: true },
    );

    try {
      await saveCheckpoint({ summary: "Target is directory", git: SYNTHETIC_GIT, now }, wsTargetDir);
      expect.unreachable("Expected SecurityError when target is a directory");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }
  });

  it("closes file handle in finally and removes partial file if write or stat fails", async () => {
    const parent = await makeTempDir("megaman-cp-cleanup-");
    const ws = path.join(parent, "ws-write-fail");
    await mkdir(ws, { recursive: true });

    const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
    let closedOnWriteFail = false;

    vi.mocked(open).mockImplementationOnce(async (file, flags, mode) => {
      const realHandle = await actual.open(file, flags, mode);
      return {
        stat: () => realHandle.stat(),
        writeFile: async () => {
          throw new Error("Synthetic disk write failure");
        },
        close: async () => {
          try {
            await realHandle.close();
          } finally {
            closedOnWriteFail = true;
          }
        },
      } as unknown as Awaited<ReturnType<typeof open>>;
    });

    await expect(
      saveCheckpoint(
        { summary: "Fail mid-write", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:09:00.000Z") },
        ws,
      ),
    ).rejects.toThrow("Synthetic disk write failure");

    expect(closedOnWriteFail).toBe(true);
    expect(await readdir(path.join(ws, ".megaman", "sessions"))).toEqual([]);

    // Non-regular handle stat rejection also closes handle and cleans up newly created file
    let closedOnBadStat = false;
    vi.mocked(open).mockImplementationOnce(async (file, flags, mode) => {
      const realHandle = await actual.open(file, flags, mode);
      return {
        stat: async () => ({ isFile: () => false }),
        writeFile: vi.fn(),
        close: async () => {
          try {
            await realHandle.close();
          } finally {
            closedOnBadStat = true;
          }
        },
      } as unknown as Awaited<ReturnType<typeof open>>;
    });

    try {
      await saveCheckpoint(
        { summary: "Bad fd stat", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:10:00.000Z") },
        ws,
      );
      expect.unreachable("Expected SecurityError for non-regular file handle");
    } catch (err) {
      expectPathForbiddenWithoutHostPath(err, parent);
    }

    expect(closedOnBadStat).toBe(true);
    expect(await readdir(path.join(ws, ".megaman", "sessions"))).toEqual([]);
  });
});

describe("loadLatestCheckpoint path containment and size bounds", () => {
  const relative = path.join(".megaman", "sessions");
  const latest = "handoff-2026-12-22T10-00-00-000Z.md";

  it.each([".megaman", "sessions"])("rejects linked %s directory with no external summary", async (component) => {
    const parent = await makeTempDir("megaman-cp-read-dir-");
    const workspace = path.join(parent, "workspace");
    const outside = path.join(parent, "outside");
    await mkdir(path.join(outside, "sessions"), { recursive: true });
    await writeFile(path.join(outside, latest), "SYNTHETIC_EXTERNAL_CANARY");
    await writeFile(path.join(outside, "sessions", latest), "SYNTHETIC_EXTERNAL_CANARY");
    await mkdir(workspace);
    if (component === ".megaman") {
      symlinkSync(outside, path.join(workspace, ".megaman"), DIR_LINK_TYPE);
    } else {
      await mkdir(path.join(workspace, ".megaman"));
      symlinkSync(outside, path.join(workspace, relative), DIR_LINK_TYPE);
    }
    await expect(loadLatestCheckpoint(workspace)).rejects.toMatchObject({code: "E_PATH_FORBIDDEN"});
    expect(vi.mocked(open)).not.toHaveBeenCalled();
    const logs: string[] = [];
    expect(await runCli(["handoff", "resume"], {cwd: workspace, stdout: msg => logs.push(msg)})).toBe(1);
    expect(logs.join("\n")).toContain("E_PATH_FORBIDDEN");
    expect(logs.join("\n")).not.toContain("SYNTHETIC_EXTERNAL_CANARY");
    expect(logs.join("\n")).not.toContain(parent);
  });

  it.each(["symlink", "hardlink", "directory"])("rejects latest %s without falling back to an older checkpoint", async (kind) => {
    const parent = await makeTempDir("megaman-cp-read-file-");
    const workspace = path.join(parent, "workspace");
    const sessions = path.join(workspace, relative);
    await mkdir(sessions, {recursive: true});
    const outside = path.join(parent, "outside.md");
    await writeFile(outside, "SYNTHETIC_EXTERNAL_CANARY");
    await writeFile(path.join(sessions, "handoff-2025.md"), "older");
    const target = path.join(sessions, latest);
    if (kind === "symlink") symlinkSync(outside, target, "file");
    else if (kind === "hardlink") await link(outside, target);
    else await mkdir(target);
    const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
    let readSpy: ReturnType<typeof vi.spyOn> | undefined;
    let closeSpy: ReturnType<typeof vi.spyOn> | undefined;
    vi.mocked(open).mockImplementationOnce(async (file, flags, mode) => {
      const handle = await actual.open(file, flags, mode);
      readSpy = vi.spyOn(handle, "read");
      closeSpy = vi.spyOn(handle, "close");
      return handle;
    });
    await expect(loadLatestCheckpoint(workspace)).rejects.toMatchObject({code: "E_PATH_FORBIDDEN"});
    if (kind === "hardlink") {
      expect(closeSpy).toHaveBeenCalledOnce();
      expect(readSpy).not.toHaveBeenCalled();
    } else {
      expect(vi.mocked(open)).not.toHaveBeenCalled();
    }
  });

  it("rejects oversize checkpoint before reading bytes, and oversize save before creating directories", async () => {
    const workspace = await makeTempDir("megaman-cp-read-size-");
    const target = path.join(workspace, relative, latest);
    await mkdir(path.dirname(target), {recursive: true});
    await writeFile(target, "");
    await truncate(target, 1_048_577);
    const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
    let readSpy: ReturnType<typeof vi.spyOn> | undefined;
    let closeSpy: ReturnType<typeof vi.spyOn> | undefined;
    vi.mocked(open).mockImplementationOnce(async (file, flags, mode) => {
      const handle = await actual.open(file, flags, mode);
      readSpy = vi.spyOn(handle, "read");
      closeSpy = vi.spyOn(handle, "close");
      return handle;
    });
    await expect(loadLatestCheckpoint(workspace)).rejects.toMatchObject({ code: "E_RESOURCE_LIMIT" });
    expect(closeSpy).toHaveBeenCalledOnce();
    expect(readSpy).not.toHaveBeenCalled();
    const fresh = await makeTempDir("megaman-cp-write-size-");
    await expect(saveCheckpoint({ summary: "x".repeat(1_048_577), git: SYNTHETIC_GIT }, fresh))
      .rejects.toMatchObject({code: "E_RESOURCE_LIMIT"});
    expect(existsSync(path.join(fresh, ".megaman"))).toBe(false);
  });

  it("rejects replacement between validation and open and closes descriptor", async () => {
    const workspace = await makeTempDir("megaman-cp-read-race-");
    const target = path.join(workspace, relative, latest);
    await mkdir(path.dirname(target), {recursive: true});
    await writeFile(target, "before");
    const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
    let closeSpy: ReturnType<typeof vi.spyOn> | undefined;
    let readSpy: ReturnType<typeof vi.spyOn> | undefined;
    vi.mocked(open).mockImplementationOnce(async (file, flags, mode) => {
      await rename(target, target + ".old");
      await writeFile(target, "SYNTHETIC_REPLACEMENT");
      const handle = await actual.open(file, flags, mode);
      closeSpy = vi.spyOn(handle, "close");
      readSpy = vi.spyOn(handle, "read");
      return handle;
    });
    await expect(loadLatestCheckpoint(workspace)).rejects.toMatchObject({code: "E_PATH_FORBIDDEN"});
    expect(closeSpy).toHaveBeenCalledOnce();
    expect(readSpy).not.toHaveBeenCalled();
  });

  it("stops directory enumeration after 10001 entries and closes the iterator without opening a file", async () => {
    const workspace = await makeTempDir("megaman-cp-entry-budget-");
    await mkdir(path.join(workspace, relative), {recursive: true});
    let yielded = 0;
    let closed = false;
    const directory = {
      async *[Symbol.asyncIterator]() {
        try {
          for (let i = 0; i < 10_002; i++) {
            yielded++;
            yield {name: `synthetic-${i}.md`, isFile: () => true};
          }
        } finally {
          closed = true;
        }
      },
    };
    vi.mocked(opendir).mockResolvedValueOnce(directory as unknown as Awaited<ReturnType<typeof opendir>>);
    await expect(loadLatestCheckpoint(workspace)).rejects.toMatchObject({code: "E_RESOURCE_LIMIT"});
    expect(yielded).toBe(10_001);
    expect(closed).toBe(true);
    expect(vi.mocked(open)).not.toHaveBeenCalled();
  });

  it("rejects an opened descriptor that disagrees with the name, even if the directory is unchanged", async () => {
    const parent = await makeTempDir("megaman-cp-descriptor-mismatch-");
    const workspace = path.join(parent, "workspace");
    const sessions = path.join(workspace, relative);
    await mkdir(sessions, {recursive: true});
    await writeFile(path.join(sessions, latest), "safe");
    const outside = path.join(parent, "outside.md");
    await writeFile(outside, "SYNTHETIC_EXTERNAL_CANARY");
    const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
    let closeSpy: ReturnType<typeof vi.spyOn> | undefined;
    let readSpy: ReturnType<typeof vi.spyOn> | undefined;
    vi.mocked(open).mockImplementationOnce(async (_file, flags, mode) => {
      const handle = await actual.open(outside, flags, mode);
      closeSpy = vi.spyOn(handle, "close");
      readSpy = vi.spyOn(handle, "read");
      return handle;
    });
    await expect(loadLatestCheckpoint(workspace)).rejects.toMatchObject({code: "E_PATH_FORBIDDEN"});
    expect(closeSpy).toHaveBeenCalledOnce();
    expect(readSpy).not.toHaveBeenCalled();
  });

  it("loads real checkpoint through linked workspace root; MCP rejects linked sessions with no host path leak", async () => {
    const parent = await makeTempDir("megaman-cp-read-mcp-");
    const workspace = path.join(parent, "ws");
    const linked = path.join(parent, "linked");
    await mkdir(workspace);
    symlinkSync(workspace, linked, DIR_LINK_TYPE);
    const saved = await saveCheckpoint({ summary: "safe synthetic", git: SYNTHETIC_GIT, now: new Date("2026-12-22T10:00:00Z") }, linked);
    const result = await loadLatestCheckpoint(linked);
    expect(result?.metadata.summary).toBe("safe synthetic");
    expect(result?.filePath).toBe(saved.filePath);
    const outside = path.join(parent, "outside");
    await mkdir(outside);
    await writeFile(path.join(outside, latest), "SYNTHETIC_EXTERNAL_CANARY");
    await rename(path.join(workspace, relative), path.join(workspace, ".megaman", "old"));
    symlinkSync(outside, path.join(workspace, relative), DIR_LINK_TYPE);
    const server = new McpServer({ name: "test-megaman", version: "0.2.6" });
    registerHandoffTools(server, {cwd: workspace});
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({name: "test-client", version: "1.0.0"});
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const res = await client.callTool({ name: "resume_latest_handoff", arguments: {} });
      expect(res.isError).toBe(true);
      const text = JSON.stringify(res.content);
      expect(text).toContain("E_PATH_FORBIDDEN");
      expect(text).not.toContain(parent);
      expect(text).not.toContain("SYNTHETIC_EXTERNAL_CANARY");
    } finally { await Promise.all([client.close(), server.close()]); }
  });
});
