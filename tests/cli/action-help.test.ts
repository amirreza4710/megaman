import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { startUiMock, selfUpdateMock } = vi.hoisted(() => ({
  startUiMock: vi.fn(),
  selfUpdateMock: vi.fn(() => 0),
}));
vi.mock("../../src/webui/server/index.js", () => ({
  startSecureWebUiServer: startUiMock,
}));
vi.mock("../../src/cli/update-checker.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../src/cli/update-checker.js")>(),
  runSelfUpdate: selfUpdateMock,
}));

import { runCli } from "../../src/cli.js";

let cwd: string;
beforeEach(() => {
  cwd = mkdtempSync(path.join(tmpdir(), "megaman-cli-action-help-"));
  vi.clearAllMocks();
  // If the CLI wrongly dispatches UI, do not start any real listener.
  startUiMock.mockRejectedValue(new Error("Unexpected UI startup"));
});
afterEach(() => {
  rmSync(cwd, { recursive: true, force: true });
});

describe("CLI help for action commands", () => {
  it.each([
    ["ui", "--help"], ["ui", "-h"],
    ["update", "--help"], ["update", "-h"],
  ])("shows %s %s without starting or updating anything", async (command, flag) => {
    const output: string[] = [];
    const code = await runCli([command, flag], { cwd, stdout: line => output.push(line) });
    expect(startUiMock).not.toHaveBeenCalled();
    expect(selfUpdateMock).not.toHaveBeenCalled();
    expect(code).toBe(0);
    expect(output.join("\n")).toContain("Usage: megaman <command> [options]");
    expect(readdirSync(cwd)).toEqual([]);
  });

  it("still dispatches the explicit update command to the updater", async () => {
    expect(await runCli(["update"], { cwd, stdout: () => {} })).toBe(0);
    expect(selfUpdateMock).toHaveBeenCalledTimes(1);
    expect(startUiMock).not.toHaveBeenCalled();
  });
});
