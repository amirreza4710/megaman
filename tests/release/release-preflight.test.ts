import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { create } from "tar";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");
describe("Non-publishing release candidate gate", () => {
  it.each([
    { hidden: false, failure: "Required release files are missing" },
    { hidden: true, failure: "Archive contains unexpected/unsafe entries" },
  ])("rejects incomplete or unexpected archives before install ($hidden)", async ({ hidden, failure }) => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "release-gate-negative-"));
    try {
      await mkdir(path.join(dir, "package"));
      await writeFile(path.join(dir, "package/package.json"), "{}");
      const entries = ["package/package.json"];
      if (hidden) {
        await writeFile(path.join(dir, "package/.env"), "SYNTHETIC_ONLY=fixture");
        entries.push("package/.env");
      }
      const archive = path.join(dir, "bad.tgz");
      await create({ cwd: dir, gzip: true, file: archive }, entries);
      const npmExecPath = process.env.npm_execpath;
      expect(npmExecPath).toBeTruthy();
      let failed = false;
      try {
        execFileSync(process.execPath, [npmExecPath!, "run", "release:preflight", "--", "--archive", archive], {
          cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 15_000,
        });
      } catch (error) {
        failed = true;
        expect(String((error as {stderr?: string}).stderr)).toContain(failure);
      }
      expect(failed).toBe(true);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });

  it("keeps release mutations behind the cross-platform preflight and metadata sync read-only", async () => {
    const workflows = path.join(ROOT, ".github/workflows");
    const publish = await readFile(path.join(workflows,"publish.yml"),"utf8");
    const release = await readFile(path.join(workflows,"release.yml"),"utf8");
    const preflight = await readFile(path.join(workflows,"release-preflight.yml"),"utf8");
    const sync = await readFile(path.join(workflows,"sync-release-assets.yml"),"utf8");
    for (const workflow of [publish,release]) {
      expect(workflow).toContain("uses: ./.github/workflows/release-preflight.yml");
      expect(workflow).toContain("needs: preflight");
      expect(workflow).toContain("git merge-base --is-ancestor HEAD refs/remotes/origin/main");
      expect(workflow).not.toContain("npm@latest");
      expect(workflow).not.toContain("npx --yes @cyclonedx");
    }
    expect(preflight).toContain("ubuntu-24.04, windows-latest");
    expect(preflight).toContain("contents: read");
    expect(preflight).not.toMatch(/npm publish|git push/);
    expect(sync).toContain("sync-release-metadata.mjs --check");
    expect(sync).not.toMatch(/git push|contents: write/);
  });
});
