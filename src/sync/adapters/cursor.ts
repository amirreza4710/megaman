import { formatSha256Footer, normalizeLineEndings } from "../hash.js";
import type { RuleAdapter } from "../types.js";

export const cursorAdapter: RuleAdapter = {
  id: "cursor",
  displayName: "Cursor",
  relativePath: ".cursor/rules/megaman.mdc",
  render(canonicalContent: string, hash: string): string {
    const body = normalizeLineEndings(canonicalContent).trimEnd();
    return [
      "---",
      "description: Megaman Central Core Rules",
      "globs:",
      "alwaysApply: true",
      "---",
      "",
      body,
      "",
      formatSha256Footer(hash),
      "",
    ].join("\n");
  },
};
