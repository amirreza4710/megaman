import { findClaudeRegion } from "./adapters/claude.js";
import { computeSha256, formatSha256Footer, normalizeLineEndings } from "./hash.js";
import type { RuleAdapter } from "./types.js";

export class SyncConflictError extends Error {
  constructor(public readonly paths: readonly string[], alreadyWritten: readonly string[] = []) {
    super(
      `Refusing to overwrite handwritten, hand-edited or unverifiable rule file(s): ${paths.join(", ")}. ` +
        (alreadyWritten.length === 0 ? "Nothing was written. " :
          `Earlier targets were written: ${alreadyWritten.join(", ")}. Remaining targets were not written. `) +
        "Keep a backup and review the contents; move your own rules into BOOT.md, then rename these files (or skip them with --targets). " +
        "Legacy files may be migrated by syncing against their exact original BOOT.md first.",
    );
    this.name = "SyncConflictError";
  }
}

/** A marker/footer-like token is reserved; never generate an ambiguous managed block. */
export function containsReservedSyncToken(content: string): boolean {
  return /<!--\s*MEGAMAN\s*:\s*(?:START|END|SHA256)\b/i.test(content);
}

/** Return the exact managed slice; markerless CLAUDE.md is wholly user-owned. */
export function managedRender(adapter: RuleAdapter, existing: string): string | null | undefined {
  if (adapter.id !== "claude") return existing;
  const region = findClaudeRegion(existing);
  if (region.kind === "invalid") return undefined;
  if (region.kind === "none") return null;
  return existing.slice(region.start, region.end);
}

/**
 * The footer is a consistency check, not authentication. New renders retain
 * the entire LF-normalized source (including whitespace), so the body digest
 * is verifiable without inferring removed characters. A legacy trimmed render
 * may also be verified against the exact current BOOT, never by guessing the
 * original trailing whitespace.
 */
function isUntouchedRender(adapter: RuleAdapter, content: string, canonicalContent: string, canonicalHash: string): boolean {
  const matches = [...content.matchAll(/<!--\s*MEGAMAN\s*:\s*SHA256\b/gi)];
  if (matches.length !== 1) return false;
  const hash = /<!-- MEGAMAN:SHA256=([a-f0-9]{64}) -->/.exec(content)?.[1];
  if (!hash) return false;
  if (hash === canonicalHash &&
      (content === adapter.render(canonicalContent, hash) ||
       content === adapter.render(normalizeLineEndings(canonicalContent).trimEnd(), hash))) return true;

  const probe = "\u0000";
  const [prefix, suffix, ...extra] = adapter.render(probe, hash).split(probe);
  if (extra.length !== 0 || suffix === undefined || !suffix.includes(formatSha256Footer(hash)) ||
      !content.startsWith(prefix) || !content.endsWith(suffix) || content.length < prefix.length + suffix.length) return false;
  const body = content.slice(prefix.length, content.length - suffix.length);
  return !containsReservedSyncToken(body) && computeSha256(body) === hash && adapter.render(body, hash) === content;
}

export function canWriteSafely(
  adapter: RuleAdapter, existingContent: string, canonicalContent: string, canonicalHash: string,
): boolean {
  if (existingContent.length === 0) return true;
  const managed = managedRender(adapter, existingContent);
  if (managed === undefined) return false;
  if (managed === null) return true;
  // Try exact bytes-as-UTF-8 first: a bare CR at the end of the source can
  // meet the LF delimiter, so normalizing the whole render first would lose
  // the distinction between that source byte and the delimiter.
  return isUntouchedRender(adapter, managed, canonicalContent, canonicalHash) ||
    isUntouchedRender(adapter, normalizeLineEndings(managed), canonicalContent, canonicalHash);
}
