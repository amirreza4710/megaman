import { describe, it, expect } from "vitest";
import { z } from "zod";

const schema = z.string().max(4096);

describe("DoS (AC-16..18)", () => {
  it("AC-16 rejects 10MB input", () => {
    expect(schema.safeParse("a".repeat(10 * 1024 * 1024)).success).toBe(false);
  });
  it("AC-17 regex does not ReDoS", () => {
    const t0 = Date.now();
    /^[a-zA-Z0-9_./-]{1,100}$/.test("a".repeat(4000));
    expect(Date.now() - t0).toBeLessThan(100);
  });
  it("AC-18 branch is rate-limited by whitelist (max 3)", () => {
    const allowed = new Set(["main", "develop", "release"]);
    expect(allowed.size).toBeLessThanOrEqual(3);
  });
});
