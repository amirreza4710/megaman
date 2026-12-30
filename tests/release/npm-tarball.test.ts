import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { extract } from "tar";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");

function packWithNpm(cwd = ROOT, dryRun = false): string {
  const npmArgs = ["pack", "--json", "--ignore-scripts", ...(dryRun ? ["--dry-run"] : [])];
  if (process.platform === "win32") {
    const npmExecPath = process.env.npm_execpath;
    if (!npmExecPath) {
      throw new Error("npm_execpath is required to run npm pack on Windows");
    }
    return execFileSync(process.execPath, [npmExecPath, ...npmArgs], {
      cwd,
      encoding: "utf8",
    });
  }

  return execFileSync("npm", npmArgs, {
    cwd,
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
        const cli = path.join(packageDir, "dist/cli.js");
        const output = execFileSync(process.execPath, [cli, "--help"], {
          cwd: tempDir,
          encoding: "utf8",
        });
        expect(output).toContain("Usage: megaman");
        expect(output).toContain("index");

        const expectedVersion = JSON.parse(await readFile(path.join(packageDir, "package.json"), "utf8")).version;
        expect(execFileSync(process.execPath, [cli, "--version"], { cwd: tempDir, encoding: "utf8" }).trim())
          .toBe(expectedVersion);
        const unknown = spawnSync(process.execPath, [cli, "unknown"], {
          cwd: tempDir,
          encoding: "utf8",
          env: { ...process.env, MEGAMAN_SKIP_UPDATE_CHECK: "1" },
        });
        expect(unknown.status).toBe(1);
        expect(unknown.stdout).toContain("ERROR: unknown command");
        expect(unknown.stdout).toContain("Usage: megaman");
        expect(unknown.stdout).toContain("index");
      } finally {
        await rm(archive, { force: true });
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }, 30_000);
  it("excludes unsupported local SOUL notes and local database artifacts from the package allowlist", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "megaman-pack-isolation-"));
    try {
      await writeFile(path.join(tempDir, "package.json"), await readFile(path.join(ROOT, "package.json")));
      await mkdir(path.join(tempDir, "dist", "soul"), { recursive: true });
      await mkdir(path.join(tempDir, "templates"));
      await writeFile(path.join(tempDir, "SOUL.md"), "generic constitution");
      await writeFile(path.join(tempDir, "dist", "soul", "soul-loader.js"), "export {};");
      await writeFile(path.join(tempDir, "dist", "soul", "soul-schema.js"), "export {};");
      await writeFile(path.join(tempDir, "templates", "SOUL.local.template.json"), "{}");
      const local = ["SOUL.local.json", "SOUL.local.md", "codegraph.sqlite", "codegraph.sqlite-wal",
        "codegraph.sqlite-shm", "codegraph.sqlite.lock"];
      for (const name of local) {
        await writeFile(path.join(tempDir, "dist", name), "ordinary synthetic placeholder");
      }
      const packed = JSON.parse(packWithNpm(tempDir, true)) as Array<{ files: Array<{ path: string }> }>;
      const files = packed[0].files.map((f) => f.path);
      expect(files).toContain("SOUL.md");
      expect(files).toContain("dist/soul/soul-loader.js");
      expect(files).toContain("dist/soul/soul-schema.js");
      expect(files).toContain("templates/SOUL.local.template.json");
      for (const name of local) expect(files).not.toContain("dist/" + name);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }, 30_000);

});
