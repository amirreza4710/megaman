import { describe, expect, it } from "vitest";
import { runCli } from "../../src/cli.js";

describe("CLI help", () => {
  it("shows beginner guidance when no command is provided", async () => {
    const output: string[] = [];
    const code = await runCli([], { cwd: process.cwd(), stdout: (message) => output.push(message) });

    expect(code).toBe(0);
    expect(output.join("\n")).toContain("Usage: megaman <command> [options]");
    expect(output.join("\n")).toContain("اگر تازه شروع کرده‌اید");
    expect(output.join("\n")).toContain("megaman ui --port 4711");
    expect(output.join("\n")).toContain("megaman-codegraph-index --help");
    expect(output.join("\n")).toContain("22.13+");
  });

  it.each(["help", "--help", "-h"])("supports %s", async (argument) => {
    const output: string[] = [];
    const code = await runCli([argument], { cwd: process.cwd(), stdout: (message) => output.push(message) });

    expect(code).toBe(0);
    expect(output.join("\n")).toContain("فرمان‌ها:");
    expect(output.join("\n")).toContain("megaman handoff create");
  });
});
