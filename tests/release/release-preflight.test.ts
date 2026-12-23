import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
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
      expect(workflow).toContain("git merge-base --is-ancestor HEAD refs/remotes/origin/main");
      expect(workflow).not.toContain("npm@latest");
      expect(workflow).not.toContain("npx --yes @cyclonedx");
    }
    expect(publish).toContain("uses: ./.github/workflows/release-preflight.yml");
    expect(publish).toContain("needs: preflight");
    expect(publish).toContain("needs: publish");
    expect(publish).toContain("uses: ./.github/workflows/release.yml");
    expect(release).toContain("workflow_call:");
    expect(release).not.toContain("workflow_dispatch:");
    expect(release).not.toContain("tags: [");
    expect(release).toContain("draft: true");
    expect(release).toContain("Existing asset digest mismatch");
    expect(preflight).toContain("pull_request:");
    expect(preflight).toContain("branches: [main]");
    expect(preflight).toContain("ubuntu-24.04, windows-latest");
    expect(preflight).toContain("contents: read");
    expect(preflight).not.toMatch(/npm publish|git push/);
    expect(sync).toContain("sync-release-metadata.mjs --check");
    expect(sync).not.toMatch(/git push|contents: write/);
  });
});

describe("GitHub release asset staging (synthetic API)", () => {
  const context = { ref: "refs/tags/v0.3.0", sha: "a".repeat(40), repo: { owner: "fixture", repo: "fixture" } };
  const names = ["amirreza4710-megaman-mcp-0.3.0.tgz", "sbom.cdx.json", "SHA256SUMS.txt"];
  const bytes = (name: string) => Buffer.from("fixture:" + name);
  const digest = (name: string) => "sha256:" + createHash("sha256").update(bytes(name)).digest("hex");
  async function runScenario(state: { release?: { id: number; tag_name: string; draft: boolean; body: string }; assets: { name: string; digest: string }[]; badUpload?: boolean }) {
    const workflow = await readFile(path.join(ROOT, ".github/workflows/release.yml"), "utf8");
    const code = workflow.split("          script: |\n")[1].split("\n").map(line => line.slice(12)).join("\n");
    const calls: string[] = [];
    const listReleases = Symbol("listReleases");
    const listReleaseAssets = Symbol("listReleaseAssets");
    const repos = {
      listReleases, listReleaseAssets,
      createRelease: async ({ body, draft }: { body: string; draft: boolean }) => {
        calls.push("create");
        state.release = { id: 1, tag_name: "v0.3.0", draft, body };
        return { data: state.release };
      },
      uploadReleaseAsset: async ({ name }: { name: string }) => {
        calls.push("upload:" + name);
        const asset = { name, digest: state.badUpload ? "wrong" : digest(name) };
        state.assets.push(asset);
        return { data: asset };
      },
      updateRelease: async () => { calls.push("publish"); state.release!.draft = false; }
    };
    const github = { rest: { repos }, paginate: async (api: symbol) => api === listReleases ? state.release ? [state.release] : [] : state.assets.slice() };
    const localRequire = (name: string) => {
      if (name === "fs") return { readFileSync: bytes };
      if (name === "crypto") return { createHash };
      throw new Error("unexpected module");
    };
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    let error: unknown;
    try { await new AsyncFunction("github", "context", "require", code)(github, context, localRequire); }
    catch (caught) { error = caught; }
    return { calls, error };
  }
  const prior = (draft: boolean) => ({ id: 1, tag_name: "v0.3.0", draft, body: "<!-- megaman-release " + context.sha + " -->" });
  it("stages all assets in a draft, then publishes once", async () => {
    const state = { assets: [] };
    const r = await runScenario(state);
    expect(r.error).toBeUndefined();
    expect(r.calls).toEqual(["create", ...names.map(n => "upload:" + n), "publish"]);
  });
  it("only uploads missing assets on a matching draft", async () => {
    const r = await runScenario({ release: prior(true), assets: [{name: names[0], digest: digest(names[0])}] });
    expect(r.error).toBeUndefined();
    expect(r.calls).toEqual(["upload:" + names[1], "upload:" + names[2], "publish"]);
  });
  it("does not mutate a complete published release on retry", async () => {
    const r = await runScenario({ release: prior(false), assets: names.map(name => ({ name, digest: digest(name) })) });
    expect(r.error).toBeUndefined();
    expect(r.calls).toEqual([]);
  });
  it("rejects mismatched or foreign assets without overwriting", async () => {
    const r = await runScenario({ release: prior(true), assets: [{name: names[0], digest: "wrong"}] });
    expect(String(r.error)).toContain("digest mismatch");
    expect(r.calls).toEqual([]);
  });
  it("does not publish a draft when an upload digest cannot be verified", async () => {
    const r = await runScenario({ assets: [], badUpload: true });
    expect(String(r.error)).toContain("Upload digest mismatch");
    expect(r.calls).toEqual(["create", "upload:" + names[0]]);
  });
});
