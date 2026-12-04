// tests/linter/conflict-scanner.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  scanRuleConflicts,
  scanWorkspaceConflicts,
  formatConflictReport,
  jaccardSimilarity,
} from "../../src/linter/conflict-scanner.js";

describe("conflict-scanner", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "megaman-linter-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("detects opposing directive keywords with high similarity", () => {
    const conflicts = scanRuleConflicts([
      {
        file: "BOOT.md",
        content: "- Always run unit tests before committing changes to main.",
      },
      {
        file: "AGENT_STYLE.md",
        content: "- Never run unit tests before committing changes to main.",
      },
    ]);

    expect(conflicts.length).toBe(1);
    expect(conflicts[0].severity).toBe("high");
    expect(conflicts[0].opposingPair).toEqual(["always", "never"]);
    expect(conflicts[0].similarity).toBeGreaterThanOrEqual(0.7);
  });

  it("ignores opposing keywords on unrelated topics", () => {
    const conflicts = scanRuleConflicts([
      {
        file: "BOOT.md",
        content: "- Always address the user as Megaman.",
      },
      {
        file: "AGENT_STYLE.md",
        content: "- Never commit database credentials or API tokens.",
      },
    ]);

    expect(conflicts).toHaveLength(0);
  });

  it("scans markdown files in a workspace directory", () => {
    writeFileSync(
      path.join(tempDir, "RULES_A.md"),
      "- Enable strict TypeScript checking in CI pipeline.\n",
      "utf8",
    );
    writeFileSync(
      path.join(tempDir, "RULES_B.md"),
      "- Disable strict TypeScript checking in CI pipeline.\n",
      "utf8",
    );

    const conflicts = scanWorkspaceConflicts(tempDir);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].opposingPair).toEqual(["enable", "disable"]);

    const report = formatConflictReport(conflicts);
    expect(report).toContain("Detected 1 rule conflict(s):");
    expect(report).toContain("RULES_A.md:1");
    expect(report).toContain("RULES_B.md:1");
  });

  it("computes jaccard similarity accurately", () => {
    expect(jaccardSimilarity(["a", "b", "c"], ["a", "b", "c"])).toBe(1);
    expect(jaccardSimilarity(["a", "b"], ["c", "d"])).toBe(0);
    expect(jaccardSimilarity([], ["a"])).toBe(0);
  });
});
