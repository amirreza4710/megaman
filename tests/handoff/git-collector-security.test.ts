import { execFile } from "node:child_process";
import { access, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import { collectGitState } from "../../src/handoff/git-collector.js";
import { runCli } from "../../src/cli.js";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function runSetupGit(args: string[], cwd: string): Promise<string> {
  const { stdout } = await execFileAsync(
    "git",
    [
      "-c",
      "user.name=Test User",
      "-c",
      "user.email=test@example.com",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    {
      cwd,
      windowsHide: true,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: "0",
        GIT_CONFIG_NOSYSTEM: "1",
      },
    },
  );
  return stdout;
}

async function initTempRepo(rootDir: string): Promise<string> {
  const repoDir = path.join(rootDir, "repo");
  await runSetupGit(["init", "--initial-branch=main", repoDir], rootDir);
  await writeFile(path.join(repoDir, "notes.txt"), "initial line\n", "utf8");
  await runSetupGit(["add", "notes.txt"], repoDir);
  await runSetupGit(["commit", "-m", "initial commit"], repoDir);
  return repoDir;
}

async function createCanaryCommand(
  rootDir: string,
  name: string,
): Promise<{ canaryPath: string; command: string }> {
  const canaryPath = path.join(rootDir, `${name}-canary.txt`);
  const scriptPath = path.join(rootDir, `${name}-canary.cjs`);
  await writeFile(
    scriptPath,
    `require("node:fs").writeFileSync(${JSON.stringify(canaryPath)}, "triggered", "utf8");\n`,
    "utf8",
  );
  const command = `"${process.execPath.replace(/\\/g, "/")}" "${scriptPath.replace(/\\/g, "/")}"`;
  return { canaryPath, command };
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 3 })),
  );
});

describe("git-collector security hardening", () => {
  it("does not execute repository-local core.fsmonitor commands", async () => {
    const rootDir = await makeTempDir("megaman-git-collector-fsmonitor-");
    const repoDir = await initTempRepo(rootDir);
    const { canaryPath, command } = await createCanaryCommand(rootDir, "fsmonitor");

    await runSetupGit(["config", "core.fsmonitor", command], repoDir);
    await writeFile(path.join(repoDir, "notes.txt"), "initial line\nmodified line\n", "utf8");

    const state = await collectGitState(repoDir);

    await expect(access(canaryPath)).rejects.toThrow();
    expect(state.isGitRepo).toBe(true);
    expect(state.branch).toBe("main");
    expect(state.status.some((line) => line.includes("notes.txt"))).toBe(true);
    expect(state.recentCommits.some((line) => line.includes("initial commit"))).toBe(true);
    expect(state.diffStat).toContain("notes.txt");
  });

  it("does not execute diff.external or diff.*.textconv commands", async () => {
    const rootDir = await makeTempDir("megaman-git-collector-diff-");
    const repoDir = await initTempRepo(rootDir);
    const extDiff = await createCanaryCommand(rootDir, "diff-external");
    const textconv = await createCanaryCommand(rootDir, "diff-textconv");

    await writeFile(path.join(repoDir, ".gitattributes"), "*.txt diff=canary\n", "utf8");
    await runSetupGit(["add", ".gitattributes"], repoDir);
    await runSetupGit(["commit", "-m", "add gitattributes"], repoDir);

    await runSetupGit(["config", "diff.external", extDiff.command], repoDir);
    await runSetupGit(["config", "diff.canary.textconv", textconv.command], repoDir);
    await writeFile(path.join(repoDir, "notes.txt"), "initial line\nchanged content\n", "utf8");

    const state = await collectGitState(repoDir);

    await expect(access(extDiff.canaryPath)).rejects.toThrow();
    await expect(access(textconv.canaryPath)).rejects.toThrow();
    expect(state.isGitRepo).toBe(true);
    expect(state.branch).toBe("main");
    expect(state.status.some((line) => line.includes("notes.txt"))).toBe(true);
    expect(state.recentCommits.length).toBeGreaterThanOrEqual(2);
    expect(state.diffStat).toContain("notes.txt");
  });

  it("isolates git commands from inherited GIT_CONFIG_GLOBAL", async () => {
    const rootDir = await makeTempDir("megaman-git-collector-global-");
    const repoDir = await initTempRepo(rootDir);
    const { canaryPath, command } = await createCanaryCommand(rootDir, "global-fsmonitor");

    const globalConfigPath = path.join(rootDir, "malicious.gitconfig");
    await writeFile(
      globalConfigPath,
      `[core]\n\tfsmonitor = ${JSON.stringify(command)}\n`,
      "utf8",
    );
    vi.stubEnv("GIT_CONFIG_GLOBAL", globalConfigPath);

    await writeFile(path.join(repoDir, "notes.txt"), "initial line\nglobal test\n", "utf8");

    const state = await collectGitState(repoDir);

    await expect(access(canaryPath)).rejects.toThrow();
    expect(state.isGitRepo).toBe(true);
    expect(state.branch).toBe("main");
    expect(state.diffStat).toContain("notes.txt");
  });
  it("rejects local executable clean filters before status or diff (including doctor)", async () => {
    const root = await makeTempDir("megaman-git-collector-local-filter-");
    const repo = await initTempRepo(root);
    const { canaryPath, command } = await createCanaryCommand(root, "clean");
    await writeFile(path.join(repo, ".gitattributes"), "*.txt filter=fixture\n");
    await runSetupGit(["add", ".gitattributes"], repo);
    await runSetupGit(["commit", "-m", "attributes"], repo);
    await runSetupGit(["config", "filter.fixture.clean", command], repo);
    await writeFile(path.join(repo, "notes.txt"), "modified fixture\n");

    await expect(collectGitState(repo)).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    const logs: string[] = [];
    expect(await runCli(["doctor", "--pre-exit"], { cwd: repo, stdout: s => logs.push(s) })).toBe(1);
    expect(logs.join("\n")).toContain("E_PATH_FORBIDDEN");
    expect(logs.join("\n")).not.toContain(root);
    await expect(access(canaryPath)).rejects.toThrow();
  });

  it("does not pass inherited config injection or alternate repository selectors", async () => {
    const root = await makeTempDir("megaman-git-collector-env-filter-");
    const repo = await initTempRepo(root);
    const { canaryPath, command } = await createCanaryCommand(root, "injected");
    await writeFile(path.join(repo, ".gitattributes"), "*.txt filter=fixture\n");
    await runSetupGit(["add", ".gitattributes"], repo);
    await runSetupGit(["commit", "-m", "attributes"], repo);
    await writeFile(path.join(repo, "notes.txt"), "modified fixture\n");
    vi.stubEnv("GIT_CONFIG_COUNT", "1");
    vi.stubEnv("GIT_CONFIG_KEY_0", "filter.fixture.clean");
    vi.stubEnv("GIT_CONFIG_VALUE_0", command);
    const state = await collectGitState(repo);
    expect(state.branch).toBe("main");
    expect(state.diffStat).toContain("notes.txt");
    await expect(access(canaryPath)).rejects.toThrow();

    vi.stubEnv("GIT_DIR", path.join(repo, ".git"));
    await expect(collectGitState(repo)).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    await expect(access(canaryPath)).rejects.toThrow();
  });

  it("rejects repository config includes without executing an included filter", async () => {
    const root = await makeTempDir("megaman-git-collector-includes-");
    const repo = await initTempRepo(root);
    const { canaryPath, command } = await createCanaryCommand(root, "included");
    await writeFile(path.join(repo, ".gitattributes"), "*.txt filter=fixture\n");
    await runSetupGit(["add", ".gitattributes"], repo);
    await runSetupGit(["commit", "-m", "attributes"], repo);
    const include = path.join(root, "include.gitconfig");
    await runSetupGit(["config", "--file", include, "filter.fixture.clean", command], repo);
    await runSetupGit(["config", "include.path", include], repo);
    await writeFile(path.join(repo, "notes.txt"), "modified fixture\n");
    await expect(collectGitState(repo)).rejects.toMatchObject({ code: "E_PATH_FORBIDDEN" });
    await expect(access(canaryPath)).rejects.toThrow();
  });

});
