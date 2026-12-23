import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { prepare, verifyInputs } from "../../.github/scripts/prepare-published-smoke.mjs";

const release = {
  PACKAGE_VERSION: "0.3.0",
  EXPECTED_COMMIT: "4c3d2bdbe394e594948bc14a4a51e2c3e67469bf",
  EXPECTED_SHA256: "f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2",
};

it("recognizes the reviewed tag and tarball only as a pair", () => {
  expect(verifyInputs(release.PACKAGE_VERSION, release.EXPECTED_COMMIT, release.EXPECTED_SHA256))
    .toEqual({ commit: release.EXPECTED_COMMIT, sha256: release.EXPECTED_SHA256 });
});

it.each([
  { PACKAGE_VERSION: "0.3.1" }, { PACKAGE_VERSION: "0.3.0-rc.1" }, { PACKAGE_VERSION: "refs/heads/main" },
  { EXPECTED_COMMIT: "a".repeat(40) }, { EXPECTED_SHA256: "0".repeat(64) },
])("rejects an unreviewed input before any command %#", input => {
  const run = vi.fn();
  expect(() => prepare("unused", { ...release, ...input }, run)).toThrow(/Unreviewed/);
  expect(run).not.toHaveBeenCalled();
});

it("rejects a moved tag before download", () => {
  const run = vi.fn(() => "0".repeat(40));
  expect(() => prepare("unused", release, run)).toThrow(/Tag/);
  expect(run).toHaveBeenCalledTimes(1);
  expect(run).toHaveBeenCalledWith("git", ["rev-parse", "--verify", "refs/tags/v0.3.0^{commit}"], expect.anything());
});

it("rejects a commit outside main before download", () => {
  const run = vi.fn().mockReturnValueOnce(release.EXPECTED_COMMIT)
    .mockImplementationOnce(() => { throw new Error("not ancestor"); });
  expect(() => prepare("unused", release, run)).toThrow("not ancestor");
  expect(run).toHaveBeenLastCalledWith("git", ["merge-base", "--is-ancestor", release.EXPECTED_COMMIT, "HEAD"]);
});

it("rejects corrupt registry bytes before historical checkout or execution", () => {
  const dir = mkdtempSync(join(tmpdir(), "published smoke "));
  try {
    const run = vi.fn((command: string, args: string[]) => {
      if (command === "curl") {
        expect(args.at(-1)).toBe("https://registry.npmjs.org/@amirreza4710/megaman-mcp/-/megaman-mcp-0.3.0.tgz");
        writeFileSync(join(dir, "published.tgz"), "synthetic mismatch");
      }
      return release.EXPECTED_COMMIT;
    });
    expect(() => prepare(dir, release, run)).toThrow(/SHA-256 mismatch/);
    expect(run.mock.calls.map(([cmd]) => cmd)).toEqual(["git", "git", "curl"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("keeps full smoke manual, read-only and tied to the verified historical source", () => {
  const yaml = readFileSync(new URL("../../.github/workflows/published-package-full-smoke.yml", import.meta.url), "utf8");
  expect(yaml).toContain("workflow_dispatch:");
  expect(yaml).not.toMatch(/^\s*(?:if|continue-on-error):/m);
  expect(yaml).toMatch(/steps:\s+- name: Require dispatch from main\s+shell: bash\s+run: \|/);
  const gate = yaml.split("run: |")[1].split("      - uses: actions\/checkout")[0];
  const bash = process.platform === "win32" ? join(process.env.ProgramFiles!, "Git", "bin", "bash.exe") : "bash";
  for (const ref of ["refs/heads/main", "refs/heads/Main", "refs/heads/topic", "refs/tags/main", "refs/tags/v0.3.0", ""]) {
    const result = spawnSync(bash, ["--noprofile", "--norc", "-c", gate], {
      env: { ...process.env, GITHUB_REF: ref }, encoding: "utf8",
    });
    expect(result.status, ref).toBe(ref === "refs/heads/main" ? 0 : 1);
    if (result.status !== 0) expect(result.stdout).toContain("::error::");
  }
  expect(yaml).toContain("contents: read");
  expect(yaml).toContain("persist-credentials: false");
  expect(yaml).toContain("os: [ubuntu-24.04, windows-latest]");
  expect(yaml).not.toMatch(/id-token:|: write|secrets\.|npm publish|git push|pull_request:|\bpush:/);
  for (const action of yaml.matchAll(/uses: (\S+)/g)) expect(action[1]).toMatch(/@[a-f0-9]{40}$/);
  const lines = yaml.split("run: |").at(-1)!;
  expect(lines).not.toContain("${{");
  expect(lines).toContain('native_tmp=$(cygpath -am "$tmp")');
  const prepareStep = 'node .github/scripts/prepare-published-smoke.mjs "$native_tmp"';
  expect(lines).toContain(prepareStep);
  expect(yaml.indexOf("npm install --global")).toBeGreaterThan(yaml.indexOf(prepareStep));
  expect(lines).toContain('cd "$tmp/source"');
  expect(lines).toContain("npm ci --ignore-scripts");
  expect(lines).toContain("npm run build -- --newLine lf");
  expect(lines).toContain("npm run release:preflight -- --archive ../published.tgz");
});
