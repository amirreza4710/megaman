import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { SecurityError } from "../security/errors.js";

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

// Status/diff can invoke executable clean/process filters, and log can be
// affected by local configuration. Inspect key names only; unknown profiles
// require a reviewed manual Git flow. This is not a filesystem sandbox.
const SAFE_LOCAL_KEYS = new Set([
  "core.repositoryformatversion", "core.filemode", "core.bare",
  "core.logallrefupdates", "core.ignorecase", "core.precomposeunicode",
  "core.symlinks", "core.autocrlf", "core.eol", "core.safecrlf",
  "core.fsmonitor", "core.hookspath", "core.sshcommand", "core.pager",
  "diff.external", "protocol.ext.allow", "user.name", "user.email",
  "pull.ff", "pull.rebase", "gc.auto",
]);
const HOST_ENV_KEYS = new Set([
  "PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC", "TEMP", "TMP", "TMPDIR",
]);
const REPO_ENV_KEYS = new Set([
  "GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE",
  "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_NAMESPACE",
  "GIT_EXEC_PATH",
]);

function isSafeLocalKey(key: string): boolean {
  const k = key.toLowerCase();
  return SAFE_LOCAL_KEYS.has(k) ||
    /^remote\.[a-z0-9_.-]+\.(url|fetch|pushurl)$/.test(k) ||
    /^branch\.[a-z0-9_./-]+\.(remote|merge|rebase)$/.test(k) ||
    /^diff\.[a-z0-9_.-]+\.textconv$/.test(k) ||
    // GitHub Actions checkout's scoped auth header is not used by these commands.
    /^http\.https:\/\/github\.com\/\.extraheader$/.test(k);
}

function restrictedGitEnv(configDir: string, emptyGlobalConfig: string): NodeJS.ProcessEnv {
  if (Object.keys(process.env).some(key => REPO_ENV_KEYS.has(key.toUpperCase()))) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Inherited Git repository settings need reviewed manual Git");
  }
  return {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => HOST_ENV_KEYS.has(key.toUpperCase()))),
    HOME: configDir,
    LC_ALL: "C",
    GIT_TERMINAL_PROMPT: "0",
    GIT_OPTIONAL_LOCKS: "0",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: emptyGlobalConfig,
    GIT_NO_LAZY_FETCH: "1",
  };
}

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
  env: NodeJS.ProcessEnv,
): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync("git", [...SAFE_GIT_FLAGS, ...args], {
      cwd,
      timeout: GIT_TIMEOUT_MS,
      windowsHide: true,
      env,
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

    const env = restrictedGitEnv(configDir, emptyGlobalConfig);
    const inside = await runGit(["rev-parse", "--is-inside-work-tree"], cwd, env);
    if (inside !== "true") {
      return {
        isGitRepo: false,
        branch: null,
        status: [],
        recentCommits: [],
        diffStat: "",
      };
    }

    const keys = await runGit(["config", "--local", "--no-includes", "--name-only", "--null", "--list"], cwd, env);
    if (keys === null || (keys !== "" && !keys.endsWith("\0")) ||
        keys.split("\0").filter(Boolean).some(key => !isSafeLocalKey(key))) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Unsupported Git configuration; use reviewed manual Git");
    }

    const [branchOut, symbolicOut, statusOut, logOut, diffOut] = await Promise.all([
      runGit(["rev-parse", "--abbrev-ref", "HEAD"], cwd, env),
      runGit(["symbolic-ref", "--short", "HEAD"], cwd, env),
      runGit(["status", "--porcelain", "--ignore-submodules=all"], cwd, env),
      runGit(["log", "--no-show-signature", "-n", "5", "--oneline"], cwd, env),
      runGit(["diff", "--no-ext-diff", "--no-textconv", "--ignore-submodules=all", "--stat"], cwd, env),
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
