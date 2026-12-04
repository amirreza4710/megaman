import { formatSha256Footer, normalizeLineEndings } from "../hash.js";
import type { RuleAdapter } from "../types.js";

export const copilotAdapter: RuleAdapter = {
  id: "copilot",
  displayName: "VS Code Copilot",
  relativePath: ".github/copilot-instructions.md",
  render(canonicalContent: string, hash: string): string {
    const body = normalizeLineEndings(canonicalContent).trimEnd();
    return `${body}\n\n${formatSha256Footer(hash)}\n`;
  },
};
