import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("Published npm tarball smoke test", () => {
  it("contains the runtime artifacts and starts the packaged CLI", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "megaman-tarball-"));
    try {
      const packed = execFileSync("npm", ["pack", "--json", "--ignore-scripts"], {
        cwd: ROOT,
        encoding: "utf8",
      });
      const parsed = JSON.parse(packed) as
        | Array<{ filename: string }>
        | { filename: string }
        | Record<string, { filename: string }>;
      const entry = Array.isArray(parsed)
        ? parsed[0]
        : "filename" in parsed
          ? parsed
          : Object.values(parsed)[0];
      expect(entry.filename).toMatch(/\.tgz$/);
      const archive = path.join(ROOT, entry.filename);
      try {
        execFileSync("tar", ["-xzf", archive, "-C", tempDir], { stdio: "pipe" });
        const packageDir = path.join(tempDir, "package");
        const output = execFileSync(process.execPath, [path.join(packageDir, "dist/cli.js"), "unknown"], {
          cwd: tempDir,
          encoding: "utf8",
        });
        expect(output).toContain("Usage: megaman");
        expect(output).toContain("index");
      } finally {
        await rm(archive, { force: true });
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }, 30_000);
});
