// src/security/pathValidator.ts
import { lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { SecurityError } from "./errors.js";

export interface SafeWorkspacePathResult {
  canonicalRoot: string;
  resolvedPath: string;
  exists: boolean;
}

export function isContainedWithin(parentDir: string, childPath: string): boolean {
  const rel = path.relative(parentDir, childPath);
  return rel !== "" && rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function assertSafeWorkspaceEntry(
  cwd: string,
  candidatePath: string,
  expectedType: "file" | "directory",
): SafeWorkspacePathResult {
  if (!candidatePath || candidatePath.includes("\x00")) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Invalid workspace path");
  }

  const resolvedCwd = path.resolve(cwd);
  let canonicalRoot: string;
  try {
    canonicalRoot = realpathSync(resolvedCwd);
  } catch {
    throw new SecurityError("E_PATH_FORBIDDEN", "Workspace root is not accessible");
  }

  const resolvedAgainstRaw = path.resolve(resolvedCwd, candidatePath);
  let rel: string;
  if (isContainedWithin(resolvedCwd, resolvedAgainstRaw)) {
    rel = path.relative(resolvedCwd, resolvedAgainstRaw);
  } else if (path.isAbsolute(candidatePath)) {
    const resolvedAbs = path.resolve(candidatePath);
    if (isContainedWithin(canonicalRoot, resolvedAbs)) {
      rel = path.relative(canonicalRoot, resolvedAbs);
    } else {
      throw new SecurityError("E_PATH_FORBIDDEN", "Path escapes workspace root");
    }
  } else {
    throw new SecurityError("E_PATH_FORBIDDEN", "Path escapes workspace root");
  }

  const segments = rel.split(path.sep).filter((segment) => segment.length > 0 && segment !== ".");
  if (segments.length === 0) {
    throw new SecurityError(
      "E_PATH_FORBIDDEN",
      expectedType === "directory"
        ? "Path must reference a directory inside workspace root"
        : "Path must reference a file inside workspace root",
    );
  }

  const canonicalTarget = path.join(canonicalRoot, ...segments);
  let current = canonicalRoot;
  let lastRealPath = canonicalTarget;

  for (let i = 0; i < segments.length; i++) {
    const isLast = i === segments.length - 1;
    current = path.join(current, segments[i]);

    let stat;
    try {
      stat = lstatSync(current);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        return {
          canonicalRoot,
          resolvedPath: canonicalTarget,
          exists: false,
        };
      }
      throw new SecurityError("E_PATH_FORBIDDEN", "Workspace path is not accessible");
    }

    if (stat.isSymbolicLink()) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Symbolic links are not allowed in workspace paths");
    }

    if (!isLast && !stat.isDirectory()) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Parent path component is not a directory");
    }

    if (isLast) {
      if (expectedType === "file" && !stat.isFile()) {
        throw new SecurityError("E_PATH_FORBIDDEN", "Target path must be a regular file");
      }
      if (expectedType === "directory" && !stat.isDirectory()) {
        throw new SecurityError("E_PATH_FORBIDDEN", "Target path must be a directory");
      }
    }

    let realCurrent: string;
    try {
      realCurrent = realpathSync(current);
    } catch {
      throw new SecurityError("E_PATH_FORBIDDEN", "Workspace path cannot be resolved");
    }

    if (!isContainedWithin(canonicalRoot, realCurrent)) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Resolved path escapes workspace root");
    }

    lastRealPath = realCurrent;
  }

  return {
    canonicalRoot,
    resolvedPath: lastRealPath,
    exists: true,
  };
}

/**
 * Validates that a candidate file path stays strictly inside the canonical workspace root
 * and that no existing path component (directory or file, including dangling links)
 * is a symbolic link. Never leaks host absolute paths in SecurityError messages.
 */
export function assertSafeWorkspacePath(cwd: string, candidatePath: string): SafeWorkspacePathResult {
  return assertSafeWorkspaceEntry(cwd, candidatePath, "file");
}

/**
 * Validates that a candidate directory path stays strictly inside the canonical workspace root
 * and that no existing path component (including dangling links) is a symbolic link.
 * Never leaks host absolute paths in SecurityError messages.
 */
export function assertSafeWorkspaceDirectory(cwd: string, candidatePath: string): SafeWorkspacePathResult {
  return assertSafeWorkspaceEntry(cwd, candidatePath, "directory");
}

const SAFE_DOC_REGEX = /^[a-zA-Z0-9_.-]+\.md$/;

export const WHITELISTED_DOCS = new Set<string>([
  "BOOT.md",
  "SOUL.md",
  "MEGA_RECORDS.md",
  "README.md",
  "CHANGELOG.md",
  "SECURITY.md",
  "THREAT_MODEL.md",
  "SECURITY_ABUSE_CASES.md",
  "MCP_MEGA_PROMPT.md",
]);

export function validateDocName(docName: unknown, cwd = process.cwd()): string {
  if (typeof docName !== "string" || docName.length === 0) {
    throw new SecurityError("E_INPUT_INVALID", "docName must be a non-empty string");
  }
  if (docName.length > 100) {
    throw new SecurityError("E_INPUT_INVALID", "docName exceeds 100 chars");
  }
  if (docName.includes("\x00")) {
    throw new SecurityError("E_INPUT_INVALID", "docName contains null byte");
  }
  if (docName.includes("..") || path.isAbsolute(docName)) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Path traversal detected");
  }
  if (!SAFE_DOC_REGEX.test(docName)) {
    throw new SecurityError("E_INPUT_INVALID", "docName has invalid characters");
  }
  if (!WHITELISTED_DOCS.has(docName)) {
    throw new SecurityError("E_PATH_FORBIDDEN", `Doc not whitelisted: ${docName}`);
  }
  const workspaceRoot = path.resolve(cwd);
  const docsRoot = path.resolve(workspaceRoot, "docs");
  const resolvedRoot = path.resolve(workspaceRoot, docName);
  const resolvedDocs = path.resolve(docsRoot, docName);
  if (!isContainedWithin(workspaceRoot, resolvedRoot) || !isContainedWithin(docsRoot, resolvedDocs)) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Resolved path escapes workspace or docs/");
  }
  return docName;
}

export function validateNotePath(notePath: unknown): string {
  if (typeof notePath !== "string" || notePath.length === 0) {
    throw new SecurityError("E_INPUT_INVALID", "notePath must be a non-empty string");
  }
  if (notePath.length > 4096 || notePath.includes("\x00")) {
    throw new SecurityError("E_INPUT_INVALID", "notePath is invalid");
  }

  const normalized = notePath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  if (path.posix.isAbsolute(normalized) || path.win32.isAbsolute(notePath) || segments.includes("..")) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Path traversal not allowed");
  }
  if (!normalized.toLowerCase().endsWith(".md") || segments.some((segment) => segment.length === 0 || segment === ".")) {
    throw new SecurityError("E_INPUT_INVALID", "notePath must be a relative Markdown path");
  }
  return normalized;
}
