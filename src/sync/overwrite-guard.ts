import { CLAUDE_END_MARKER, CLAUDE_START_MARKER } from "./adapters/claude.js";
import { computeSha256, extractSha256, formatSha256Footer, normalizeLineEndings } from "./hash.js";
import type { RuleAdapter } from "./types.js";

export class SyncConflictError extends Error {
  constructor(public readonly paths: readonly string[]) {
    super(
      `Refusing to overwrite handwritten or hand-edited rule file(s): ${paths.join(", ")}. Nothing was written. ` +
        "Move your own text into BOOT.md, then rename or remove these files (or skip them with --targets) and run sync again.",
    );
    this.name = "SyncConflictError";
  }
}

/** Merging adapters keep outside text only when the markers are absent or form one clean pair. */
function hasSafeMarkers(content: string): boolean {
  const starts = content.split(CLAUDE_START_MARKER).length - 1;
  const ends = content.split(CLAUDE_END_MARKER).length - 1;
  if (starts === 0 && ends === 0) return true;
  if (starts !== 1 || ends !== 1) return false;
  const lines = content.split("\n");
  const start = lines.indexOf(CLAUDE_START_MARKER);
  return start !== -1 && lines.indexOf(CLAUDE_END_MARKER) > start;
}

/** True only if the file is byte-for-byte (ignoring CRLF) something Megaman generated. */
function isUntouchedRender(adapter: RuleAdapter, content: string): boolean {
  const hash = extractSha256(content);
  if (!hash) return false;
  const tail = `\n\n${formatSha256Footer(hash)}\n`;
  if (!content.endsWith(tail)) return false;
  const head = content.slice(0, -tail.length);
  // The header is whatever this adapter puts before the body (for example Cursor frontmatter).
  const probe = "\u0000";
  const header = adapter.render(probe, hash).split(probe)[0];
  if (!head.startsWith(header)) return false;
  const body = head.slice(header.length);
  // render() trims the canonical source, so try the usual trailing newlines.
  return ["", "\n", "\n\n"].some((end) => computeSha256(body + end) === hash);
}

export function canWriteSafely(adapter: RuleAdapter, existingContent: string): boolean {
  const content = normalizeLineEndings(existingContent);
  if (content.trim().length === 0) return true;
  return adapter.merge ? hasSafeMarkers(content) : isUntouchedRender(adapter, content);
}
