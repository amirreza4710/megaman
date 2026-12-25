import { formatSha256Footer, normalizeLineEndings } from "../hash.js";
import type { RuleAdapter } from "../types.js";

export const CLAUDE_START_MARKER = "<!-- MEGAMAN:START -->";
export const CLAUDE_END_MARKER = "<!-- MEGAMAN:END -->";

// These tokens are reserved, including malformed spellings that look like
// them: never reinterpret an ambiguous managed region as ordinary prose.
const MARKER_LIKE = /<!--\s*MEGAMAN\s*:\s*(?:START|END)\b/gi;

export type ClaudeRegion = { kind: "none" } | { kind: "invalid" } |
  { kind: "managed"; start: number; end: number };

export function findClaudeRegion(content: string): ClaudeRegion {
  const count = [...content.matchAll(MARKER_LIKE)].length;
  if (count === 0) return { kind: "none" };
  const start = content.indexOf(CLAUDE_START_MARKER);
  const end = content.indexOf(CLAUDE_END_MARKER);
  const afterStart = start + CLAUDE_START_MARKER.length;
  const afterEnd = end + CLAUDE_END_MARKER.length;
  const beginsLine = (i: number) => i === 0 || (i > 0 && content[i - 1] === "\n");
  const followedByLineEnd = (i: number) => content[i] === "\n" || content.startsWith("\r\n", i);
  if (count !== 2 || start < 0 || end <= start ||
      !beginsLine(start) || !beginsLine(end) || !followedByLineEnd(afterStart) ||
      !(afterEnd === content.length || followedByLineEnd(afterEnd))) {
    return { kind: "invalid" };
  }
  return { kind: "managed", start, end: afterEnd };
}

export const claudeAdapter: RuleAdapter = {
  id: "claude",
  displayName: "Claude Code",
  relativePath: "CLAUDE.md",
  render(canonicalContent: string, hash: string): string {
    const body = normalizeLineEndings(canonicalContent);
    return [
      CLAUDE_START_MARKER,
      body,
      "",
      formatSha256Footer(hash),
      CLAUDE_END_MARKER,
    ].join("\n");
  },
  merge(existingContent: string | null, canonicalContent: string, hash: string): string {
    const block = this.render(canonicalContent, hash);
    if (existingContent === null || existingContent.length === 0) return `${block}\n`;
    const region = findClaudeRegion(existingContent);
    if (region.kind === "invalid") throw new Error("Ambiguous CLAUDE.md managed markers");
    if (region.kind === "managed") {
      // Preserve the exact user-managed prefix and suffix, including CRLF
      // and trailing whitespace. Only the verified block is replaceable.
      return existingContent.slice(0, region.start) + block + existingContent.slice(region.end);
    }
    return `${existingContent}\n\n${block}\n`;
  },
};
