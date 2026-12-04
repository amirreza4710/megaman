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

  if (fs.existsSync(candidate)) {
    const real = fs.realpathSync(candidate);
    if (!real.startsWith(rootResolved + path.sep)) return null;
  }
  return candidate;
}
