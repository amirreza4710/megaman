import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { extract } from "tar";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");

function packWithNpm(): string {
  const npmArgs = ["pack", "--json", "--ignore-scripts"];
  if (process.platform === "win32") {
    const npmExecPath = process.env.npm_execpath;
    if (!npmExecPath) {
      throw new Error("npm_execpath is required to run npm pack on Windows");
    }
    return execFileSync(process.execPath, [npmExecPath, ...npmArgs], {
      cwd: ROOT,
      encoding: "utf8",
    });
  }

  return execFileSync("npm", npmArgs, {
    cwd: ROOT,
    encoding: "utf8",
  });
}

describe("Published npm tarball smoke test", () => {
  it("contains the runtime artifacts and starts the packaged CLI", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "megaman-tarball-"));
    try {
      const packed = packWithNpm();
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
        await extract({ file: archive, cwd: tempDir });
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
