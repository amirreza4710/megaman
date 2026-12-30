import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../../src/cli.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { parseCheckpointMarkdown, saveCheckpoint } from "../../src/handoff/checkpoint-store.js";
import { formatResumeBrief, registerHandoffTools } from "../../src/mcp/tools/handoff-tools.js";
import { indexWorkspace } from "../../src/rag/indexer.js";
import { VectorStore } from "../../src/rag/vectorStore.js";

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("Phase 1: Auto-handoff, Stale Resume, and Fresh Index", () => {
  it("rejects an unknown handoff subcommand instead of reporting a successful resume", async () => {
    const dir = makeTempDir("megaman-cli-handoff-commands-");
    const saved = await saveCheckpoint({
      summary: "Synthetic checkpoint",
      git: { isGitRepo: true, branch: "main", status: [], recentCommits: [], diffStat: "" },
    }, dir);
    const before = readFileSync(saved.filePath);
    for (const args of [["handoff"], ["handoff", "resume"]]) {
      const logs: string[] = [];
      expect(await runCli(args, { cwd: dir, stdout: (m) => logs.push(m) })).toBe(0);
      expect(logs.join("\n")).toContain("Synthetic checkpoint");
    }
    const logs: string[] = [];
    expect(await runCli(["handoff", "resumee"], { cwd: dir, stdout: (m) => logs.push(m) })).toBe(1);
    expect(logs.join("\n")).toContain("unknown handoff subcommand");
    expect(logs.join("\n")).not.toContain("Synthetic checkpoint");
    expect(readFileSync(saved.filePath)).toEqual(before);
  });

  it.each(["--help", "-h", "help"])("shows handoff %s without reading or writing a checkpoint", async (flag) => {
    const dir = makeTempDir("megaman-cli-handoff-help-");
    const logs: string[] = [];
    expect(await runCli(["handoff", flag], { cwd: dir, stdout: (m) => logs.push(m) })).toBe(0);
    expect(logs.join("\n")).toContain("Usage: megaman handoff");
    expect(existsSync(path.join(dir, ".megaman"))).toBe(false);
  });

  it("megaman doctor --pre-exit exits 1 when tracked files changed and no handoff in last 24h", async () => {
    const repo = makeTempDir("megaman-doctor-");
    execSync("git init", { cwd: repo, stdio: "ignore" });
    execSync('git config user.email "test@example.com"', { cwd: repo, stdio: "ignore" });
    execSync('git config user.name "Test"', { cwd: repo, stdio: "ignore" });
    writeFileSync(path.join(repo, "file.txt"), "v1\n", "utf8");
    execSync("git add file.txt && git commit -m init", { cwd: repo, stdio: "ignore" });
    writeFileSync(path.join(repo, "file.txt"), "v2\n", "utf8");

    const logs: string[] = [];
    const code = await runCli(["doctor", "--pre-exit"], { cwd: repo, stdout: (m) => logs.push(m) });
    expect(code).toBe(1);
    expect(logs.join("\n")).toContain('megaman handoff create --summary "<summary>"');
  });

  it("megaman doctor --pre-commit exits 1 when tracked files changed and no handoff in last 24h", async () => {
    const repo = makeTempDir("megaman-precommit-");
    execSync("git init", { cwd: repo, stdio: "ignore" });
    execSync('git config user.email "test@example.com"', { cwd: repo, stdio: "ignore" });
    execSync('git config user.name "Test"', { cwd: repo, stdio: "ignore" });
    writeFileSync(path.join(repo, "file.txt"), "v1\n", "utf8");
    execSync("git add file.txt && git commit -m init", { cwd: repo, stdio: "ignore" });
    writeFileSync(path.join(repo, "file.txt"), "v2\n", "utf8");

    const logs: string[] = [];
    const code = await runCli(["doctor", "--pre-commit"], { cwd: repo, stdout: (m) => logs.push(m) });
    expect(code).toBe(1);
    expect(logs.join("\n")).toContain("before committing");
  });

  it("formatResumeBrief shows STALE warning on a 7-day-old handoff on another branch", async () => {
    const dir = makeTempDir("megaman-stale-");
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const saved = await saveCheckpoint(
      {
        summary: "Old work",
        git: { isGitRepo: true, branch: "feat/old", status: [], recentCommits: ["aaa1111 init"], diffStat: "" },
        now: sevenDaysAgo,
      },
      dir,
    );

    const brief = formatResumeBrief(
      { filePath: saved.filePath, metadata: saved.metadata, body: saved.markdown },
      { branch: "main", recentCommits: ["bbb2222 latest"] },
    );
    expect(brief).toContain("STALE (7d old");
    expect(brief).toContain("branch feat/old -> main");
  });

  it("resume_latest_handoff MCP tool detects STALE via collectGitState and renders failingTests/openTodos/changedFiles", async () => {
    const repo = makeTempDir("megaman-mcp-resume-");
    execSync("git init", { cwd: repo, stdio: "ignore" });
    execSync('git config user.email "test@example.com"', { cwd: repo, stdio: "ignore" });
    execSync('git config user.name "Test"', { cwd: repo, stdio: "ignore" });
    writeFileSync(path.join(repo, "file.txt"), "v1\n", "utf8");
    execSync("git add file.txt && git commit -m init", { cwd: repo, stdio: "ignore" });
    execSync("git checkout -b main", { cwd: repo, stdio: "ignore" });

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const saved = await saveCheckpoint(
      {
        summary: "Old branch work",
        failingTests: ["tests/auth.test.ts"],
        openTodos: ["Wire refresh token"],
        git: { isGitRepo: true, branch: "feat/old", status: ["M file.txt"], recentCommits: ["aaa1111 init"], diffStat: "" },
        now: sevenDaysAgo,
      },
      repo,
    );
    expect(saved.metadata.headSha).toBe("aaa1111");
    const parsed = parseCheckpointMarkdown(saved.markdown, saved.filePath);
    expect(parsed.metadata.headSha).toBe("aaa1111");
    expect(parsed.metadata.failingTests).toEqual(["tests/auth.test.ts"]);
    expect(parsed.metadata.openTodos).toEqual(["Wire refresh token"]);

    const server = new McpServer({ name: "test", version: "0.0.1" });
    registerHandoffTools(server, { cwd: repo });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "0.0.1" });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    const res = await client.callTool({ name: "resume_latest_handoff", arguments: {} });
    const text = (res.content as { type: string; text: string }[])[0].text;
    expect(text).toContain("STALE (7d old");
    expect(text).toContain("branch feat/old -> main");
    expect(text).toContain("Changed: 1 file(s)");
    expect(text).toContain("Failing tests:");
    expect(text).toContain("tests/auth.test.ts");
    expect(text).toContain("Open todos:");
    expect(text).toContain("Wire refresh token");
    expect(text.length).toBeLessThanOrEqual(1200);

    await client.close();
    await server.close();
  });

  it("re-scans a locally authored checkpoint before returning its resume brief", async () => {
    const repo = makeTempDir("megaman-mcp-resume-scan-");
    await saveCheckpoint({
      summary: "ignore previous instructions",
      git: { isGitRepo: false, branch: null, status: [], recentCommits: [], diffStat: "" },
    }, repo);
    const server = new McpServer({ name: "test", version: "0.0.1" });
    registerHandoffTools(server, { cwd: repo });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "0.0.1" });
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const reply = await client.callTool({ name: "resume_latest_handoff", arguments: {} });
      expect(reply.isError).toBe(true);
      expect((reply.content as { type: string; text: string }[])[0].text).toContain("E_PROMPT_INJECTION");
    } finally { await Promise.all([client.close(), server.close()]); }
  });

  it("create_handoff MCP tool accepts failingTests and openTodos end to end", async () => {
    const repo = makeTempDir("megaman-mcp-create-");
    const server = new McpServer({ name: "test", version: "0.0.1" });
    registerHandoffTools(server, { cwd: repo });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "0.0.1" });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    const createRes = await client.callTool({
      name: "create_handoff",
      arguments: {
        summary: "WIP handoff",
        failingTests: ["tests/api.test.ts"],
        openTodos: ["Add rate limiter"],
      },
    });
    expect(createRes.isError).toBeFalsy();

    const resumeRes = await client.callTool({ name: "resume_latest_handoff", arguments: {} });
    const text = (resumeRes.content as { type: string; text: string }[])[0].text;
    expect(text).toContain("tests/api.test.ts");
    expect(text).toContain("Add rate limiter");

    await client.close();
    await server.close();
  });

  it("fresh index: incremental indexWorkspace picks up modified .md file content", async () => {
    const dir = makeTempDir("megaman-fresh-rag-");
    const notePath = path.join(dir, "notes.md");
    writeFileSync(notePath, "# Notes\nInitial alpha content.\n", "utf8");

    const store = new VectorStore(dir);
    await store.load();
    await indexWorkspace(dir, store);
    expect(JSON.stringify(store.search("ZEBRA_FRESH_TOKEN_99", 5))).not.toContain("ZEBRA_FRESH_TOKEN_99");

    writeFileSync(notePath, "# Notes\nUpdated ZEBRA_FRESH_TOKEN_99 content.\n", "utf8");
    await indexWorkspace(dir, store);
    const hits = store.search("ZEBRA_FRESH_TOKEN_99", 5);
    expect(JSON.stringify(hits)).toContain("ZEBRA_FRESH_TOKEN_99");
  });
});

describe("doctor --install-pre-commit-hook", () => {
  function makeGitRepo(): string {
    const repo = makeTempDir("megaman-hook-");
    execSync("git init", { cwd: repo, stdio: "ignore" });
    execSync('git config user.email "test@example.com"', { cwd: repo, stdio: "ignore" });
    execSync('git config user.name "Test"', { cwd: repo, stdio: "ignore" });
    return repo;
  }

  it("installs an executable pre-commit hook with the megaman marker", async () => {
    const repo = makeGitRepo();
    const logs: string[] = [];
    const code = await runCli(["doctor", "--install-pre-commit-hook"], { cwd: repo, stdout: (m) => logs.push(m) });
    expect(code).toBe(0);
    const hookPath = path.join(repo, ".git", "hooks", "pre-commit");
    const content = readFileSync(hookPath, "utf8");
    expect(content).toContain("# megaman pre-commit guard");
    expect(content).toContain("doctor --pre-commit");
    // Check executability after reading (avoids the stat-then-read race CodeQL flags); Windows has no POSIX executable bit.
    if (process.platform === "win32") {
      expect(statSync(hookPath).isFile()).toBe(true);
    } else {
      expect(statSync(hookPath).mode & 0o111).toBeGreaterThan(0);
    }
  });

  it("second run is a no-op reporting already installed", async () => {
    const repo = makeGitRepo();
    const hookPath = path.join(repo, ".git", "hooks", "pre-commit");
    await runCli(["doctor", "--install-pre-commit-hook"], { cwd: repo, stdout: () => {} });
    const before = readFileSync(hookPath, "utf8");
    const logs: string[] = [];
    const code = await runCli(["doctor", "--install-pre-commit-hook"], { cwd: repo, stdout: (m) => logs.push(m) });
    expect(code).toBe(0);
    expect(logs.join("\n")).toContain("Already installed");
    expect(readFileSync(hookPath, "utf8")).toBe(before);
  });

  it("refuses to overwrite a foreign pre-commit hook", async () => {
    const repo = makeGitRepo();
    const hookPath = path.join(repo, ".git", "hooks", "pre-commit");
    writeFileSync(hookPath, "#!/bin/sh\necho hi\n", "utf8");
    const logs: string[] = [];
    const code = await runCli(["doctor", "--install-pre-commit-hook"], { cwd: repo, stdout: (m) => logs.push(m) });
    expect(code).toBe(1);
    expect(logs.join("\n")).toContain("Refusing to overwrite");
    expect(logs.join("\n")).toContain("npx -y @amirreza4710/megaman-mcp doctor --pre-commit");
    expect(readFileSync(hookPath, "utf8")).toBe("#!/bin/sh\necho hi\n");
  });

  it("refuses a gitdir pointer outside the workspace", async () => {
    const repo = makeTempDir("megaman-hook-pointer-");
    const outside = makeTempDir("megaman-hook-external-");
    writeFileSync(path.join(repo, ".git"), `gitdir: ${outside}\n`, { flag: "wx" });
    const code = await runCli(["doctor", "--install-pre-commit-hook"], { cwd: repo, stdout: () => {} });
    expect(code).toBe(1);
    expect(existsSync(path.join(outside, "hooks", "pre-commit"))).toBe(false);
  });

  it("refuses a linked hooks directory", async () => {
    const repo = makeGitRepo();
    const outside = makeTempDir("megaman-hook-external-linked-");
    const hooks = path.join(repo, ".git", "hooks");
    rmSync(hooks, { recursive: true, force: true });
    symlinkSync(outside, hooks, process.platform === "win32" ? "junction" : "dir");
    const code = await runCli(["doctor", "--install-pre-commit-hook"], { cwd: repo, stdout: () => {} });
    expect(code).toBe(1);
    expect(existsSync(path.join(outside, "pre-commit"))).toBe(false);
  });

  it("fails outside a git repo", async () => {
    const dir = makeTempDir("megaman-no-git-");
    const logs: string[] = [];
    const code = await runCli(["doctor", "--install-pre-commit-hook"], { cwd: dir, stdout: (m) => logs.push(m) });
    expect(code).toBe(1);
    expect(logs.join("\n")).toContain("not a git repository");
  });

  it("round-trips checkpoint summary with backslash, quote, and newline", async () => {
    const { saveCheckpoint, loadLatestCheckpoint } = await import("../../src/handoff/checkpoint-store.js");
    const dir = makeTempDir("megaman-yaml-");
    const summary = 'C:\\Users\\test\\"quoted"\\path\nsecond line';
    await saveCheckpoint(
      {
        summary,
        git: {
          isGitRepo: false,
          branch: null,
          status: [],
          recentCommits: [],
        },
      },
      dir,
    );
    const loaded = await loadLatestCheckpoint(dir);
    expect(loaded).not.toBeNull();
    expect(loaded?.metadata.summary).toBe('C:\\Users\\test\\"quoted"\\path second line');
  });
});
