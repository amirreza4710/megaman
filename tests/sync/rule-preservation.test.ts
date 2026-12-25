import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCli } from "../../src/cli.js";
import { computeSha256, formatSha256Footer } from "../../src/sync/hash.js";
import { detectDrift } from "../../src/sync/drift-detector.js";
import { SecurityError } from "../../src/security/errors.js";

const files = [".cursor/rules/megaman.mdc", "CLAUDE.md", ".windsurfrules", ".github/copilot-instructions.md", ".agent/rules/megaman-core.md"] as const;
const START = "<!-- MEGAMAN:START -->";
const END = "<!-- MEGAMAN:END -->";
const old = "# Rules\nOld rule.";
const next = "# Rules\nNew rule.\n";
const header = "---\ndescription: Megaman Central Core Rules\nglobs:\nalwaysApply: true\n---\n\n";

function legacy(body: string, hash: string, file: typeof files[number]) {
  const trimmed = body.replace(/\r\n/g, "\n").trimEnd();
  const suffix = "\n\n" + formatSha256Footer(hash);
  return file === "CLAUDE.md"
    ? START + "\n" + trimmed + suffix + "\n" + END + "\n"
    : (file === files[0] ? header : "") + trimmed + suffix + "\n";
}

describe("P0 data preservation at real CLI entry", () => {
  let dir: string;
  const logs: string[] = [];
  const run = (args: string[]) => runCli(args, { cwd: dir, stdout: (m) => logs.push(m) });
  const put = async (rel: string, val: string | Buffer) => {
    await mkdir(path.dirname(path.join(dir, rel)), { recursive: true });
    await writeFile(path.join(dir, rel), val);
  };
  const read = (rel: string) => readFile(path.join(dir, rel));
  const assertRefusedWithoutOtherWrites = async (content: string | Buffer, rel = "CLAUDE.md") => {
    await put(rel, content);
    const before = await read(rel);
    expect(await run(["sync"])).toBe(1);
    expect(await read(rel)).toEqual(before);
    expect(logs.join("\n")).toContain(rel);
    expect(logs.join("\n")).toContain("Nothing was written");
    for (const other of files.filter((f) => f !== rel)) expect(existsSync(path.join(dir, other))).toBe(false);
  };
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "megaman-rule-preservation-"));
    logs.length = 0;
    await put("BOOT.md", next);
  });
  afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

  it.each([
    START + "\nhandwritten inside\n" + END + "\n",
    legacy(old, computeSha256(old), "CLAUDE.md").replace("Old rule.", "Old rule.\nMY EDIT"),
    legacy(old, computeSha256(old), "CLAUDE.md") + END + "\n",
    START + "\n" + old + "\n" + formatSha256Footer(computeSha256(old)) + "\n" + END + "\n",
    "<!-- MEGAMAN:START-->\nmanual\n<!-- MEGAMAN:END -->\n",
  ])("refuses unverifiable CLAUDE blocks, preserving all targets (%#)", async (content) => {
    await assertRefusedWithoutOtherWrites(content);
  });

  it("preserves exact markerless CLAUDE UTF-8 bytes including mixed newline and trailing whitespace", async () => {
    const handwritten = "# فارسی\r\nNote\n\t \r\n  ";
    await put("CLAUDE.md", handwritten);
    expect(await run(["sync", "--targets", "claude"])).toBe(0);
    const updated = await read("CLAUDE.md");
    expect(updated.subarray(0, Buffer.byteLength(handwritten))).toEqual(Buffer.from(handwritten));
    expect(updated.toString()).toContain("New rule.");
  });

  it("preserves exact outside bytes when updating a verifiably generated CLAUDE block", async () => {
    const before = "# فارسی\r\nNote\n\t \r\n";
    const after = "\r\nLast\n\t \r\n  ";
    const block = legacy(old, computeSha256(old), "CLAUDE.md").trimEnd().replace(/\n/g, "\r\n");
    await put("CLAUDE.md", before + block + after);
    expect(await run(["sync", "--targets", "claude"])).toBe(0);
    const updated = await read("CLAUDE.md");
    expect(updated.subarray(0, Buffer.byteLength(before))).toEqual(Buffer.from(before));
    expect(updated.subarray(-Buffer.byteLength(after))).toEqual(Buffer.from(after));
    expect(updated.toString()).toContain("New rule.");
    expect(updated.toString()).not.toContain("Old rule.");
    expect((await detectDrift({ cwd: dir, targets: ["claude"] })).inSync).toBe(true);
  });

  it.each(files)("refuses invalid UTF-8 bytes before writing any target (%s)", async (rel) => {
    await assertRefusedWithoutOtherWrites(Buffer.from([35, 32, 0xe9, 10]), rel);
  });

  it.each(files.filter((f) => f !== "CLAUDE.md"))("refuses nonempty handwritten whitespace instead of erasing it (%s)", async (rel) => {
    await assertRefusedWithoutOtherWrites("  \r\n\t", rel);
  });

  it.each(["\n\n\n", "  \t\r\n\r\n\t  ", "\n\n\n\n\n\n", "\r", "\u00a0"])("updates freshly generated all-target files after arbitrary canonical trailing whitespace (%j)", async (suffix) => {
    await put("BOOT.md", old + suffix);
    expect(await run(["sync"])).toBe(0);
    expect((await detectDrift({ cwd: dir })).inSync).toBe(true);
    await put("BOOT.md", next);
    expect(await run(["sync"])).toBe(0);
    expect((await detectDrift({ cwd: dir })).inSync).toBe(true);
    for (const file of files) expect((await read(file)).toString()).toContain("New rule.");
  });

  it("migrates pristine legacy render with exact current BOOT evidence, then updates normally", async () => {
    const previous = old + "\n\n\n\t ";
    await put("BOOT.md", previous);
    for (const rel of files) await put(rel, legacy(previous, computeSha256(previous), rel));
    expect((await detectDrift({ cwd: dir })).inSync).toBe(true);
    expect(await run(["sync"])).toBe(0);
    await put("BOOT.md", next);
    expect(await run(["sync"])).toBe(0);
    expect((await detectDrift({ cwd: dir })).inSync).toBe(true);
  });

  it.each(files)("fails closed on unverifiable legacy trim after BOOT changed (%s)", async (rel) => {
    const previous = old + "\n\n\n";
    await assertRefusedWithoutOtherWrites(legacy(previous, computeSha256(previous), rel), rel);
  });

  it.each([START + "\n", formatSha256Footer("0".repeat(64)), Buffer.from([0xe9])])(
    "rejects ambiguous or invalid canonical bytes without writing any target (%#)", async (input) => {
      await put("BOOT.md", input);
      expect(await run(["sync"])).toBe(1);
      for (const rel of files) expect(existsSync(path.join(dir, rel))).toBe(false);
      expect(await read("BOOT.md")).toEqual(Buffer.from(input));
    });

  it("doctor refuses false HEALTHY when corrupt target bytes decode like a valid U+FFFD rule", async () => {
    const canonical = "# Rules\nReal replacement: \uFFFD\n";
    await put("BOOT.md", canonical);
    expect(await run(["sync"])).toBe(0);
    expect(await run(["doctor"])).toBe(0); // Genuine UTF-8 U+FFFD is valid.
    const valid = await read("CLAUDE.md");
    const replacement = Buffer.from("\uFFFD");
    const at = valid.indexOf(replacement);
    expect(at).toBeGreaterThan(-1);
    const corrupted = Buffer.concat([valid.subarray(0, at), Buffer.from([0xff]), valid.subarray(at + replacement.length)]);
    await put("CLAUDE.md", corrupted);
    const snapshots = await Promise.all(files.map(read));
    const report = await detectDrift({ cwd: dir });
    logs.length = 0;
    const doctorExit = await run(["doctor"]);
    expect(await Promise.all(files.map(read))).toEqual(snapshots);
    expect(await read("BOOT.md")).toEqual(Buffer.from(canonical));
    expect(report.inSync).toBe(false);
    expect(report.results.find(r => r.target === "claude")).toMatchObject({
      status: "drifted", actualHash: null, note: "rule file is not valid UTF-8",
    });
    expect(doctorExit).toBe(1);
    expect(logs.join("\n")).not.toContain("HEALTHY");
  });

  it("doctor rejects corrupt canonical bytes instead of treating U+FFFD mirrors as HEALTHY", async () => {
    const canonical = Buffer.from("# Rules\nReal replacement: \uFFFD\n");
    await put("BOOT.md", canonical);
    expect(await run(["sync"])).toBe(0);
    expect(await run(["doctor"])).toBe(0);
    const replacement = Buffer.from("\uFFFD");
    const at = canonical.indexOf(replacement);
    const corrupted = Buffer.concat([canonical.subarray(0, at), Buffer.from([0xff]), canonical.subarray(at + replacement.length)]);
    await put("BOOT.md", corrupted);
    const snapshots = await Promise.all(files.map(read));
    const observed = await detectDrift({ cwd: dir }).catch(err => err);
    logs.length = 0;
    const doctorExit = await run(["doctor"]);
    expect(await Promise.all(files.map(read))).toEqual(snapshots);
    expect(await read("BOOT.md")).toEqual(corrupted);
    expect(observed).toBeInstanceOf(SecurityError);
    expect(observed).toMatchObject({ code: "E_INPUT_INVALID" });
    expect(doctorExit).toBe(1);
    expect(logs.join("\n")).not.toContain("HEALTHY");
  });

  it.each(["--help", "-h", "--help=anything", "--dry-run", "--targets", "--bogus"])(
    "help/dry-run/invalid arguments do not mutate even unsafe fixtures (%j)", async (arg) => {
      const bad = START + "\nMANUAL\n" + END + "\n";
      await put("CLAUDE.md", bad);
      const code = await run(["sync", arg]);
      expect(code).toBe(arg === "--help" || arg === "-h" ? 0 : 1);
      expect(await read("CLAUDE.md")).toEqual(Buffer.from(bad));
      for (const rel of files.filter(f => f !== "CLAUDE.md")) expect(existsSync(path.join(dir, rel))).toBe(false);
    });
});
