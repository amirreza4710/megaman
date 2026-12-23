import { constants as fsConstants, type BigIntStats } from "node:fs";
import { mkdir, open, opendir, lstat, unlink, type FileHandle } from "node:fs/promises";
import path from "node:path";
import { SecurityError } from "../security/errors.js";
import {
  assertSafeWorkspaceDirectory,
  assertSafeWorkspacePath,
  isContainedWithin,
  type SafeWorkspacePathResult,
} from "../security/pathValidator.js";
import type { GitState } from "./git-collector.js";

const MEGAMAN_REL_DIR = ".megaman";
const SESSIONS_DIR_SEGMENTS = [MEGAMAN_REL_DIR, "sessions"] as const;
const SESSIONS_REL_DIR = path.join(...SESSIONS_DIR_SEGMENTS);
const DEFAULT_WIKILINKS: string[] = [];
const MAX_CHECKPOINT_BYTES = 1_048_576;
const MAX_SESSION_ENTRIES = 10_000;
// Portable fallback: O_NOFOLLOW is undefined on Windows, so it resolves to 0 there.
// Note: O_NOFOLLOW only protects the final path component on POSIX; it does not
// prevent a concurrent local attacker from replacing a parent directory component.
const O_NOFOLLOW = fsConstants.O_NOFOLLOW ?? 0;

export interface CheckpointInput {
  summary: string;
  nextSteps?: string[];
  relatedDocs?: string[];
  failingTests?: string[];
  openTodos?: string[];
  git: GitState;
  now?: Date;
}

export interface CheckpointMetadata {
  id: string;
  createdAt: string;
  branch: string;
  headSha?: string;
  changedFilesCount?: number;
  isGitRepo: boolean;
  summary: string;
  nextSteps: string[];
  wikilinks: string[];
  failingTests?: string[];
  openTodos?: string[];
}

export interface SavedCheckpoint {
  id: string;
  filePath: string;
  metadata: CheckpointMetadata;
  markdown: string;
}

export interface LoadedCheckpoint {
  filePath: string;
  metadata: CheckpointMetadata;
  body: string;
}

function sanitizeYamlScalar(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, " ").replace(/"/g, '\\"').trim();
}

function formatWikilink(doc: string): string {
  const cleaned = doc.replace(/^\[\[|\]\]$/g, "").replace(/\.md$/i, "").trim();
  return `[[${cleaned}]]`;
}

function buildCheckpointId(now: Date): string {
  const iso = now.toISOString().replace(/[:.]/g, "-");
  return `handoff-${iso}`;
}

export function serializeCheckpoint(input: CheckpointInput): {
  id: string;
  metadata: CheckpointMetadata;
  markdown: string;
} {
  const now = input.now ?? new Date();
  const id = buildCheckpointId(now);
  const createdAt = now.toISOString();
  const branch = input.git.branch ?? "none";
  const headSha = input.git.recentCommits[0]?.split(/\s+/)[0]?.trim() || undefined;
  const changedFilesCount = input.git.status.length;
  const nextSteps = (input.nextSteps ?? []).map((s) => s.trim()).filter(Boolean);
  const failingTests = (input.failingTests ?? []).map((s) => s.trim()).filter(Boolean);
  const openTodos = (input.openTodos ?? []).map((s) => s.trim()).filter(Boolean);
  const rawDocs = [...DEFAULT_WIKILINKS, ...(input.relatedDocs ?? [])];
  const wikilinks = Array.from(new Set(rawDocs.map(formatWikilink).filter((w) => w !== "[[]]")));

  const metadata: CheckpointMetadata = {
    id,
    createdAt,
    branch,
    ...(headSha ? { headSha } : {}),
    changedFilesCount,
    isGitRepo: input.git.isGitRepo,
    summary: input.summary.trim(),
    nextSteps,
    wikilinks,
    ...(failingTests.length > 0 ? { failingTests } : {}),
    ...(openTodos.length > 0 ? { openTodos } : {}),
  };

  const yamlLines = [
    "---",
    `id: "${sanitizeYamlScalar(id)}"`,
    `createdAt: "${sanitizeYamlScalar(createdAt)}"`,
    `branch: "${sanitizeYamlScalar(branch)}"`,
    ...(headSha ? [`headSha: "${sanitizeYamlScalar(headSha)}"`] : []),
    `changedFilesCount: ${changedFilesCount}`,
    `isGitRepo: ${input.git.isGitRepo}`,
    `summary: "${sanitizeYamlScalar(metadata.summary)}"`,
  ];

  if (nextSteps.length > 0) {
    yamlLines.push("nextSteps:");
    for (const step of nextSteps) {
      yamlLines.push(`  - "${sanitizeYamlScalar(step)}"`);
    }
  } else {
    yamlLines.push("nextSteps: []");
  }

  yamlLines.push("wikilinks:");
  for (const link of wikilinks) {
    yamlLines.push(`  - "${sanitizeYamlScalar(link)}"`);
  }
  if (failingTests.length > 0) {
    yamlLines.push("failingTests:");
    for (const test of failingTests) {
      yamlLines.push(`  - "${sanitizeYamlScalar(test)}"`);
    }
  }
  if (openTodos.length > 0) {
    yamlLines.push("openTodos:");
    for (const todo of openTodos) {
      yamlLines.push(`  - "${sanitizeYamlScalar(todo)}"`);
    }
  }
  yamlLines.push("---");

  const bodyLines = [
    "",
    `# Handoff: ${metadata.summary}`,
    "",
    "## Next Steps",
    ...(nextSteps.length > 0 ? nextSteps.map((s) => `- ${s}`) : ["- None specified"]),
    "",
    "## Git Context",
    `- Repo: ${input.git.isGitRepo ? "git" : "non-git"}`,
    `- Branch: ${branch}`,
    `- Modified files: ${input.git.status.length}`,
  ];

  if (input.git.recentCommits.length > 0) {
    bodyLines.push("", "### Recent Commits", ...input.git.recentCommits.map((c) => `- ${c}`));
  }

  if (input.git.diffStat) {
    bodyLines.push("", "### Diff Stat", "```", input.git.diffStat, "```");
  }

  if (failingTests.length > 0) {
    bodyLines.push("", "## Failing Tests", ...failingTests.map((t) => `- ${t}`));
  }

  if (openTodos.length > 0) {
    bodyLines.push("", "## Open Todos", ...openTodos.map((t) => `- ${t}`));
  }

  bodyLines.push("", "## Related", wikilinks.join(" "), "");

  return {
    id,
    metadata,
    markdown: [...yamlLines, ...bodyLines].join("\n"),
  };
}

export function parseCheckpointMarkdown(raw: string, filePath: string): LoadedCheckpoint {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return {
      filePath,
      metadata: {
        id: path.basename(filePath, ".md"),
        createdAt: "",
        branch: "none",
        isGitRepo: false,
        summary: raw.trim().slice(0, 200),
        nextSteps: [],
        wikilinks: [],
      },
      body: raw.trim(),
    };
  }

  const [, frontmatter, body] = match;
  const getScalar = (key: string): string => {
    const quoted = frontmatter.match(new RegExp(`^${key}:\\s*"((?:\\\\.|[^"\\\\\\r\\n])*)"\\s*$`, "m"));
    if (quoted) {
      return quoted[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\").trim();
    }
    const unquoted = frontmatter.match(new RegExp(`^${key}:\\s*([^\\r\\n]*?)\\s*$`, "m"));
    return unquoted ? unquoted[1].trim() : "";
  };

  const getList = (key: string): string[] => {
    const blockMatch = frontmatter.match(
      new RegExp(`^${key}:\\s*(?:\\[\\]|\\r?\\n((?:\\s+-\\s+.*\\r?\\n?)*))`, "m"),
    );
    if (!blockMatch || !blockMatch[1]) return [];
    return blockMatch[1]
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*-\s*/, "").replace(/^"(.*)"$/, "$1").replace(/\\"/g, '"').trim())
      .filter(Boolean);
  };

  const headSha = getScalar("headSha") || undefined;
  const changedFilesRaw = getScalar("changedFilesCount");
  const changedFilesCount = changedFilesRaw ? Number(changedFilesRaw) : undefined;
  const failingTests = getList("failingTests");
  const openTodos = getList("openTodos");

  const metadata: CheckpointMetadata = {
    id: getScalar("id") || path.basename(filePath, ".md"),
    createdAt: getScalar("createdAt"),
    branch: getScalar("branch") || "none",
    ...(headSha ? { headSha } : {}),
    ...(changedFilesCount !== undefined && !Number.isNaN(changedFilesCount)
      ? { changedFilesCount }
      : {}),
    isGitRepo: getScalar("isGitRepo") === "true",
    summary: getScalar("summary"),
    nextSteps: getList("nextSteps"),
    wikilinks: getList("wikilinks"),
    ...(failingTests.length > 0 ? { failingTests } : {}),
    ...(openTodos.length > 0 ? { openTodos } : {}),
  };

  return { filePath, metadata, body: body.trim() };
}

async function ensureSafeWorkspaceDirectoryChain(
  cwd: string,
  segments: readonly string[],
): Promise<SafeWorkspacePathResult> {
  let validated: SafeWorkspacePathResult | undefined;

  for (let i = 0; i < segments.length; i++) {
    const relDir = path.join(...segments.slice(0, i + 1));
    const pre = assertSafeWorkspaceDirectory(cwd, relDir);

    if (!pre.exists) {
      try {
        await mkdir(pre.resolvedPath);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code === "ELOOP" || code === "ENOTDIR") {
          throw new SecurityError("E_PATH_FORBIDDEN", "Workspace directory path is not safe");
        }
        if (code !== "EEXIST") {
          throw err;
        }
      }
    }

    const post = assertSafeWorkspaceDirectory(cwd, relDir);
    if (!post.exists) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Workspace directory is not accessible");
    }
    validated = post;
  }

  if (!validated) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Workspace directory path is invalid");
  }
  return validated;
}

/**
 * Saves a handoff checkpoint strictly inside the canonical workspace's
 * `.megaman/sessions/` directory using per-parent validation and exclusive
 * file creation (`O_CREAT | O_EXCL`, plus `O_NOFOLLOW` where supported).
 *
 * Residual risk: this is defense-in-depth for trusted local workspaces, not a
 * filesystem sandbox. `O_NOFOLLOW` only guards the final path component on POSIX
 * (and is unavailable on Windows); a concurrent local process replacing `.megaman`
 * or `.megaman/sessions` between validation and `mkdir`/`open` remains a residual
 * parent-replacement TOCTOU race.
 */
export async function saveCheckpoint(
  input: CheckpointInput,
  cwd: string = process.cwd(),
): Promise<SavedCheckpoint> {
  const { id, metadata, markdown } = serializeCheckpoint(input);
  if (Buffer.byteLength(markdown, "utf8") > MAX_CHECKPOINT_BYTES) {
    throw new SecurityError("E_RESOURCE_LIMIT", "Checkpoint exceeds the size limit");
  }
  await ensureSafeWorkspaceDirectoryChain(cwd, SESSIONS_DIR_SEGMENTS);
  const relFilePath = path.join(SESSIONS_REL_DIR, `${id}.md`);

  // Re-validate each parent directory and final target right before opening.
  assertSafeWorkspaceDirectory(cwd, MEGAMAN_REL_DIR);
  const validatedSessionsDir = assertSafeWorkspaceDirectory(cwd, SESSIONS_REL_DIR);
  const targetCheck = assertSafeWorkspacePath(cwd, relFilePath);

  if (targetCheck.exists) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Checkpoint target already exists");
  }
  if (!isContainedWithin(validatedSessionsDir.resolvedPath, targetCheck.resolvedPath)) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Resolved path escapes workspace root");
  }

  const openFlags = fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL | O_NOFOLLOW;
  let handle: FileHandle | undefined;
  let createdFile = false;
  let writeSucceeded = false;

  try {
    try {
      handle = await open(targetCheck.resolvedPath, openFlags);
      createdFile = true;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "EEXIST") {
        throw new SecurityError("E_PATH_FORBIDDEN", "Checkpoint target already exists");
      }
      if (code === "ELOOP" || code === "ENOTDIR" || code === "EISDIR") {
        throw new SecurityError("E_PATH_FORBIDDEN", "Unsafe checkpoint target path");
      }
      throw err;
    }

    const fdStat = await handle.stat();
    if (!fdStat.isFile()) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Target path must be a regular file");
    }

    await handle.writeFile(markdown, "utf8");
    writeSucceeded = true;
  } finally {
    try {
      if (handle) {
        await handle.close();
      }
    } finally {
      if (createdFile && !writeSucceeded) {
        await unlink(targetCheck.resolvedPath).catch(() => undefined);
      }
    }
  }

  return { id, filePath: targetCheck.resolvedPath, metadata, markdown };
}

function sameObject(a: BigIntStats, b: BigIntStats): boolean {
  return a.ino !== 0n && a.dev === b.dev && a.ino === b.ino;
}

function safeCheckpointStat(stat: BigIntStats): boolean {
  return stat.isFile() && stat.nlink === 1n && stat.ino !== 0n;
}

/**
 * Read only the latest checkpoint in the canonical workspace, with single-link
 * regular-file descriptor validation and bounded reads. A genuinely absent
 * sessions directory is empty; unsafe or changed objects fail closed.
 * This remains defense-in-depth, not a filesystem sandbox against a privileged
 * concurrent local process changing parent directories or file contents.
 */
export async function loadLatestCheckpoint(
  cwd: string = process.cwd(),
): Promise<LoadedCheckpoint | null> {
  const sessions = assertSafeWorkspaceDirectory(cwd, SESSIONS_REL_DIR);
  if (!sessions.exists) return null;
  const denied = new SecurityError("E_PATH_FORBIDDEN", "Checkpoint path is unsafe or changed");
  let handle: FileHandle | undefined;
  try {
    const initialDir = await lstat(sessions.resolvedPath, { bigint: true });
    if (!initialDir.isDirectory() || initialDir.ino === 0n) throw denied;
    let latest: { name: string; regular: boolean } | undefined;
    let count = 0;
    for await (const entry of await opendir(sessions.resolvedPath)) {
      if (++count > MAX_SESSION_ENTRIES) {
        throw new SecurityError("E_RESOURCE_LIMIT", "Too many checkpoint directory entries");
      }
      if (entry.name.endsWith(".md") && (latest === undefined || entry.name > latest.name)) {
        // Directory-entry type determines whether to attempt a read-only open;
        // it does not authorize reading bytes from the resulting descriptor.
        latest = { name: entry.name, regular: entry.isFile() };
      }
    }
    const checkSessions = async () => {
      const current = assertSafeWorkspaceDirectory(cwd, SESSIONS_REL_DIR);
      if (!current.exists || current.resolvedPath !== sessions.resolvedPath) throw denied;
      const namedDir = await lstat(current.resolvedPath, { bigint: true });
      if (!namedDir.isDirectory() || !sameObject(initialDir, namedDir) ||
          namedDir.mtimeNs !== initialDir.mtimeNs || namedDir.ctimeNs !== initialDir.ctimeNs) throw denied;
    };
    await checkSessions();
    if (latest === undefined) return null;

    if (!latest.regular) throw denied;
    const relative = path.join(SESSIONS_REL_DIR, latest.name);
    const targetPath = path.join(sessions.resolvedPath, latest.name);
    if (!isContainedWithin(sessions.resolvedPath, targetPath)) throw denied;
    // Open read-only, without following a final symlink or blocking on a FIFO
    // on POSIX. Authorize the opened object, not a pre-open pathname stat.
    const flags = fsConstants.O_RDONLY |
      (process.platform === "win32" ? 0 : O_NOFOLLOW | fsConstants.O_NONBLOCK);
    handle = await open(targetPath, flags);
    const opened = await handle.stat({ bigint: true });
    if (!safeCheckpointStat(opened)) throw denied;
    if (opened.size > BigInt(MAX_CHECKPOINT_BYTES)) {
      throw new SecurityError("E_RESOURCE_LIMIT", "Checkpoint exceeds the size limit");
    }
    const checkFile = async () => {
      await checkSessions();
      const named = assertSafeWorkspacePath(cwd, relative);
      if (!named.exists || named.resolvedPath !== targetPath) throw denied;
      const stats = await lstat(named.resolvedPath, { bigint: true });
      const current = await handle!.stat({ bigint: true });
      if (![stats, current].every(safeCheckpointStat) ||
          ![stats, current].every(stat => sameObject(opened, stat)) ||
          ![stats, current].every(stat => stat.size === opened.size &&
            stat.mtimeNs === opened.mtimeNs && stat.ctimeNs === opened.ctimeNs)) throw denied;
    };
    await checkFile();
    const bytes = Buffer.alloc(MAX_CHECKPOINT_BYTES + 1);
    let size = 0;
    while (size < bytes.length) {
      const { bytesRead } = await handle.read(bytes, size, bytes.length - size, null);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > MAX_CHECKPOINT_BYTES) {
      throw new SecurityError("E_RESOURCE_LIMIT", "Checkpoint exceeds the size limit");
    }
    await checkFile();
    if (BigInt(size) !== opened.size) throw denied;
    return parseCheckpointMarkdown(bytes.subarray(0, size).toString("utf8"), targetPath);
  } catch (error) {
    if (error instanceof SecurityError) throw error;
    // Do not surface raw host paths from filesystem errors.
    throw denied;
  } finally {
    await handle?.close().catch(() => undefined);
  }
}
