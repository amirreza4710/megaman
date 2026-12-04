import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const GIT_TIMEOUT_MS = 5000;
const MAX_STATUS_LINES = 50;
const MAX_DIFF_STAT_CHARS = 800;

export interface GitState {
  isGitRepo: boolean;
  branch: string | null;
  status: string[];
  recentCommits: string[];
  diffStat: string;
}

async function runGit(args: string[], cwd: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd,
      timeout: GIT_TIMEOUT_MS,
      windowsHide: true,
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
  const inside = await runGit(["rev-parse", "--is-inside-work-tree"], cwd);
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
    runGit(["rev-parse", "--abbrev-ref", "HEAD"], cwd),
    runGit(["symbolic-ref", "--short", "HEAD"], cwd),
    runGit(["status", "--porcelain"], cwd),
    runGit(["log", "-n", "5", "--oneline"], cwd),
    runGit(["diff", "--stat"], cwd),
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
}
