import { formatSha256Footer, normalizeLineEndings } from "../hash.js";
import type { RuleAdapter } from "../types.js";

export const antigravityAdapter: RuleAdapter = {
  id: "antigravity",
  displayName: "Antigravity",
  relativePath: ".agent/rules/megaman-core.md",
  render(canonicalContent: string, hash: string): string {
    const body = normalizeLineEndings(canonicalContent).trimEnd();
    return `${body}\n\n${formatSha256Footer(hash)}\n`;
  },
};
