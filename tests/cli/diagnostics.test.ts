import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCli } from "../../src/cli.js";

const ownVersion = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;
let cwd: string;
beforeEach(() => {
  cwd = mkdtempSync(path.join(tmpdir(), "megaman-cli-diagnostics-"));
  writeFileSync(path.join(cwd, "package.json"), '{"name":"fixture-project","version":"9.9.9"}\n');
});
afterEach(() => { rmSync(cwd, { recursive: true, force: true }); });

describe("CLI diagnostics", () => {
  it.each(["--version", "-v"])("prints the installed package version for %s", async (argument) => {
    const output: string[] = [];
    const code = await runCli([argument], { cwd, stdout: (line) => output.push(line) });
    expect(code).toBe(0);
    expect(output).toEqual([ownVersion]);
    expect(readdirSync(cwd)).toEqual(["package.json"]);
  });

  it("rejects an unknown top-level command rather than reporting success", async () => {
    const output: string[] = [];
    const code = await runCli(["versoin"], { cwd, stdout: (line) => output.push(line) });
    expect(code).toBe(1);
    expect(output.join("\n")).toContain("ERROR: unknown command");
    expect(output.join("\n")).toContain("Usage: megaman");
    expect(readdirSync(cwd)).toEqual(["package.json"]);
  });

  it.each(["--help", "-h"])("displays index help without indexing for %s", async (argument) => {
    const note = "# Project notes\n\nOrdinary index example.\n";
    writeFileSync(path.join(cwd, "README.md"), note);
    const output: string[] = [];
    const code = await runCli(["index", argument], { cwd, stdout: (line) => output.push(line) });
    expect(code).toBe(0);
    expect(output.join("\n")).toContain("Usage: megaman <command> [options]");
    expect(readdirSync(cwd).sort()).toEqual(["README.md", "package.json"]);
    expect(readFileSync(path.join(cwd, "README.md"), "utf8")).toBe(note);
  });

  it.each([
    ["lint", "--help"], ["lint", "-h"],
    ["doctor", "--help"], ["doctor", "-h"],
  ])("displays %s %s help before workspace diagnostics", async (command, argument) => {
    const output: string[] = [];
    const code = await runCli([command, argument], { cwd, stdout: (line) => output.push(line) });
    expect(code).toBe(0);
    expect(output.join("\n")).toContain("Usage: megaman <command> [options]");
    expect(readdirSync(cwd)).toEqual(["package.json"]);
  });

  it("keeps plain lint and uninitialized doctor behavior unchanged", async () => {
    const lint: string[] = [];
    expect(await runCli(["lint"], { cwd, stdout: (line) => lint.push(line) })).toBe(0);
    expect(lint).toEqual(["CLEAN: 0 rule conflicts detected."]);
    const doctor: string[] = [];
    expect(await runCli(["doctor"], { cwd, stdout: (line) => doctor.push(line) })).toBe(1);
    expect(doctor.join("\n")).toContain("Canonical rule source BOOT.md not found");
    expect(readdirSync(cwd)).toEqual(["package.json"]);
  });

  it("still indexes Markdown for the plain index command", async () => {
    writeFileSync(path.join(cwd, "README.md"), "# Project notes\n\nOrdinary index example.\n");
    const output: string[] = [];
    const code = await runCli(["index"], { cwd, stdout: (line) => output.push(line) });
    expect(code).toBe(0);
    expect(output).toEqual(["Indexed 1 updated, 0 removed."]);
    expect(readFileSync(path.join(cwd, ".megaman", "vectors", "index.json"), "utf8")).toContain("README.md");
  });

  it("identifies missing and drifted targets without editing workspace files", async () => {
    const boot = "# Project rules\n- Use tests.\n";
    const handwritten = "# Local style notes\n";
    writeFileSync(path.join(cwd, "BOOT.md"), boot);
    writeFileSync(path.join(cwd, "CLAUDE.md"), handwritten);
    const output: string[] = [];
    const code = await runCli(["doctor"], { cwd, stdout: (line) => output.push(line) });
    expect(code).toBe(1);
    expect(output).toEqual([
      "DRIFT: 5 out-of-sync file(s).",
      "missing: .cursor/rules/megaman.mdc",
      "drifted: CLAUDE.md",
      "missing: .windsurfrules",
      "missing: .github/copilot-instructions.md",
      "missing: .agent/rules/megaman-core.md",
    ]);
    expect(readdirSync(cwd).sort()).toEqual(["BOOT.md", "CLAUDE.md", "package.json"]);
    expect(readFileSync(path.join(cwd, "BOOT.md"), "utf8")).toBe(boot);
    expect(readFileSync(path.join(cwd, "CLAUDE.md"), "utf8")).toBe(handwritten);
  });

  it("keeps healthy output unchanged after ordinary sync", async () => {
    writeFileSync(path.join(cwd, "BOOT.md"), "# Project rules\n- Use tests.\n");
    expect(await runCli(["sync"], { cwd, stdout: () => {} })).toBe(0);
    const output: string[] = [];
    expect(await runCli(["doctor"], { cwd, stdout: (line) => output.push(line) })).toBe(0);
    expect(output).toEqual(["HEALTHY: all rule targets are in sync."]);
  });

  it("preserves successful help and advertises version discovery", async () => {
    const output: string[] = [];
    expect(await runCli(["--help"], { cwd, stdout: (line) => output.push(line) })).toBe(0);
    expect(output.join("\n")).toContain("Usage: megaman");
    expect(output.join("\n")).toContain("--version");
    expect(readdirSync(cwd)).toEqual(["package.json"]);
  });
});
