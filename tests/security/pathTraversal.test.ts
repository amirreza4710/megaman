import { describe, it, expect } from "vitest";
import { validateDocName, validateNotePath } from "../../src/security/pathValidator.js";
import { SecurityError } from "../../src/security/errors.js";

describe("Path Traversal (AC-01..04)", () => {
  it("AC-01 rejects ../ traversal", () => {
    expect(() => validateDocName("../../../etc/passwd"))
      .toThrowError(SecurityError);
  });
  it("AC-02 rejects absolute path", () => {
    expect(() => validateDocName("/etc/shadow"))
      .toThrowError(/E_PATH_FORBIDDEN|E_INPUT_INVALID/);
  });
  it("AC-03 rejects URL-encoded traversal", () => {
    expect(() => validateDocName("..%2f..%2fetc%2fpasswd"))
      .toThrowError(/E_PATH_FORBIDDEN|E_INPUT_INVALID/);
  });
  it("AC-04 rejects null byte", () => {
    expect(() => validateDocName("BOOT.md\x00../../.env"))
      .toThrowError(/E_INPUT_INVALID/);
  });

  it("rejects null bytes and traversal in RAG note paths", () => {
    expect(() => validateNotePath("BOOT.md\x00")).toThrowError(/E_INPUT_INVALID/);
    expect(() => validateNotePath("..\\secret.md")).toThrowError(/E_PATH_FORBIDDEN/);
    expect(validateNotePath("notes/architecture.md")).toBe("notes/architecture.md");
  });
});
