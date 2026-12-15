// src/security/pathValidator.ts
import path from "node:path";
import { SecurityError } from "./errors.js";

const DOCS_ROOT = path.resolve(process.cwd(), "docs");
const SAFE_DOC_REGEX = /^[a-zA-Z0-9_.-]+\.md$/;

export const WHITELISTED_DOCS = new Set<string>([
  "BOOT.md",
  "MEGA_RECORDS.md",
  "README.md",
  "CHANGELOG.md",
  "SECURITY.md",
  "THREAT_MODEL.md",
  "SECURITY_ABUSE_CASES.md",
  "MCP_MEGA_PROMPT.md",
]);

export function validateDocName(docName: unknown): string {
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
  const resolved = path.resolve(DOCS_ROOT, docName);
  if (!resolved.startsWith(DOCS_ROOT + path.sep)) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Resolved path escapes docs/");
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
