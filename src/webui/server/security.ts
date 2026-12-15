import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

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

export function resolveSafeMarkdownPath(workspaceRoot: string, relativePath: string): string | null {
  if (!relativePath || relativePath.includes("\0")) return null;
  const rootResolved = path.resolve(workspaceRoot);
  const candidate = path.resolve(rootResolved, relativePath);
  if (!candidate.startsWith(rootResolved + path.sep)) return null;
  if (path.extname(candidate).toLowerCase() !== ".md") return null;

  let rootReal: string;
  try {
    rootReal = fs.realpathSync(rootResolved);
  } catch {
    return null;
  }
  const rootPrefix = rootReal.endsWith(path.sep) ? rootReal : rootReal + path.sep;

  let candidateExists = false;
  try {
    fs.lstatSync(candidate);
    candidateExists = true;
  } catch {
    candidateExists = false;
  }

  if (candidateExists) {
    try {
      const real = fs.realpathSync(candidate);
      if (!real.startsWith(rootPrefix)) return null;
    } catch {
      return null;
    }
    return candidate;
  }

  let ancestor = path.dirname(candidate);
  while (!fs.existsSync(ancestor)) {
    try {
      fs.lstatSync(ancestor);
      return null;
    } catch {
      // ancestor does not exist yet; continue walking up
    }
    const parent = path.dirname(ancestor);
    if (parent === ancestor) return null;
    ancestor = parent;
  }

  try {
    const ancestorReal = fs.realpathSync(ancestor);
    if (ancestorReal !== rootReal && !ancestorReal.startsWith(rootPrefix)) return null;
  } catch {
    return null;
  }

  return candidate;
}
