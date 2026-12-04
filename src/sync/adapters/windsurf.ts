import { formatSha256Footer, normalizeLineEndings } from "../hash.js";
import type { RuleAdapter } from "../types.js";

export const windsurfAdapter: RuleAdapter = {
  id: "windsurf",
  displayName: "Windsurf",
  relativePath: ".windsurfrules",
  render(canonicalContent: string, hash: string): string {
    const body = normalizeLineEndings(canonicalContent).trimEnd();
    return `${body}\n\n${formatSha256Footer(hash)}\n`;
  },
};
