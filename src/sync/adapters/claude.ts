import { formatSha256Footer, normalizeLineEndings } from "../hash.js";
import type { RuleAdapter } from "../types.js";

export const CLAUDE_START_MARKER = "<!-- MEGAMAN:START -->";
export const CLAUDE_END_MARKER = "<!-- MEGAMAN:END -->";

export const claudeAdapter: RuleAdapter = {
  id: "claude",
  displayName: "Claude Code",
  relativePath: "CLAUDE.md",
  render(canonicalContent: string, hash: string): string {
    const body = normalizeLineEndings(canonicalContent).trimEnd();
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
    if (!existingContent || existingContent.trim().length === 0) {
      return `${block}\n`;
    }

    const normalized = normalizeLineEndings(existingContent);
    const startIdx = normalized.indexOf(CLAUDE_START_MARKER);
    const endIdx = normalized.indexOf(CLAUDE_END_MARKER);

    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      const before = normalized.slice(0, startIdx);
      const after = normalized.slice(endIdx + CLAUDE_END_MARKER.length);
      return `${before}${block}${after}`;
    }

    const trimmed = normalized.trimEnd();
    return `${trimmed}\n\n${block}\n`;
  },
};
