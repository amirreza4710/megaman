import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";

describe("Elevation of Privilege (AC-19..20)", () => {
  const scriptPath = "scripts/sync-megaman.ps1";
  const hasScript = existsSync(scriptPath);

  it.skipIf(!hasScript)("AC-19 PowerShell script has no Invoke-Expression", () => {
    const content = readFileSync(scriptPath, "utf8");
    expect(content).not.toMatch(/\bInvoke-Expression\b/i);
    expect(content).not.toMatch(/\biex\b/i);
  });
  it.skipIf(!hasScript)("AC-20 PowerShell script has no Add-Type", () => {
    const content = readFileSync(scriptPath, "utf8");
    expect(content).not.toMatch(/\bAdd-Type\b/i);
  });
});
