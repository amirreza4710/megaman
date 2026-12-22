import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { collectMarkdownFiles } from "../../src/rag/indexer.js";
import { resolveDocPath } from "../../src/tools/index.js";

const workspaces: string[] = [];

async function makeWorkspace(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "megaman-codegraph-isolation-"));
  workspaces.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(workspaces.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("code graph and local profile isolation", () => {
  it("keeps SOUL.local.json and state sidecars out of Git tracking rules", async () => {
    const gitignore = readFileSync(path.resolve(process.cwd(), ".gitignore"), "utf8");
    const packageJson = JSON.parse(readFileSync(path.resolve(process.cwd(), "package.json"), "utf8")) as { files: string[] };
    expect(gitignore).toMatch(/^SOUL\.local\.json$/m);
    expect(gitignore).toContain(".megaman/state/");
    expect(gitignore).toContain(".megaman/state/*.sqlite-*");
    expect(packageJson.files).not.toContain("SOUL.local.json");
    expect(packageJson.files).not.toContain(".megaman");
    const root = await makeWorkspace();
    execFileSync("git", ["init", "-q", root]);
    await writeFile(path.join(root, ".gitignore"), gitignore);
    for (const file of ["SOUL.local.json", ".megaman/state/codegraph.sqlite", ".megaman/state/codegraph.sqlite-wal", ".megaman/state/codegraph.sqlite-shm", ".megaman/state/codegraph.sqlite-journal", ".megaman/state/codegraph.sqlite.lock"]) {
      await mkdir(path.dirname(path.join(root, file)), {recursive:true});
      await writeFile(path.join(root, file), "synthetic");
      expect(execFileSync("git", ["-C",root,"check-ignore",file],{encoding:"utf8"}).trim()).toBe(file);
    }
  });

  it("keeps local profiles, DBs, and sidecars out of RAG collection", async () => {
    const root = await makeWorkspace();
    await mkdir(path.join(root, ".megaman", "state"), { recursive: true });
    await writeFile(path.join(root, "README.md"), "public note", "utf8");
    await writeFile(path.join(root, "SOUL.local.json"), JSON.stringify({ version: 1 }), "utf8");
    for (const name of ["codegraph.sqlite", "codegraph.sqlite-wal", "codegraph.sqlite-shm", "codegraph.sqlite-journal"]) {
      await writeFile(path.join(root, ".megaman", "state", name), "private state", "utf8");
    }
    await expect(collectMarkdownFiles(root)).resolves.toEqual(["README.md"]);
  });

  it("keeps local profiles and state databases out of MCP document reads", async () => {
    const root = await makeWorkspace();
    await mkdir(path.join(root, ".megaman", "state"), { recursive: true });
    await writeFile(path.join(root, "SOUL.local.json"), JSON.stringify({ version: 1 }), "utf8");
    await writeFile(path.join(root, ".megaman", "state", "codegraph.sqlite"), "not markdown", "utf8");
    expect(() => resolveDocPath("SOUL.local.json", root)).toThrow(/E_INPUT_INVALID|E_PATH_FORBIDDEN/);
    for (const suffix of ["", "-wal", "-shm", "-journal"]) {
      const file = ".megaman/state/codegraph.sqlite" + suffix;
      await writeFile(path.join(root,file), "synthetic");
      expect(() => resolveDocPath(file, root)).toThrow(/E_INPUT_INVALID|E_PATH_FORBIDDEN/);
    }
    expect(() => resolveDocPath("README.md", root)).toThrow();
    expect(existsSync(path.join(root, ".megaman", "state", "codegraph.sqlite"))).toBe(true);
  });
});
