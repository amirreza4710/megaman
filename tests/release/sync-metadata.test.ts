import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("Release Metadata Auto-Sync", () => {
  it("passes scripts/sync-release-metadata.mjs --check with exit code 0", () => {
    const out = execFileSync(process.execPath, ["scripts/sync-release-metadata.mjs", "--check"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(out).toContain("100% synchronized");
  });

  it("generates docs/release-manifest.json matching package.json, 11 MCP tools, and v0.2.0..v0.2.2", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const manifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, "docs/release-manifest.json"), "utf8")
    );

    expect(manifest.version).toBe(pkg.version);
    expect(manifest.toolCount).toBe(11);
    expect(manifest.tools).toHaveLength(11);
    expect(manifest.cliCommands).toEqual(["index", "ui", "sync", "doctor", "lint", "handoff"]);

    const versions = manifest.releases.map((r: { version: string }) => r.version);
    expect(versions).toContain("0.2.2");
    expect(versions).toContain("0.2.1");
    expect(versions).toContain("0.2.0");
  });
});
