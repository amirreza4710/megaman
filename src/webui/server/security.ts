import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { assertSafeWorkspacePath, isContainedWithin } from "../../security/pathValidator.js";
import { isSecretFile } from "../../security/secretBlocker.js";

export const CSP_HEADER = "default-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'";

export function applySecurityHeaders(res: ServerResponse): void {
  res.setHeader("Content-Security-Policy", CSP_HEADER);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
}

export function validateHostAndOrigin(req: IncomingMessage, port: number): boolean {
  const host = (req.headers.host ?? "").toLowerCase();
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  if (!allowedHosts.has(host)) return false;

  const method = (req.method ?? "GET").toUpperCase();
  if (method === "PUT" || method === "POST" || method === "DELETE") {
    const origin = req.headers.origin;
    if (origin) {
      const allowedOrigins = new Set([`http://127.0.0.1:${port}`, `http://localhost:${port}`]);
      if (!allowedOrigins.has(origin.toLowerCase())) return false;
    }
  }
  return true;
}

function hasForbiddenSegment(segments: string[]): boolean {
  return segments.some((segment) => {
    const lower = segment.toLowerCase();
    return lower === ".git" || isSecretFile(segment);
  });
}

export function resolveSafeMarkdownPath(workspaceRoot: string, relativePath: string): string | null {
  if (!relativePath || relativePath.includes("\0")) return null;

  let validated: ReturnType<typeof assertSafeWorkspacePath>;
  try {
    validated = assertSafeWorkspacePath(workspaceRoot, relativePath);
  } catch {
    return null;
  }

  const { canonicalRoot, resolvedPath } = validated;
  if (!isContainedWithin(canonicalRoot, resolvedPath)) return null;
  if (path.extname(resolvedPath).toLowerCase() !== ".md") return null;
  if (isSecretFile(resolvedPath)) return null;

  const relSegments = path
    .relative(canonicalRoot, resolvedPath)
    .split(path.sep)
    .filter((segment) => segment.length > 0 && segment !== ".");
  if (relSegments.length === 0 || hasForbiddenSegment(relSegments)) return null;

  return resolvedPath;
}
