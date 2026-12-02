import { describe, it, expect } from "vitest";
import { isSecretFile, assertNotSecret } from "../../src/security/secretBlocker.js";
import { redact } from "../../src/security/logger.js";

describe("Secrets (AC-05..07)", () => {
  it("AC-05 blocks .env", () => {
    expect(isSecretFile(".env")).toBe(true);
    expect(() => assertNotSecret(".env")).toThrowError(/E_SECRET_BLOCKED/);
  });
  it("AC-06 blocks *.pem and *.key", () => {
    expect(isSecretFile("server.pem")).toBe(true);
    expect(isSecretFile("id_rsa.key")).toBe(true);
    expect(() => assertNotSecret("server.pem")).toThrowError(/E_SECRET_BLOCKED/);
  });
  it("AC-07 redacts tokens in logs", () => {
    expect(redact("Bearer ghp_abcdefghij1234567890XYZ")).toContain("[REDACTED]");
    expect(redact("token=ghp_abcdefghij1234567890XYZ")).not.toContain("ghp_");
    expect(redact("key=sk-1234567890ABCDEFGHIJ")).not.toContain("sk-");
  });
});
