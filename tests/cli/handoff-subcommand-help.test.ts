import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { collectMock, saveMock, loadMock } = vi.hoisted(() => ({
  collectMock: vi.fn(async () => ({ isGitRepo: false, branch: "main", status: [], recentCommits: [], diffStat: "" })),
  saveMock: vi.fn(async () => ({ id: "fixture", filePath: "fixture.md" })),
  loadMock: vi.fn(async () => ({ metadata: { id: "fixture", branch: "main", summary: "Synthetic checkpoint" } })),
}));
vi.mock("../../src/handoff/git-collector.js", () => ({ collectGitState: collectMock }));
vi.mock("../../src/handoff/checkpoint-store.js", () => ({
  saveCheckpoint: saveMock,
  loadLatestCheckpoint: loadMock,
}));
import { runCli } from "../../src/cli.js";

let cwd: string;
beforeEach(() => {
  cwd = mkdtempSync(path.join(tmpdir(), "megaman-handoff-subcommand-help-"));
  vi.clearAllMocks();
});
afterEach(() => rmSync(cwd, { recursive: true, force: true }));

describe("handoff subcommand help", () => {
  it.each([
    ["create", "--help"], ["create", "-h"],
    ["resume", "--help"], ["resume", "-h"],
  ])("shows handoff %s %s before reading or writing a checkpoint", async (sub, flag) => {
    const output: string[] = [];
    const code = await runCli(["handoff", sub, flag], { cwd, stdout: line => output.push(line) });
    expect(collectMock).not.toHaveBeenCalled();
    expect(saveMock).not.toHaveBeenCalled();
    expect(loadMock).not.toHaveBeenCalled();
    expect(code).toBe(0);
    expect(output.join("\n")).toContain("Usage: megaman handoff");
    expect(readdirSync(cwd)).toEqual([]);
  });

  it.each(["An ordinary summary", "--help", "-h"])("preserves an explicit summary: %s", async (summary) => {
    expect(await runCli(["handoff", "create", "--summary", summary], { cwd, stdout: () => {} })).toBe(0);
    expect(collectMock).toHaveBeenCalledOnce();
    expect(saveMock).toHaveBeenCalledWith(expect.objectContaining({ summary }), cwd);
    expect(loadMock).not.toHaveBeenCalled();
  });

  it.each([["handoff"], ["handoff", "resume"]])("preserves bare/resume: %j", async (...command) => {
    // Vitest expands a row into separate arguments.
    const output: string[] = [];
    expect(await runCli(command, { cwd, stdout: line => output.push(line) })).toBe(0);
    expect(loadMock).toHaveBeenCalledOnce();
    expect(saveMock).not.toHaveBeenCalled();
    expect(output.join("\n")).toContain("Synthetic checkpoint");
  });
});
