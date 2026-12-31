import { describe, expect, it, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { collectGitState, truncateDiffStat } from "../../src/handoff/git-collector.js";
import {
  loadLatestCheckpoint,
  saveCheckpoint,
} from "../../src/handoff/checkpoint-store.js";
import {
  estimateTokens,
  formatResumeBrief,
  registerHandoffTools,
} from "../../src/mcp/tools/handoff-tools.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "megaman-handoff-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("git-collector", () => {
  it("collects git state from a git repository", async () => {
    const state = await collectGitState(process.cwd());
    expect(state.isGitRepo).toBe(true);
    expect(state.branch).toBeTruthy();
    expect(state.recentCommits.length).toBeLessThanOrEqual(5);
  });

  it("falls back gracefully in a non-git directory", async () => {
    const dir = await makeTempDir();
    const state = await collectGitState(dir);
    expect(state).toEqual({
      isGitRepo: false,
      branch: null,
      status: [],
      recentCommits: [],
      diffStat: "",
    });
  });

  it("truncates long diff --stat output", () => {
    const longDiff = "a".repeat(1200);
    const truncated = truncateDiffStat(longDiff, 200);
    expect(truncated.length).toBeLessThanOrEqual(200);
    expect(truncated).toContain("... (truncated)");
  });
});

describe("checkpoint-store", () => {
  it("returns null when no checkpoints exist", async () => {
    const dir = await makeTempDir();
    const latest = await loadLatestCheckpoint(dir);
    expect(latest).toBeNull();
  });

  it("saves YAML frontmatter Markdown with wikilinks and loads the latest", async () => {
    const dir = await makeTempDir();
    const git = {
      isGitRepo: true,
      branch: "feat/handoff",
      status: ["M src/index.ts"],
      recentCommits: ["abc1234 init"],
      diffStat: " src/index.ts | 2 +-",
    };

    await saveCheckpoint(
      {
        summary: "First checkpoint",
        nextSteps: ["Step A"],
        git,
        now: new Date("2026-12-04T10:00:00.000Z"),
      },
      dir,
    );

    const second = await saveCheckpoint(
      {
        summary: "Second checkpoint",
        nextSteps: ["Step B", "Step C"],
        relatedDocs: ["AGENT_STYLE.md"],
        git,
        now: new Date("2026-12-04T11:00:00.000Z"),
      },
      dir,
    );

    expect(second.filePath).toContain(path.join(".megaman", "sessions"));
    expect(second.markdown).toContain("---\n");
    expect(second.markdown).not.toContain("[[BOOT]]");
    expect(second.markdown).toContain("[[AGENT_STYLE]]");

    const latest = await loadLatestCheckpoint(dir);
    expect(latest).not.toBeNull();
    expect(latest?.metadata.summary).toBe("Second checkpoint");
    expect(latest?.metadata.branch).toBe("feat/handoff");
    expect(latest?.metadata.nextSteps).toEqual(["Step B", "Step C"]);
    expect(latest?.metadata.wikilinks).toContain("[[AGENT_STYLE]]");
  });
});

describe("handoff-tools", () => {
  it("bounds the resume brief to 1200 UTF-16 units and treats token count as an estimate", () => {
    const brief = formatResumeBrief({
      filePath: "/tmp/test.md",
      metadata: {
        id: "handoff-2026-12-04T15-50-12-000Z",
        createdAt: "2026-12-04T15:50:12.000Z",
        branch: "main",
        isGitRepo: true,
        summary: "Long summary ".repeat(150),
        nextSteps: ["Step 1", "Step 2", "Step 3"],
        wikilinks: ["[[BOOT]]", "[[CHANGELOG]]"],
      },
      body: "",
    });

    expect(brief.length).toBeLessThanOrEqual(1200);
    expect(estimateTokens(brief)).toBe(Math.ceil(brief.length / 4));
  });

  it("registers create_handoff and resume_latest_handoff on McpServer", () => {
    const server = new McpServer({ name: "test-server", version: "0.0.1" });
    expect(() => registerHandoffTools(server)).not.toThrow();
  });
});
