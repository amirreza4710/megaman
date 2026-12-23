import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { waitForPackage } from "../../.github/scripts/wait-for-published-package.mjs";

const meta = { name: "@amirreza4710/megaman-mcp", version: "0.3.0" };
const ok = (value: unknown) => ({ status: 0, stdout: JSON.stringify(value) });
const fail = (code: string) => ({ status: 1, stdout: JSON.stringify({ error: { code } }) });

function clock() {
  let time = 0;
  const pause = vi.fn(async (ms: number) => { time += ms; });
  return { pause, now: () => time, advance: (ms: number) => { time += ms; } };
}

describe("post-publish visibility gate", () => {
  it("survives the old 50s window and retries a delayed archive without publishing", async () => {
    const timer = clock();
    const execute = vi.fn()
      .mockReturnValueOnce(fail("ETARGET"))
      .mockReturnValueOnce(fail("E404"))
      .mockReturnValueOnce({ status: 1, stderr: "npm error code ECONNRESET" })
      .mockReturnValueOnce(fail("E404"))
      .mockReturnValueOnce(ok(meta))
      .mockReturnValueOnce(fail("E503"))
      .mockReturnValueOnce(ok([meta]));
    await waitForPackage(meta.version, "dest", { ...timer, execute });
    expect(timer.pause.mock.calls.flat()).toEqual([5000, 10000, 20000, 20000, 20000]);
    expect(execute.mock.calls.map(([args]) => args[0])).toEqual(["view", "view", "view", "view", "view", "pack", "pack"]);
    for (const [args, limit] of execute.mock.calls) {
      expect(args[1]).toBe(meta.name + "@" + meta.version);
      expect(args).toEqual(expect.arrayContaining(["--fetch-retries=0", "--fetch-timeout=" + limit, "--prefer-online", "--registry=https://registry.npmjs.org"]));
    }
  });

  it("charges CLI time and sleep to one deadline, including pack", async () => {
    const timer = clock();
    const execute = vi.fn(([stage]: string[], limit: number) => {
      expect(limit).toBe(Math.min(20_000, 240_000 - timer.now()));
      timer.advance(limit);
      return stage === "view" ? ok(meta) : { status: null, error: { code: "ETIMEDOUT" } };
    });
    await expect(waitForPackage(meta.version, "dest", { ...timer, execute })).rejects.toThrow(/pack.*deadline.*network/);
    expect(timer.now()).toBe(240_000);
    expect(execute.mock.calls.at(-1)![1]).toBeLessThan(20_000);
  });

  it("distinguishes missing versions from network failures", async () => {
    const timer = clock();
    await expect(waitForPackage(meta.version, "dest", { ...timer, execute: () => fail("E404") }))
      .rejects.toThrow(/view.*deadline.*not visible/);
    expect(timer.now()).toBe(240_000);
  });

  it.each([
    { status: 0, stdout: "not JSON" }, ok(null), ok({ ...meta, name: "other" }),
    ok({ ...meta, version: "0.2.6" }), fail("E401"), fail("EINTEGRITY"),
  ])("stops immediately on invalid data or permanent failure %#", async result => {
    const timer = clock();
    const execute = vi.fn(() => result);
    await expect(waitForPackage(meta.version, "dest", { ...timer, execute })).rejects.toThrow();
    expect(execute).toHaveBeenCalledTimes(1);
    expect(timer.pause).not.toHaveBeenCalled();
  });

  it("refuses a different packed version", async () => {
    const execute = vi.fn().mockReturnValueOnce(ok(meta)).mockReturnValueOnce(ok([{ ...meta, version: "0.2.6" }]));
    await expect(waitForPackage(meta.version, "dest", { ...clock(), execute })).rejects.toThrow(/metadata/);
  });

  it("keeps byte comparison and archive preflight mandatory before release", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/publish.yml", import.meta.url), "utf8");
    const steps = workflow.slice(workflow.indexOf("      - name: Wait for exact npm"));
    expect(steps).toContain("timeout-minutes: 5");
    const gate = steps.indexOf("node .github/scripts/wait-for-published-package.mjs");
    const compare = steps.indexOf('cmp "/tmp/megaman-release/');
    const verify = steps.indexOf('npm run release:preflight -- --archive "/tmp/megaman-published/');
    expect(gate).toBeGreaterThan(0);
    expect(compare).toBeGreaterThan(gate);
    expect(verify).toBeGreaterThan(compare);
    expect(steps.indexOf("  release:\n    needs: publish")).toBeGreaterThan(verify);
  });
});
