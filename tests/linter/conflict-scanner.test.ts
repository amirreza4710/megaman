// tests/linter/conflict-scanner.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  extractDirectives,
  CONFLICT_SCAN_LIMITS,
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

  it("rejects a quadratic pair workload before enumerating pairs", () => {
    const count = Math.floor(Math.sqrt(CONFLICT_SCAN_LIMITS.maxPairs)) + 1;
    expect(() => scanRuleConflicts([
      { file: "a.md", content: "- Always run synthetic tests.\n".repeat(count) },
      { file: "b.md", content: "- Never run synthetic tests.\n".repeat(count) },
    ])).toThrowError(/E_RESOURCE_LIMIT/);
  });

  it("rejects oversized rule source content", () => {
    expect(() => scanRuleConflicts([{ file: "a.md", content: "x".repeat(CONFLICT_SCAN_LIMITS.maxFileBytes + 1) }])).toThrowError(/E_RESOURCE_LIMIT/);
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

  it("scans nested rule files and ignores node_modules and generated targets", () => {
    mkdirSync(path.join(tempDir, ".cursor", "rules"), { recursive: true });
    mkdirSync(path.join(tempDir, "node_modules", "pkg"), { recursive: true });

    writeFileSync(
      path.join(tempDir, "BOOT.md"),
      "- Always run unit tests before committing.\n",
      "utf8",
    );
    writeFileSync(
      path.join(tempDir, ".cursor", "rules", "custom.md"),
      "- Never run unit tests before committing.\n",
      "utf8",
    );
    // Generated target should be excluded to avoid double-reporting
    writeFileSync(
      path.join(tempDir, ".cursor", "rules", "megaman.mdc"),
      "- Never run unit tests before committing.\n",
      "utf8",
    );
    // Generated adapter targets (Claude + Antigravity copies of BOOT.md)
    // must also be excluded, or the same conflict is reported 3 times.
    writeFileSync(
      path.join(tempDir, "CLAUDE.md"),
      "- Always run unit tests before committing.\n",
      "utf8",
    );
    mkdirSync(path.join(tempDir, ".agent", "rules"), { recursive: true });
    writeFileSync(
      path.join(tempDir, ".agent", "rules", "megaman-core.md"),
      "- Always run unit tests before committing.\n",
      "utf8",
    );
    // node_modules should be ignored
    writeFileSync(
      path.join(tempDir, "node_modules", "pkg", "README.md"),
      "- Never run unit tests before committing.\n",
      "utf8",
    );

    const conflicts = scanWorkspaceConflicts(tempDir);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].ruleA.file).toBe(".cursor/rules/custom.md");
    expect(conflicts[0].ruleB.file).toBe("BOOT.md");
    expect(conflicts[0].recommendation?.keep).toBe("B");
  });

  it("detects Persian همیشه/هرگز conflicts and ignores unrelated Persian rules", () => {
    const conflicts = scanRuleConflicts([
      {
        file: "BOOT.md",
        content: "- همیشه پیش از کامیت تست های واحد را اجرا کنید.\n",
      },
      {
        file: "AGENTS.md",
        content: "- هرگز پیش از کامیت تست های واحد را اجرا نکنید.\n",
      },
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].opposingPair).toEqual(["همیشه", "هرگز"]);

    const unrelated = scanRuleConflicts([
      {
        file: "BOOT.md",
        content: "- همیشه کاربر را مهندس جان خطاب کنید.\n",
      },
      {
        file: "AGENTS.md",
        content: "- هرگز کلیدهای محرمانه دیتابیس را در مخزن ذخیره نکنید.\n",
      },
    ]);
    expect(unrelated).toHaveLength(0);
  });

  it("detects paraphrased conflicts without false positives", () => {
    const asyncConflict = scanRuleConflicts([
      { file: "BOOT.md", content: "- Use async/await everywhere." },
      { file: "AGENTS.md", content: "- Avoid async, use synchronous calls." },
    ]);
    expect(asyncConflict).toHaveLength(1);

    const pnpmConflict = scanRuleConflicts([
      { file: "BOOT.md", content: "- Always use pnpm." },
      { file: "AGENTS.md", content: "- Never use pnpm, use npm." },
    ]);
    expect(pnpmConflict).toHaveLength(1);

    const falsePositiveGuard = scanRuleConflicts([
      { file: "BOOT.md", content: "- Always use TypeScript for backend services." },
      { file: "AGENTS.md", content: "- Never use inline styles for React components." },
    ]);
    expect(falsePositiveGuard).toHaveLength(0);
  });

  it("finds concept matches even when similarityThreshold is passed explicitly", () => {
    const docs = [
      { file: "BOOT.md", content: "- Use async/await everywhere." },
      { file: "AGENTS.md", content: "- Avoid async, use synchronous calls." },
    ];
    // Same value as the default (0.45) must behave the same passed or not:
    // the pair scores 0.333, below the threshold, and is only found via the
    // concept gate. A stricter explicit threshold must not disable it either.
    expect(scanRuleConflicts(docs, { similarityThreshold: 0.45 })).toHaveLength(1);
    expect(scanRuleConflicts(docs, { similarityThreshold: 0.8 })).toHaveLength(1);

    const falsePositiveGuard = scanRuleConflicts(
      [
        { file: "BOOT.md", content: "- Always use TypeScript for backend services." },
        { file: "AGENTS.md", content: "- Never use inline styles for React components." },
      ],
      { similarityThreshold: 0.45 },
    );
    expect(falsePositiveGuard).toHaveLength(0);
  });

  it("provides recommendation (BOOT.md authority, else newest file) and fix guidance", () => {
    const fileOld = path.join(tempDir, "OLD_RULES.md");
    const fileNew = path.join(tempDir, "NEW_RULES.md");
    writeFileSync(fileOld, "- Always enable strict mode in tsconfig.\n", "utf8");
    writeFileSync(fileNew, "- Never enable strict mode in tsconfig.\n", "utf8");

    const now = Date.now() / 1000;
    utimesSync(fileOld, now - 1000, now - 1000);
    utimesSync(fileNew, now, now);

    const conflicts = scanWorkspaceConflicts(tempDir);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].recommendation?.keep).toBe("A");
    expect(conflicts[0].recommendation?.reason).toContain("NEW_RULES.md");

    const report = formatConflictReport(conflicts);
    expect(report).toContain("Keep: NEW_RULES.md:1");
    expect(report).toContain("Fix: Delete OLD_RULES.md:1, keep NEW_RULES.md:1.");
  });

  it("preserves DirectiveEntry shape and negative-before-positive phrase precedence", () => {
    const directives = extractDirectives(
      "RULES.md",
      [
        "- You must not disable strict schema validation.",
        "- You must enable strict schema validation.",
        "- Do not use global mutable state.",
      ].join("\n"),
    );

    expect(directives).toHaveLength(3);
    expect(Object.keys(directives[0]).sort()).toEqual([
      "file",
      "keyword",
      "line",
      "polarity",
      "subjectTokens",
      "text",
    ]);
    expect(directives[0].polarity).toBe("negative");
    expect(directives[0].keyword).toBe("must not");
    expect(directives[1].polarity).toBe("positive");
    expect(directives[1].keyword).toBe("must");
    expect(directives[2].polarity).toBe("negative");
    expect(directives[2].keyword).toBe("do not use");
  });

  it("preserves ruleA/ruleB order, conflict IDs, and tie-breaking across multiple groups", () => {
    const conflicts = scanRuleConflicts([
      {
        file: "FIRST.md",
        content: [
          "- Never cache credentials in local storage.",
          "- Disable telemetry uploads during offline runs.",
        ].join("\n"),
      },
      {
        file: "SECOND.md",
        content: [
          "- Always cache credentials in local storage.",
          "- Enable telemetry uploads during offline runs.",
        ].join("\n"),
      },
    ]);

    expect(conflicts).toHaveLength(2);
    expect(conflicts[0].id).toBe("conflict-1");
    expect(conflicts[0].opposingPair).toEqual(["never", "always"]);
    expect(conflicts[0].ruleA.file).toBe("FIRST.md");
    expect(conflicts[0].ruleB.file).toBe("SECOND.md");
    expect(conflicts[0].similarity).toBe(1);

    expect(conflicts[1].id).toBe("conflict-2");
    expect(conflicts[1].opposingPair).toEqual(["disable", "enable"]);
    expect(conflicts[1].ruleA.file).toBe("FIRST.md");
    expect(conflicts[1].ruleB.file).toBe("SECOND.md");
    expect(conflicts[1].similarity).toBe(1);
  });
});
