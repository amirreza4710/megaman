import { describe, expect, it } from "vitest";
import { formatResumeBrief } from "../../src/mcp/tools/handoff-tools.js";
import type { LoadedCheckpoint } from "../../src/handoff/checkpoint-store.js";

const checkpoint = (summary: string): LoadedCheckpoint => ({
  filePath: "handoff-fixture.md",
  body: "",
  metadata: {
    id: "handoff-fixture",
    createdAt: "2026-12-30T08:00:00.000Z",
    branch: "main",
    isGitRepo: true,
    changedFilesCount: 2,
    summary,
    nextSteps: ["NEXT-ITEM: review currency unit tests.", "Review sample docs."],
    failingTests: ["FAILING-ITEM: currency rounding remains unresolved."],
    openTodos: ["TODO-ITEM: update sample receipt view."],
    wikilinks: ["[[README]]"],
  },
});

describe("resume brief budget", () => {
  it("retains each ordinary nonempty section even when the summary fills the budget", () => {
    const c = checkpoint("Implemented ordinary sample storefront improvements. ".repeat(25).slice(0, 1000));
    const brief = formatResumeBrief(c);
    expect(brief.length).toBeLessThanOrEqual(1200);
    for (const marker of ["Changed: 2 file(s)", "Summary:", "NEXT-ITEM", "FAILING-ITEM", "TODO-ITEM", "[[README]]"]) {
      expect(brief).toContain(marker);
    }
    expect(brief).toContain("truncated");
  });

  it("keeps meaningful starts of long lists and valid UTF-16 when the budget is shared", () => {
    const c = checkpoint("خلاصهٔ کار: " + "آزمایش نرم‌افزار 🧪 ".repeat(65));
    c.metadata.nextSteps = ["NEXT-ITEM: " + "🧪".repeat(140), "Other ordinary step"];
    c.metadata.failingTests = ["FAILING-ITEM: " + "🧪".repeat(140)];
    c.metadata.openTodos = ["TODO-ITEM: " + "🧪".repeat(140)];
    c.metadata.wikilinks = ["[[README]]", "[[Architecture]]"];
    const brief = formatResumeBrief(c);
    expect(brief.length).toBeLessThanOrEqual(1200);
    for (const marker of ["Changed: 2 file(s)", "Summary:", "NEXT-ITEM", "FAILING-ITEM", "TODO-ITEM", "[[README]]"]) {
      expect(brief).toContain(marker);
    }
    expect(brief).toContain("truncated");
    expect(brief).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
  });

  it("keeps stale and changed-count metadata when a branch label is long", () => {
    const c = checkpoint("Ordinary project summary. ".repeat(40));
    c.metadata.branch = "feature/" + "a".repeat(220) + "/" + "b".repeat(220);
    c.metadata.headSha = "1234567";
    const brief = formatResumeBrief(c, { branch: "main", recentCommits: ["7654321 Next commit"], status: [" M file.ts"] }, new Date("2026-12-31T08:00:00.000Z"));
    expect(brief.length).toBeLessThanOrEqual(1200);
    for (const marker of ["STALE", "Handoff:", "Time:", "Branch:", "Changed: 1 file(s)", "Summary:", "NEXT-ITEM", "FAILING-ITEM", "TODO-ITEM", "[[README]]"]) {
      expect(brief).toContain(marker);
    }
    expect(brief).toContain("truncated");
  });

  it("keeps the exact ordinary short rendering", () => {
    const brief = formatResumeBrief(checkpoint("Small summary."));
    expect(brief).toBe([
      "Handoff: handoff-fixture", "Time: 2026-12-30T08:00:00.000Z | Branch: main | Changed: 2 file(s)",
      "Summary: Small summary.", "Next:", "- NEXT-ITEM: review currency unit tests.", "- Review sample docs.",
      "Failing tests:", "- FAILING-ITEM: currency rounding remains unresolved.",
      "Open todos:", "- TODO-ITEM: update sample receipt view.", "Refs: [[README]]",
    ].join("\n"));
  });
});
