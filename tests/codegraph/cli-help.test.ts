import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

const entry = path.resolve(import.meta.dirname, "../../dist/cli/codegraph-index.js");
let cwd: string;

beforeEach(async () => {
  cwd = await mkdtemp(path.join(os.tmpdir(), "megaman-graph-help-"));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

it("prints help without indexing the workspace", () => {
  const output = execFileSync(process.execPath, [entry, "--help"], { cwd, encoding: "utf8" });
  expect(output).toContain("Usage: megaman-codegraph-index");
  expect(existsSync(path.join(cwd, ".megaman"))).toBe(false);
});

it("rejects an unknown option without indexing", () => {
  const result = spawnSync(process.execPath, [entry, "--unsupported"], { cwd, encoding: "utf8" });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Unknown option");
  expect(existsSync(path.join(cwd, ".megaman"))).toBe(false);
});
