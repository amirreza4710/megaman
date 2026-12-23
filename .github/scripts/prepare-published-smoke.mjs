import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Dispatch inputs confirm an independently reviewed release. They cannot authorize new code.
const reviewed = new Map([
  ["0.3.0", {
    commit: "4c3d2bdbe394e594948bc14a4a51e2c3e67469bf",
    sha256: "f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2",
  }],
]);

export function verifyInputs(version, commit, sha256) {
  const pin = reviewed.get(version);
  if (!pin || pin.commit !== commit || pin.sha256 !== sha256) throw new Error("Unreviewed release tuple");
  return pin;
}

export function verifyArchive(bytes, expected) {
  if (createHash("sha256").update(bytes).digest("hex") !== expected) throw new Error("Archive SHA-256 mismatch");
}

export function prepare(directory, env, run = execFileSync) {
  const version = env.PACKAGE_VERSION;
  const { commit, sha256 } = verifyInputs(version, env.EXPECTED_COMMIT, env.EXPECTED_SHA256);
  const tag = "refs/tags/v" + version;
  const resolve = (ref, cwd) => run("git", ["rev-parse", "--verify", ref], { cwd, encoding: "utf8" }).trim();
  if (resolve(tag + "^{commit}") !== commit) throw new Error("Tag does not resolve to reviewed commit");
  run("git", ["merge-base", "--is-ancestor", commit, "HEAD"]);

  const archive = join(directory, "published.tgz");
  run("curl", ["-q", "--fail", "--silent", "--show-error", "--proto", "=https",
    "--max-time", "60", "--max-filesize", "2097152", "--output", archive,
    "https://registry.npmjs.org/@amirreza4710/megaman-mcp/-/megaman-mcp-" + version + ".tgz"]);
  verifyArchive(readFileSync(archive), sha256);

  // Leave the dispatch checkout and its index untouched. Never select a branch by user input.
  const source = join(directory, "source");
  run("git", ["clone", "--quiet", "--no-hardlinks", "--no-checkout", ".", source]);
  run("git", ["-C", source, "-c", "core.autocrlf=false", "checkout", "--quiet", "--detach", commit]);
  if (resolve("HEAD", source) !== commit) throw new Error("Unexpected checkout");
  const pkg = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));
  if (pkg.name !== "@amirreza4710/megaman-mcp" || pkg.version !== version) throw new Error("Unexpected package");
  console.log(JSON.stringify({ tag, commit, sha256, platform: process.platform }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  prepare(process.argv[2], process.env);
}
