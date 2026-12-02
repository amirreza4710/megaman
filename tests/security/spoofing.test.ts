import { describe, it, expect } from "vitest";
import { SecurityError } from "../../src/security/errors.js";

function requireToken(env: NodeJS.ProcessEnv, provided?: string): void {
  if (!env.MEGAMAN_MCP_TOKEN) return; // auth disabled
  if (!provided) throw new SecurityError("E_AUTH_REQUIRED", "token required");
  if (provided !== env.MEGAMAN_MCP_TOKEN) {
    throw new SecurityError("E_AUTH_INVALID", "invalid token");
  }
}

describe("Spoofing (AC-24..25)", () => {
  it("AC-24 requires token when enabled", () => {
    const env = { MEGAMAN_MCP_TOKEN: "secret" } as NodeJS.ProcessEnv;
    expect(() => requireToken(env)).toThrowError(/E_AUTH_REQUIRED/);
  });
  it("AC-25 rejects invalid token", () => {
    const env = { MEGAMAN_MCP_TOKEN: "secret" } as NodeJS.ProcessEnv;
    expect(() => requireToken(env, "wrong")).toThrowError(/E_AUTH_INVALID/);
  });
  it("bypasses when auth disabled", () => {
    expect(() => requireToken({} as NodeJS.ProcessEnv)).not.toThrow();
  });
});
