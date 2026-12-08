import { execSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../../src/cli.js";
import { saveCheckpoint } from "../../src/handoff/checkpoint-store.js";
import { formatResumeBrief } from "../../src/mcp/tools/handoff-tools.js";
import { indexWorkspace } from "../../src/rag/indexer.js";
import { VectorStore } from "../../src/rag/vectorStore.js";

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("Phase 1: Auto-handoff, Stale Resume, and Fresh Index", () => {
  it("megaman doctor --pre-exit exits 1 when tracked files changed and no handoff in last 24h", async () => {
    const repo = makeTempDir("megaman-doctor-");
    execSync("git init", { cwd: repo, stdio: "ignore" });
    execSync('git config user.email "test@example.com"', { cwd: repo, stdio: "ignore" });
    execSync('git config user.name "Test"', { cwd: repo, stdio: "ignore" });
    writeFileSync(path.join(repo, "file.txt"), "v1\n", "utf8");
    execSync("git add file.txt && git commit -m init", { cwd: repo, stdio: "ignore" });
    writeFileSync(path.join(repo, "file.txt"), "v2\n", "utf8");

    const logs: string[] = [];
    const code = await runCli(["doctor", "--pre-exit"], { cwd: repo, stdout: (m) => logs.push(m) });
    expect(code).toBe(1);
    expect(logs.join("\n")).toContain("WARNING:");
  });

  it("formatResumeBrief shows STALE warning on a 7-day-old handoff on another branch", async () => {
    const dir = makeTempDir("megaman-stale-");
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const saved = await saveCheckpoint(
      {
        summary: "Old work",
        git: { isGitRepo: true, branch: "feat/old", status: [], recentCommits: ["aaa1111 init"], diffStat: "" },
        now: sevenDaysAgo,
      },
      dir,
    );

    const brief = formatResumeBrief(
      { filePath: saved.filePath, metadata: saved.metadata, markdown: saved.markdown },
      { branch: "main", recentCommits: ["bbb2222 latest"] },
    );
    expect(brief).toContain("STALE (7d old");
    expect(brief).toContain("branch feat/old -> main");
  });

  it("fresh index: incremental indexWorkspace picks up modified .md file content", async () => {
    const dir = makeTempDir("megaman-fresh-rag-");
    const notePath = path.join(dir, "notes.md");
    writeFileSync(notePath, "# Notes\nInitial alpha content.\n", "utf8");

    const store = new VectorStore(dir);
    await store.load();
    await indexWorkspace(dir, store);
    expect(JSON.stringify(store.search("ZEBRA_FRESH_TOKEN_99", 5))).not.toContain("ZEBRA_FRESH_TOKEN_99");

    writeFileSync(notePath, "# Notes\nUpdated ZEBRA_FRESH_TOKEN_99 content.\n", "utf8");
    await indexWorkspace(dir, store);
    const hits = store.search("ZEBRA_FRESH_TOKEN_99", 5);
    expect(JSON.stringify(hits)).toContain("ZEBRA_FRESH_TOKEN_99");
  });
});
