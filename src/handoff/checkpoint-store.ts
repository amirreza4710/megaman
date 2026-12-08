import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { GitState } from "./git-collector.js";

const SESSIONS_REL_DIR = path.join(".megaman", "sessions");
const DEFAULT_WIKILINKS: string[] = [];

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

export async function saveCheckpoint(
  input: CheckpointInput,
  cwd: string = process.cwd(),
): Promise<SavedCheckpoint> {
  const sessionsDir = path.resolve(cwd, SESSIONS_REL_DIR);
  await mkdir(sessionsDir, { recursive: true });

  const { id, metadata, markdown } = serializeCheckpoint(input);
  const filePath = path.join(sessionsDir, `${id}.md`);
  await writeFile(filePath, markdown, "utf8");

  return { id, filePath, metadata, markdown };
}

export async function loadLatestCheckpoint(
  cwd: string = process.cwd(),
): Promise<LoadedCheckpoint | null> {
  const sessionsDir = path.resolve(cwd, SESSIONS_REL_DIR);
  let entries: string[];
  try {
    entries = await readdir(sessionsDir);
  } catch {
    return null;
  }

  const mdFiles = entries.filter((name) => name.endsWith(".md")).sort().reverse();
  if (mdFiles.length === 0) return null;

  const latestPath = path.join(sessionsDir, mdFiles[0]);
  const raw = await readFile(latestPath, "utf8");
  return parseCheckpointMarkdown(raw, latestPath);
}
