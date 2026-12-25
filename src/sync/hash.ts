import { createHash } from "node:crypto";

export const SHA256_FOOTER_PREFIX = "<!-- MEGAMAN:SHA256=";
export const SHA256_FOOTER_SUFFIX = " -->";
const SHA256_REGEX = /<!--\s*MEGAMAN:SHA256=([a-f0-9]{64})\s*-->/;

export function normalizeLineEndings(content: string): string {
  return content.replace(/\r\n/g, "\n");
}

/** Reject lossy UTF-8 decoding; genuine encoded U+FFFD still round-trips. */
export function decodeExactUtf8(bytes: Buffer): string | null {
  const decoded = bytes.toString("utf8");
  return Buffer.from(decoded, "utf8").equals(bytes) ? decoded : null;
}

export function computeSha256(content: string): string {
  return createHash("sha256").update(normalizeLineEndings(content), "utf8").digest("hex");
}

export function formatSha256Footer(hash: string): string {
  return `${SHA256_FOOTER_PREFIX}${hash}${SHA256_FOOTER_SUFFIX}`;
}

export function extractSha256(content: string): string | null {
  const match = SHA256_REGEX.exec(content);
  return match ? match[1] : null;
}
