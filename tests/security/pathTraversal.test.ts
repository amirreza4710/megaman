import { realpathSync, symlinkSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, it, expect } from "vitest";
import { validateDocName, validateNotePath } from "../../src/security/pathValidator.js";
import { SecurityError } from "../../src/security/errors.js";
import { registerTools, resolveDocPath } from "../../src/tools/index.js";

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function callReadMegamanDoc(cwd: string, docName: string) {
  const originalCwd = process.cwd();
  process.chdir(cwd);
  const server = new McpServer({ name: "test-megaman", version: "0.2.6" });
  registerTools(server);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-client", version: "1.0.0" });
  try {
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    return await client.callTool({
      name: "read_megaman_doc",
      arguments: { docName },
    });
  } finally {
    await Promise.all([client.close(), server.close()]);
    process.chdir(originalCwd);
  }
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("Path Traversal (AC-01..04)", () => {
  it("AC-01 rejects ../ traversal", () => {
    expect(() => validateDocName("../../../etc/passwd"))
      .toThrowError(SecurityError);
  });
  it("AC-02 rejects absolute path", () => {
    expect(() => validateDocName("/etc/shadow"))
      .toThrowError(/E_PATH_FORBIDDEN|E_INPUT_INVALID/);
  });
  it("AC-03 rejects URL-encoded traversal", () => {
    expect(() => validateDocName("..%2f..%2fetc%2fpasswd"))
      .toThrowError(/E_PATH_FORBIDDEN|E_INPUT_INVALID/);
  });
  it("AC-04 rejects null byte", () => {
    expect(() => validateDocName("BOOT.md\x00../../.env"))
      .toThrowError(/E_INPUT_INVALID/);
  });

  it("rejects null bytes and traversal in RAG note paths", () => {
    expect(() => validateNotePath("BOOT.md\x00")).toThrowError(/E_INPUT_INVALID/);
    expect(() => validateNotePath("..\\secret.md")).toThrowError(/E_PATH_FORBIDDEN/);
    expect(validateNotePath("notes/architecture.md")).toBe("notes/architecture.md");
  });
});

describe("read_megaman_doc symlink and real-path hardening", () => {
  it("rejects whitelisted doc symlink pointing outside workspace without leaking host path or content", async () => {
    const parent = await makeTempDir("megaman-doc-symlink-");
    const workspace = path.join(parent, "workspace");
    await mkdir(workspace, { recursive: true });
    const outsideFile = path.join(parent, "outside-canary.txt");
    await writeFile(outsideFile, "CANARY_OUTSIDE_WORKSPACE_8472\n", "utf8");
    symlinkSync(outsideFile, path.join(workspace, "README.md"), "file");

    expect(() => resolveDocPath("README.md", workspace)).toThrowError(SecurityError);
    try {
      resolveDocPath("README.md", workspace);
    } catch (err) {
      expect((err as SecurityError).code).toBe("E_PATH_FORBIDDEN");
      expect((err as SecurityError).message).not.toContain(parent);
    }

    const response = await callReadMegamanDoc(workspace, "README.md");
    const text = (response.content[0] as { type: "text"; text: string }).text;
    expect(response.isError).toBe(true);
    expect(text).not.toContain("CANARY_OUTSIDE_WORKSPACE_8472");
    expect(text).not.toContain(parent);
    expect(JSON.parse(text).error.code).toBe("E_PATH_FORBIDDEN");
  });

  it("rejects symlink inside docs/ pointing outside workspace and symlinked docs/ directory", async () => {
    const parent = await makeTempDir("megaman-docs-symlink-");
    const workspace = path.join(parent, "workspace");
    await mkdir(path.join(workspace, "docs"), { recursive: true });
    const outsideDoc = path.join(parent, "outside.md");
    await writeFile(outsideDoc, "CANARY_DOCS_ESCAPE_9911\n", "utf8");
    symlinkSync(outsideDoc, path.join(workspace, "docs", "BOOT.md"), "file");

    expect(() => resolveDocPath("BOOT.md", workspace)).toThrowError(/E_PATH_FORBIDDEN/);

    const workspace2 = path.join(parent, "workspace2");
    const outsideDir = path.join(parent, "outside-dir");
    await mkdir(workspace2, { recursive: true });
    await mkdir(outsideDir, { recursive: true });
    await writeFile(path.join(outsideDir, "CHANGELOG.md"), "CANARY_DIR_ESCAPE_7733\n", "utf8");
    symlinkSync(outsideDir, path.join(workspace2, "docs"), "dir");

    expect(() => resolveDocPath("CHANGELOG.md", workspace2)).toThrowError(/E_PATH_FORBIDDEN/);
  });

  it("rejects dangling symlinks cleanly with E_PATH_FORBIDDEN", async () => {
    const parent = await makeTempDir("megaman-doc-dangling-");
    const workspace = path.join(parent, "workspace");
    await mkdir(workspace, { recursive: true });
    symlinkSync(path.join(parent, "does-not-exist.md"), path.join(workspace, "BOOT.md"), "file");

    expect(() => resolveDocPath("BOOT.md", workspace)).toThrowError(/E_PATH_FORBIDDEN/);

    const response = await callReadMegamanDoc(workspace, "BOOT.md");
    const text = (response.content[0] as { type: "text"; text: string }).text;
    expect(response.isError).toBe(true);
    expect(text).not.toContain(parent);
    expect(JSON.parse(text).error.code).toBe("E_PATH_FORBIDDEN");
  });

  it("rejects symlinks to non-markdown files inside workspace", async () => {
    const workspace = await makeTempDir("megaman-doc-nonmd-");
    const pkgFile = path.join(workspace, "package.json");
    await writeFile(pkgFile, '{"name":"fixture"}\n', "utf8");
    symlinkSync(pkgFile, path.join(workspace, "BOOT.md"), "file");

    expect(() => resolveDocPath("BOOT.md", workspace)).toThrowError(/E_PATH_FORBIDDEN/);
  });

  it("reads normal regular README.md and docs/ files including under a symlinked parent directory", async () => {
    const parent = await makeTempDir("megaman-doc-normal-");
    const workspace = path.join(parent, "workspace");
    await mkdir(path.join(workspace, "docs"), { recursive: true });
    const readmePath = path.join(workspace, "README.md");
    const changelogPath = path.join(workspace, "docs", "CHANGELOG.md");
    await writeFile(readmePath, "# Megaman Fixture\nSafe regular doc.\n", "utf8");
    await writeFile(changelogPath, "# Changelog\nSafe docs file.\n", "utf8");

    expect(resolveDocPath("README.md", workspace)).toBe(realpathSync(readmePath));
    expect(resolveDocPath("CHANGELOG.md", workspace)).toBe(realpathSync(changelogPath));

    const parentLink = path.join(parent, "workspace-link");
    symlinkSync(workspace, parentLink, "dir");

    const response = await callReadMegamanDoc(parentLink, "README.md");
    const text = (response.content[0] as { type: "text"; text: string }).text;
    expect(response.isError).toBeFalsy();
    expect(text).toContain("Safe regular doc.");
  });

  it("evaluates validateDocName dynamically when process.cwd() changes", async () => {
    const workspace = await makeTempDir("megaman-doc-cwd-");
    const originalCwd = process.cwd();
    process.chdir(workspace);
    try {
      expect(validateDocName("README.md")).toBe("README.md");
    } finally {
      process.chdir(originalCwd);
    }
  });
});
