// src/security/logger.ts
type Level = "info" | "warn" | "error";

const TOKEN_PATTERNS: RegExp[] = [
  /ghp_[A-Za-z0-9]{20,}/g,       // GitHub PAT
  /ghs_[A-Za-z0-9]{20,}/g,       // GitHub server token
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /Bearer\s+[A-Za-z0-9._-]+/gi,
  /sk-[A-Za-z0-9]{20,}/g,        // OpenAI-style
  /npm_[A-Za-z0-9]{20,}/g,       // npm token
  /AKIA[0-9A-Z]{16}/g,           // AWS key
  /-----BEGIN [A-Z ]+-----[\s\S]+?-----END [A-Z ]+-----/g,
];

export function redact(input: string): string {
  let out = input;
  for (const pat of TOKEN_PATTERNS) {
    out = out.replace(pat, "[REDACTED]");
  }
  return out;
}

function emit(level: Level, msg: string, meta?: Record<string, unknown>): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    msg: redact(msg),
    ...(meta ? { meta: redact(JSON.stringify(meta)) } : {}),
  };
  // stderr only — never stdout (would corrupt MCP stdio channel)
  process.stderr.write(JSON.stringify(payload) + "\n");
}

export const logger = {
  info: (msg: string, meta?: Record<string, unknown>) => emit("info", msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => emit("warn", msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => emit("error", msg, meta),
};
