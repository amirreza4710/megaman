import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { expect, it } from "vitest";

const packageRoot = path.resolve(import.meta.dirname, "../..");
const requestTimeout = 8_000;
const noHandoff = "No handoff checkpoints found in .megaman/sessions/.";
const toolNames = [
  "audit_rule_conflicts", "check_rule_drift", "codegraph_blast_radius",
  "codegraph_lookup", "create_handoff", "get_project_status", "get_related_notes",
  "read_megaman_doc", "resume_latest_handoff", "search_knowledge", "sync_megaman_branch",
];

function bounded<T>(promise: Promise<T>, timeout: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(message)), timeout); }),
  ]).finally(() => clearTimeout(timer));
}

// Metadata-only containment checks before any fixture child starts. Reject
// every .git marker (including symlinks/reparse points), not just directories.
function isInside(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep));
}

async function assertOutsidePackageAndGit(dir: string): Promise<void> {
  const canonical = await realpath(dir);
  if (canonical !== dir || isInside(await realpath(packageRoot), canonical)) {
    throw new Error("Unsafe fixture location");
  }
  for (let current = canonical; ; current = path.dirname(current)) {
    try {
      await lstat(path.join(current, ".git"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw new Error("Cannot verify fixture ancestor metadata");
      }
      if (path.dirname(current) === current) return;
      continue;
    }
    throw new Error("Fixture is inside a Git repository");
  }
}

async function withFixture<T>(run: (fixture: string) => Promise<T>): Promise<T> {
  const parent = await realpath(tmpdir());
  await assertOutsidePackageAndGit(parent);
  const fixture = await mkdtemp(path.join(parent, "megaman-handoff-restart-"));
  const initial = await lstat(fixture, { bigint: true });
  let primaryFailure = false;
  try {
    if (!initial.isDirectory() || initial.isSymbolicLink() || initial.ino === 0n) {
      throw new Error("Unsafe owned fixture");
    }
    await assertOutsidePackageAndGit(fixture);
    return await run(fixture);
  } catch (error) {
    primaryFailure = true;
    throw error;
  } finally {
    try {
      // Refuse cleanup if the owned directory was replaced. Do not follow a
      // new link or remove an unrelated directory. This is not an atomic
      // guard against an independent concurrent filesystem writer.
      const current = await lstat(fixture, { bigint: true });
      if (!current.isDirectory() || current.isSymbolicLink() ||
          current.dev !== initial.dev || current.ino !== initial.ino ||
          current.ino === 0n || await realpath(fixture) !== fixture) {
        throw new Error("Owned fixture identity changed; cleanup refused");
      }
      await rm(fixture, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    } catch (cleanupFailure) {
      if (!primaryFailure) throw cleanupFailure;
      console.error("Owned fixture cleanup failed; preserving earlier failure");
    }
  }
}

type RpcMessage = { jsonrpc: string; id: number; result?: any; error?: unknown };

// Use real MCP newline-delimited stdio with an owned subprocess. Its close
// event, not a client reconnect or a reused transport, gates the next session.
async function session<T>(
  fixture: string,
  workspace: string,
  privateHome: string,
  run: (call: (method: string, params: object) => Promise<any>) => Promise<T>,
  fake?: { args: string[]; closeTimeout?: number },
): Promise<T> {
  for (const dir of [workspace, privateHome]) {
    if (dir === fixture || !isInside(fixture, dir)) throw new Error("Unsafe fixture child");
    await assertOutsidePackageAndGit(dir);
  }
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (["PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC"].includes(key.toUpperCase())) {
      env[key] = value;
    }
  }
  Object.assign(env, {
    HOME: privateHome, USERPROFILE: privateHome, XDG_CONFIG_HOME: privateHome,
    TMPDIR: privateHome, TEMP: privateHome, TMP: privateHome,
  });
  const child = spawn(process.execPath, fake?.args ?? [path.join(packageRoot, "dist/index.js")], {
    cwd: workspace, env, stdio: ["pipe", "pipe", "pipe"], windowsHide: true,
  });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  let nextId = 0;
  let pending: { id: number; settle: (value: any) => void; fail: (reason: Error) => void } | undefined;
  let failure: Error | undefined;
  let outputBytes = 0;
  const fail = (error: Error) => {
    failure ??= error;
    pending?.fail(failure);
  };
  const onBytes = (chunk: Buffer) => {
    outputBytes += chunk.length;
    if (outputBytes > 256 * 1024) {
      fail(new Error("Stdio fixture output budget exceeded"));
      child.kill("SIGKILL");
    }
  };
  child.stdout.on("data", onBytes);
  child.stderr.on("data", onBytes); // Drain logs; never include raw logs in errors.
  child.on("error", () => fail(new Error("Stdio fixture process failed")));
  child.stdin.on("error", () => fail(new Error("Stdio fixture stdin failed")));
  child.stdout.on("error", () => fail(new Error("Stdio fixture stdout failed")));
  child.stderr.on("error", () => fail(new Error("Stdio fixture stderr failed")));
  const closed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
    child.once("close", (code, signal) => {
      if (pending) fail(new Error("Stdio fixture closed during request"));
      resolve({ code, signal });
    });
  });
  lines.on("line", (line) => {
    try {
      const message = JSON.parse(line) as RpcMessage;
      if (message.jsonrpc !== "2.0" || !pending || message.id !== pending.id ||
          message.error !== undefined || !Object.hasOwn(message, "result")) {
        throw new Error("Unexpected stdio fixture response");
      }
      pending.settle(message.result);
    } catch {
      fail(new Error("Malformed or unexpected stdio fixture response"));
    }
  });
  const call = async (method: string, params: object): Promise<any> => {
    if (failure) throw failure;
    if (pending) throw new Error("Concurrent stdio fixture request");
    const id = ++nextId;
    try {
      return await bounded(new Promise((settle, reject) => {
        pending = { id, settle, fail: reject };
        child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
      }), requestTimeout, `Stdio fixture request timed out: ${method}`);
    } finally {
      pending = undefined;
    }
  };
  let primaryFailure = false;
  try {
    const initialized = await call("initialize", {
      protocolVersion: "2024-11-05", capabilities: {},
      clientInfo: { name: "handoff-restart-fixture", version: "1" },
    });
    expect(initialized.protocolVersion).toBe("2024-11-05");
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
    return await run(call);
  } catch (error) {
    primaryFailure = true;
    throw error;
  } finally {
    // A successful scenario requires natural, normal closure and no late
    // protocol/process/output failure. Forced termination is cleanup only.
    child.stdin.end();
    try {
      const outcome = await bounded(closed, fake?.closeTimeout ?? 2_000, "Stdio fixture did not close after EOF");
      if (!primaryFailure) {
        if (failure) throw failure;
        if (outcome.code !== 0 || outcome.signal !== null) {
          throw new Error("Stdio fixture did not exit normally");
        }
      }
    } catch (closeFailure) {
      try {
        child.kill("SIGKILL");
        await bounded(closed, 3_000, "Stdio fixture could not be terminated");
      } catch {
        // Preserve an earlier request/assertion/closure failure. Never claim
        // cleanup success if termination itself could not be established.
        console.error("Stdio fixture cleanup could not establish process closure");
      }
      if (!primaryFailure) throw closeFailure;
    } finally {
      lines.close();
    }
  }
}

function textResult(result: any): string {
  expect(result.isError).not.toBe(true);
  expect(result.content).toHaveLength(1);
  expect(result.content[0].type).toBe("text");
  expect(typeof result.content[0].text).toBe("string");
  return result.content[0].text;
}

it("persists a handoff across actual stdio process restart and isolates another workspace", async () => {
  await withFixture(async fixture => {
    const a = path.join(fixture, "workspace-a");
    const b = path.join(fixture, "workspace-b");
    const home = path.join(fixture, "private-home");
    await Promise.all([mkdir(a), mkdir(b), mkdir(home)]);
    // Workspace decoys must not replace the authoritative bundled SOUL.
    const marker = "workspace-soul-decoy-" + randomUUID();
    await Promise.all([a, b].map(root => writeFile(path.join(root, "SOUL.md"), marker)));
    const packaged = await readFile(path.join(packageRoot, "SOUL.md"), "utf8");
    const bundledEnglish = packaged.match(/<!--\s*SOUL:en:start\s*-->([\s\S]*?)<!--\s*SOUL:en:end\s*-->/)?.[1] ?? "";
    const layer1 = bundledEnglish.match(/### Layer 1[\s\S]*?(?=### Layer 2)/)?.[0].trim();
    expect(layer1).toBeTruthy();

    const manifest = JSON.parse(await readFile(path.join(packageRoot, "mcp-manifest.json"), "utf8"));
    expect(manifest.tools.filter((t: { requires_approval: boolean }) => t.requires_approval === true)
      .map((t: { name: string }) => t.name)).toEqual(["sync_megaman_branch"]);
    const checkContract = async (call: (method: string, params: object) => Promise<any>) => {
      const list = await call("tools/list", {});
      expect(list.nextCursor).toBeUndefined();
      expect(list.tools.map((t: { name: string }) => t.name).sort()).toEqual(toolNames);
      expect(list.tools.find((t: { name: string }) => t.name === "sync_megaman_branch").description)
        .toContain("The host MUST obtain explicit user approval for this invocation");
      const soul = textResult(await call("tools/call", { name: "read_megaman_doc", arguments: { docName: "SOUL.md" } }));
      expect(soul).toContain(layer1);
      expect(soul).not.toContain(marker);
    };
    const resume = async (call: (method: string, params: object) => Promise<any>) =>
      textResult(await call("tools/call", { name: "resume_latest_handoff", arguments: {} }));

    const nonce = randomUUID();
    const summary = `Synthetic restart checkpoint ${nonce}`;
    const failingTests = [`Synthetic failing case ${nonce}`, "Synthetic second case"];
    const openTodos = [`Synthetic pending task ${nonce}`, "Synthetic second task"];
    const saved = await session(fixture, a, home, async call => {
      await checkContract(call);
      expect(await resume(call)).toBe(noHandoff);
      const result = JSON.parse(textResult(await call("tools/call", {
        name: "create_handoff", arguments: { summary, failingTests, openTodos },
      })));
      expect(typeof result.id).toBe("string");
      expect(result.id).toMatch(/^handoff-[0-9T-Z-]+$/);
      expect(result.isGitRepo).toBe(false);
      expect(result.filePath).toBe(path.join(a, ".megaman", "sessions", result.id + ".md"));
      return result as { id: string; filePath: string };
    });

    const sessionDir = path.join(a, ".megaman", "sessions");
    expect(await readdir(sessionDir)).toEqual([saved.id + ".md"]);
    const before = await readFile(saved.filePath);
    expect(before.length).toBeGreaterThan(0);
    // session() has awaited subprocess closure; the next handshake is fresh.
    await session(fixture, a, home, async call => {
      await checkContract(call);
      const brief = await resume(call);
      expect(brief.split("\n")).toContain(`Handoff: ${saved.id}`);
      expect(brief.split("\n")).toContain(`Summary: ${summary}`);
      expect(brief).toContain(["Failing tests:", ...failingTests.map(item => "- " + item)].join("\n"));
      expect(brief).toContain(["Open todos:", ...openTodos.map(item => "- " + item)].join("\n"));
      expect(brief).not.toContain("... (truncated)");
    });

    // Same executable and private home, different canonical workspace.
    await session(fixture, b, home, async call => {
      await checkContract(call);
      expect(await resume(call)).toBe(noHandoff);
    });
    expect(await readdir(b)).toEqual(["SOUL.md"]);
    expect(await readdir(sessionDir)).toEqual([saved.id + ".md"]);
    expect(await readFile(saved.filePath)).toEqual(before);
  });
}, 90_000);

// Regression fixtures exercise the same lifecycle helper without invoking the
// built server. A valid final RPC result is deliberately followed by a late
// failure, nonzero exit or a hung process that can only be force-terminated.
const fakeServer = String.raw`
const rl = require("node:readline").createInterface({ input: process.stdin });
rl.on("line", line => {
  const request = JSON.parse(line);
  if (request.id === undefined) return;
  const result = request.method === "initialize" ? { protocolVersion: "2024-11-05" } : "final";
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: request.id, result }) + "\n");
});
rl.on("close", () => {
  if (process.argv[1] === "late") process.stdout.write("invalid late output\n");
  if (process.argv[1] === "nonzero") process.exitCode = 7;
  if (process.argv[1] === "hang") setInterval(() => {}, 1000);
});
`;

it("accepts a correct final response with a normal EOF close", async () => {
  await withFixture(async fixture => {
    const workspace = path.join(fixture, "workspace");
    const home = path.join(fixture, "home");
    await Promise.all([mkdir(workspace), mkdir(home)]);
    await expect(session(fixture, workspace, home, call => call("fixture/final", {}),
      { args: ["-e", fakeServer, "normal"] })).resolves.toBe("final");
  });
}, 15_000);

it.each([
  ["late", "Malformed or unexpected stdio fixture response"],
  ["nonzero", "Stdio fixture did not exit normally"],
  ["hang", "Stdio fixture did not close after EOF"],
])("rejects %s after a correct final response", async (mode, message) => {
  await withFixture(async fixture => {
    const workspace = path.join(fixture, "workspace");
    const home = path.join(fixture, "home");
    await Promise.all([mkdir(workspace), mkdir(home)]);
    await expect(session(fixture, workspace, home, async call => {
      expect(await call("fixture/final", {})).toBe("final");
    }, { args: ["-e", fakeServer, mode], closeTimeout: mode === "hang" ? 400 : 2_000 }))
      .rejects.toThrow(message);
  });
}, 15_000);

it("preserves an earlier assertion failure through forced shutdown", async () => {
  await withFixture(async fixture => {
    const workspace = path.join(fixture, "workspace");
    const home = path.join(fixture, "home");
    await Promise.all([mkdir(workspace), mkdir(home)]);
    const primary = new Error("Synthetic primary failure");
    await expect(session(fixture, workspace, home, async call => {
      expect(await call("fixture/final", {})).toBe("final");
      throw primary;
    }, { args: ["-e", fakeServer, "hang"], closeTimeout: 400 })).rejects.toBe(primary);
  });
}, 15_000);

it("rejects an ancestor .git marker before any fixture subprocess", async () => {
  await withFixture(async fixture => {
    const parent = path.join(fixture, "synthetic-parent");
    const workspace = path.join(parent, "workspace");
    await mkdir(workspace, { recursive: true });
    await writeFile(path.join(parent, ".git"), "synthetic marker; never read");
    await expect(assertOutsidePackageAndGit(workspace)).rejects.toThrow("Fixture is inside a Git repository");
  });
});
