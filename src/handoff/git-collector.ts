import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const GIT_TIMEOUT_MS = 5000;
const MAX_STATUS_LINES = 50;
const MAX_DIFF_STAT_CHARS = 800;
const EMPTY_HOOKS_PATH = process.platform === "win32" ? "NUL" : "/dev/null";
const SAFE_GIT_FLAGS = [
  "--no-pager",
  "-c",
  "core.fsmonitor=false",
  "-c",
  `core.hooksPath=${EMPTY_HOOKS_PATH}`,
  "-c",
  "diff.external=",
  "-c",
  "core.pager=cat",
  "-c",
  "core.sshCommand=false",
  "-c",
  "credential.helper=",
  "-c",
  "core.askPass=",
  "-c",
  "protocol.ext.allow=never",
];

export interface GitState {
  isGitRepo: boolean;
  branch: string | null;
  status: string[];
  recentCommits: string[];
  diffStat: string;
}

async function runGit(
  args: string[],
  cwd: string,
  emptyGlobalConfig: string,
): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync("git", [...SAFE_GIT_FLAGS, ...args], {
      cwd,
      timeout: GIT_TIMEOUT_MS,
      windowsHide: true,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: "0",
        GIT_OPTIONAL_LOCKS: "0",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: emptyGlobalConfig,
      },
    });
    return stdout.trimEnd();
  } catch {
    return null;
  }
}

export function truncateDiffStat(raw: string, maxChars = MAX_DIFF_STAT_CHARS): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars - 16).trimEnd()}\n... (truncated)`;
}

export async function collectGitState(cwd: string = process.cwd()): Promise<GitState> {
  let configDir: string | undefined;
  try {
    // Use a private regular empty file for GIT_CONFIG_GLOBAL so both POSIX
    // and Git for Windows accept it reliably (matching src/tools/index.ts).
    configDir = await mkdtemp(path.join(tmpdir(), "megaman-git-collector-"));
    const emptyGlobalConfig = path.join(configDir, "empty.gitconfig");
    await writeFile(emptyGlobalConfig, "", { flag: "wx", mode: 0o600 });

    const inside = await runGit(["rev-parse", "--is-inside-work-tree"], cwd, emptyGlobalConfig);
    if (inside !== "true") {
      return {
        isGitRepo: false,
        branch: null,
        status: [],
        recentCommits: [],
        diffStat: "",
      };
    }

    const [branchOut, symbolicOut, statusOut, logOut, diffOut] = await Promise.all([
      runGit(["rev-parse", "--abbrev-ref", "HEAD"], cwd, emptyGlobalConfig),
      runGit(["symbolic-ref", "--short", "HEAD"], cwd, emptyGlobalConfig),
      runGit(["status", "--porcelain"], cwd, emptyGlobalConfig),
      runGit(["log", "-n", "5", "--oneline"], cwd, emptyGlobalConfig),
      runGit(["diff", "--no-ext-diff", "--no-textconv", "--stat"], cwd, emptyGlobalConfig),
    ]);

    const branch = branchOut && branchOut !== "HEAD" ? branchOut : symbolicOut ?? branchOut ?? null;

    const status = statusOut
      ? statusOut
          .split(/\r?\n/)
          .map((line) => line.trimEnd())
          .filter(Boolean)
          .slice(0, MAX_STATUS_LINES)
      : [];

    const recentCommits = logOut
      ? logOut
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 5)
      : [];

    const diffStat = diffOut ? truncateDiffStat(diffOut) : "";

    return {
      isGitRepo: true,
      branch,
      status,
      recentCommits,
      diffStat,
    };
  } finally {
    if (configDir) {
      await rm(configDir, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
    }
  }
}
