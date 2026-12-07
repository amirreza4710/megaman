import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { saveCheckpoint } from "../src/handoff/checkpoint-store.js";
import { MegamanIndexStore } from "../src/rag/index-store.js";
import { resolveCanonicalSource, syncRules } from "../src/sync/sync-engine.js";

const tempDirs: string[] = [];

function makeTempProject(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("Island isolation (P0 leak prevention)", () => {
  it("Test 1 — sync isolation: syncRules in project without BOOT.md throws and creates no rule files", async () => {
    const projectA = makeTempProject("megaman-iso-a-");
    const projectB = makeTempProject("megaman-iso-b-");
    writeFileSync(path.join(projectA, "BOOT.md"), "# Project A\n", "utf8");

    await expect(syncRules({ cwd: projectB })).rejects.toThrow(/BOOT\.md not found/);

    expect(existsSync(path.join(projectB, ".cursor", "rules", "megaman.mdc"))).toBe(false);
    expect(existsSync(path.join(projectB, "CLAUDE.md"))).toBe(false);
  });

  it("Test 2 — doc-read isolation: resolveCanonicalSource without cwd BOOT.md throws instead of falling back to PACKAGE_ROOT", () => {
    const projectB = makeTempProject("megaman-doc-b-");
    expect(() => resolveCanonicalSource(projectB)).toThrow(/BOOT\.md not found/);
  });

  it("Test 3 — handoff isolation: handoff in A is not searchable in B and B handoff has no HANDOVER_SYSTEM_TRANSFER wikilink", async () => {
    const projectA = makeTempProject("megaman-handoff-a-");
    const projectB = makeTempProject("megaman-handoff-b-");
    const uniqueMarker = "UNIQUE_ISLAND_ALPHA_MARKER_9911";

    const mockGit = { isGitRepo: false, branch: null, status: [], recentCommits: [], diffStat: "" };

    await saveCheckpoint(
      {
        summary: `Session A ${uniqueMarker}`,
        git: mockGit,
      },
      projectA,
    );

    const bResult = await saveCheckpoint(
      {
        summary: "Session B clean",
        git: mockGit,
      },
      projectB,
    );

    const bContent = bResult.markdown;
    expect(bContent).not.toContain("HANDOVER_SYSTEM_TRANSFER");
    expect(bContent).not.toContain("[[BOOT]]");

    const storeB = new MegamanIndexStore(projectB);
    const hits = await storeB.search(uniqueMarker, 5);
    expect(hits).toHaveLength(0);
  });

  it("Test 4 — packaging isolation: npm pack --dry-run excludes personal docs", () => {
    const pkg = JSON.parse(readFileSync(path.resolve(process.cwd(), "package.json"), "utf8")) as {
      files: string[];
    };

    for (const forbidden of [
      "BOOT.md",
      "MEGA_RECORDS.md",
      "HANDOVER_SYSTEM_TRANSFER.md",
      "MCP_MEGA_PROMPT.md",
    ]) {
      expect(pkg.files).not.toContain(forbidden);
    }

    const dryRunOut = execSync("npm pack --dry-run --json", { encoding: "utf8" });
    const parsed = JSON.parse(dryRunOut) as Array<{ files: Array<{ path: string }> }>;
    const packedPaths = parsed[0]?.files.map((f) => f.path) ?? [];

    expect(packedPaths).not.toContain("BOOT.md");
    expect(packedPaths).not.toContain("MEGA_RECORDS.md");
    expect(packedPaths).not.toContain("HANDOVER_SYSTEM_TRANSFER.md");
    expect(packedPaths).not.toContain("MCP_MEGA_PROMPT.md");
    expect(packedPaths.some((p) => p.toLowerCase().includes("forooshyar"))).toBe(false);
  }, 30000);

  it("Test 5 — public docs guard: HANDOVER_SYSTEM_TRANSFER.md, ISLAND_TEMPLATE.md, and AGENT_STYLE.md contain no Forooshyar traces", () => {
    for (const docName of [
      "HANDOVER_SYSTEM_TRANSFER.md",
      "ISLAND_TEMPLATE.md",
      "AGENT_STYLE.md",
    ]) {
      const content = readFileSync(path.resolve(process.cwd(), docName), "utf8");
      expect(content.toLowerCase()).not.toContain("forooshyar");
      expect(content).not.toContain("فروشیار");
    }
  });
});
