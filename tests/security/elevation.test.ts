import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

describe("Elevation of Privilege (AC-19..20)", () => {
  // Resolve from this test, not from the process working directory.
  // A missing script is a test failure, never a skipped security gate.
  const scriptPath = new URL("../../sync-megaman.ps1", import.meta.url);

  it("AC-19 PowerShell script has no Invoke-Expression", () => {
    const content = readFileSync(scriptPath, "utf8");
    expect(content).not.toMatch(/\bInvoke-Expression\b/i);
    expect(content).not.toMatch(/\biex\b/i);
  });
  it("AC-20 PowerShell script has no Add-Type", () => {
    const content = readFileSync(scriptPath, "utf8");
    expect(content).not.toMatch(/\bAdd-Type\b/i);
  });
});
