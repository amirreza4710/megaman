import { existsSync, symlinkSync } from "node:fs";
import { mkdtemp, mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { runCli } from "../../src/cli.js";
import { SecurityError } from "../../src/security/errors.js";
import { detectDrift } from "../../src/sync/drift-detector.js";
import { computeSha256, extractSha256, formatSha256Footer } from "../../src/sync/hash.js";
import { syncRules } from "../../src/sync/sync-engine.js";
import { registerTools } from "../../src/tools/index.js";

describe("Multi-IDE Rule Sync & Drift Guard", () => {
  let tempDir: string;
  let outsideDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "megaman-sync-test-"));
    outsideDir = await mkdtemp(path.join(os.tmpdir(), "megaman-sync-outside-"));
    await writeFile(path.join(tempDir, "BOOT.md"), "# Megaman Core\nAlways address user as مهندس جان.\n", "utf8");
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
    await rm(outsideDir, { recursive: true, force: true });
  });

  const expectSecurityRejection = async (
    action: () => Promise<unknown>,
    expectedCode: "E_PATH_FORBIDDEN" | "E_SECRET_BLOCKED",
  ): Promise<void> => {
    try {
      await action();
      expect.unreachable(`Expected SecurityError(${expectedCode}) to be thrown`);
    } catch (err) {
      expect(err).toBeInstanceOf(SecurityError);
      expect((err as SecurityError).code).toBe(expectedCode);
      expect((err as Error).message).not.toContain(tempDir);
      expect((err as Error).message).not.toContain(outsideDir);
    }
  };

  it("syncs all 5 IDE adapters with SHA-256 footers", async () => {
    const report = await syncRules({ cwd: tempDir });
    expect(report.results).toHaveLength(5);
    expect(report.results.every((r) => r.status === "created")).toBe(true);

    const expectedPaths = [
      ".cursor/rules/megaman.mdc",
      "CLAUDE.md",
      ".windsurfrules",
      ".github/copilot-instructions.md",
      ".agent/rules/megaman-core.md",
    ];

    for (const rel of expectedPaths) {
      const content = await readFile(path.join(tempDir, rel), "utf8");
      expect(extractSha256(content)).toBe(report.canonicalHash);
      expect(content).toContain("Always address user as مهندس جان.");
    }

    const cursorContent = await readFile(path.join(tempDir, ".cursor/rules/megaman.mdc"), "utf8");
    expect(cursorContent.startsWith("---\n")).toBe(true);
    expect(cursorContent).toContain("alwaysApply: true");
  });

  it("safely merges CLAUDE.md between MEGAMAN:START and MEGAMAN:END without clobbering user content", async () => {
    const claudePath = path.join(tempDir, "CLAUDE.md");
    await writeFile(
      claudePath,
      `# Custom Header\nKeep this.\n\n<!-- MEGAMAN:START -->\nold rules\n\n${formatSha256Footer(computeSha256("old rules"))}\n<!-- MEGAMAN:END -->\n\n## Custom Footer\nKeep this too.\n`,
      "utf8",
    );

    await syncRules({ cwd: tempDir, targets: ["claude"] });
    const updated = await readFile(claudePath, "utf8");

    expect(updated).toContain("# Custom Header\nKeep this.");
    expect(updated).toContain("## Custom Footer\nKeep this too.");
    expect(updated).not.toContain("old rules");
    expect(updated).toContain("<!-- MEGAMAN:START -->");
    expect(updated).toContain("<!-- MEGAMAN:END -->");
    expect(extractSha256(updated)).toBe(computeSha256("# Megaman Core\nAlways address user as مهندس جان.\n"));
  });

  it("is idempotent on repeated sync and supports dry-run", async () => {
    const dryReport = await syncRules({ cwd: tempDir, dryRun: true });
    expect(dryReport.results.every((r) => r.status === "would_update")).toBe(true);

    await syncRules({ cwd: tempDir });
    const secondReport = await syncRules({ cwd: tempDir });
    expect(secondReport.results.every((r) => r.status === "unchanged")).toBe(true);
  });

  it("detects missing, untracked, drifted, and synced states", async () => {
    const initialDrift = await detectDrift({ cwd: tempDir });
    expect(initialDrift.inSync).toBe(false);
    expect(initialDrift.results.every((r) => r.status === "missing")).toBe(true);

    await syncRules({ cwd: tempDir });
    const syncedDrift = await detectDrift({ cwd: tempDir });
    expect(syncedDrift.inSync).toBe(true);
    expect(syncedDrift.results.every((r) => r.status === "synced")).toBe(true);

    // Tamper with windsurf (drifted) and copilot (untracked)
    await writeFile(
      path.join(tempDir, ".windsurfrules"),
      `tampered\n<!-- MEGAMAN:SHA256=${"0".repeat(64)} -->\n`,
      "utf8",
    );
    await mkdir(path.join(tempDir, ".github"), { recursive: true });
    await writeFile(path.join(tempDir, ".github/copilot-instructions.md"), "no footer", "utf8");

    const afterTamper = await detectDrift({ cwd: tempDir });
    expect(afterTamper.inSync).toBe(false);
    const byTarget = new Map(afterTamper.results.map((r) => [r.target, r.status]));
    expect(byTarget.get("windsurf")).toBe("drifted");
    expect(byTarget.get("copilot")).toBe("drifted");
    expect(byTarget.get("cursor")).toBe("synced");
  });

  it("detects edited managed content even when the canonical hash footer is retained", async () => {
    await syncRules({ cwd: tempDir });
    const target = path.join(tempDir, ".windsurfrules");
    const old = await readFile(target, "utf8");
    await writeFile(target, "tampered content\n" + old, "utf8");
    const report = await detectDrift({ cwd: tempDir, targets: ["windsurf"] });
    expect(report.results[0].status).toBe("drifted");
  });

  it("reports missing project BOOT.md as actionable input without writing files", async () => {
    await unlink(path.join(tempDir, "BOOT.md"));
    const messages: string[] = [];
    expect(await runCli(["doctor"], { cwd: tempDir, stdout: m => messages.push(m) })).toBe(1);
    expect(messages.join("\n")).toContain("BOOT.md not found in workspace");
    expect(messages.join("\n")).not.toContain(tempDir);
    await expect(detectDrift({ cwd: tempDir })).rejects.toMatchObject({ code: "E_INPUT_INVALID" });
    await expect(syncRules({ cwd: tempDir })).rejects.toMatchObject({ code: "E_INPUT_INVALID" });
    expect(existsSync(path.join(tempDir, "BOOT.md"))).toBe(false);
    expect(existsSync(path.join(tempDir, ".cursor"))).toBe(false);
  });

  it("runs megaman sync and megaman doctor CLI commands", async () => {
    const logs: string[] = [];
    const doctorBefore = await runCli(["doctor"], { cwd: tempDir, stdout: (m) => logs.push(m) });
    expect(doctorBefore).toBe(1);

    const syncCode = await runCli(["sync", "--json"], { cwd: tempDir, stdout: (m) => logs.push(m) });
    expect(syncCode).toBe(0);

    const doctorAfter = await runCli(["doctor"], { cwd: tempDir, stdout: (m) => logs.push(m) });
    expect(doctorAfter).toBe(0);
    expect(logs.some((l) => l.includes("HEALTHY"))).toBe(true);
  });

  it("registers check_rule_drift MCP tool on McpServer", () => {
    const server = new McpServer({ name: "test", version: "0.0.1" });
    expect(() => registerTools(server)).not.toThrow();
  });

  it("rejects symlinked BOOT.md pointing outside workspace without writing target files", async () => {
    const outsideSource = path.join(outsideDir, "canary.md");
    await writeFile(outsideSource, "CANARY_EXTERNAL_SOURCE_MARKER_9472\n", "utf8");
    await unlink(path.join(tempDir, "BOOT.md"));
    symlinkSync(outsideSource, path.join(tempDir, "BOOT.md"), "file");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, targets: ["copilot"] }),
      "E_PATH_FORBIDDEN",
    );
    expect(existsSync(path.join(tempDir, ".github", "copilot-instructions.md"))).toBe(false);
  });

  it("rejects symlinked BOOT.md pointing to .env and blocks direct .env sourcePath", async () => {
    const envFile = path.join(tempDir, ".env");
    await writeFile(envFile, "SECRET_TOKEN=do-not-sync\n", "utf8");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, sourcePath: ".env", targets: ["copilot"] }),
      "E_SECRET_BLOCKED",
    );
    expect(existsSync(path.join(tempDir, ".github", "copilot-instructions.md"))).toBe(false);

    await unlink(path.join(tempDir, "BOOT.md"));
    symlinkSync(envFile, path.join(tempDir, "BOOT.md"), "file");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, targets: ["copilot"] }),
      "E_PATH_FORBIDDEN",
    );
    expect(existsSync(path.join(tempDir, ".github", "copilot-instructions.md"))).toBe(false);
  });

  it("rejects symlinked .github and .cursor directories pointing outside workspace", async () => {
    symlinkSync(outsideDir, path.join(tempDir, ".github"), "dir");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, targets: ["copilot"] }),
      "E_PATH_FORBIDDEN",
    );
    expect(existsSync(path.join(outsideDir, "copilot-instructions.md"))).toBe(false);

    symlinkSync(outsideDir, path.join(tempDir, ".cursor"), "dir");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, targets: ["cursor"] }),
      "E_PATH_FORBIDDEN",
    );
    expect(existsSync(path.join(outsideDir, "rules", "megaman.mdc"))).toBe(false);
  });

  it("rejects dangling symlinks for BOOT.md, target directories, and target files", async () => {
    const missingOutsideTarget = path.join(outsideDir, "should-not-be-created.md");
    symlinkSync(missingOutsideTarget, path.join(tempDir, "CLAUDE.md"), "file");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, targets: ["claude"] }),
      "E_PATH_FORBIDDEN",
    );
    expect(existsSync(missingOutsideTarget)).toBe(false);

    const missingOutsideDir = path.join(outsideDir, "nonexistent-dir");
    symlinkSync(missingOutsideDir, path.join(tempDir, ".github"), "dir");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, targets: ["copilot"] }),
      "E_PATH_FORBIDDEN",
    );
    expect(existsSync(missingOutsideDir)).toBe(false);

    await unlink(path.join(tempDir, "BOOT.md"));
    symlinkSync(path.join(outsideDir, "missing-boot.md"), path.join(tempDir, "BOOT.md"), "file");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, targets: ["windsurf"] }),
      "E_PATH_FORBIDDEN",
    );
  });

  it("rejects symlinked CLAUDE.md target file without modifying external file", async () => {
    const externalClaude = path.join(outsideDir, "CLAUDE.md");
    const originalContent = "# External CLAUDE\nDo not modify.\n";
    await writeFile(externalClaude, originalContent, "utf8");
    symlinkSync(externalClaude, path.join(tempDir, "CLAUDE.md"), "file");

    await expectSecurityRejection(
      () => syncRules({ cwd: tempDir, targets: ["claude"] }),
      "E_PATH_FORBIDDEN",
    );
    expect(await readFile(externalClaude, "utf8")).toBe(originalContent);
  });

  it("allows syncing when workspace sits under a symlinked parent directory", async () => {
    const parentLink = path.join(outsideDir, "workspace-parent-link");
    symlinkSync(tempDir, parentLink, "dir");

    const report = await syncRules({ cwd: parentLink, targets: ["copilot", "claude"] });
    expect(report.results).toHaveLength(2);
    expect(report.results.every((r) => r.status === "created")).toBe(true);
    expect(existsSync(path.join(tempDir, ".github", "copilot-instructions.md"))).toBe(true);
    expect(existsSync(path.join(tempDir, "CLAUDE.md"))).toBe(true);
  });
});

describe("sync never destroys handwritten work", () => {
  let dir: string;
  const logs: string[] = [];
  const run = (args: string[]) => runCli(args, { cwd: dir, stdout: (m) => logs.push(m) });
  const read = (rel: string) => readFile(path.join(dir, rel), "utf8");
  const put = async (rel: string, text: string) => {
    await mkdir(path.dirname(path.join(dir, rel)), { recursive: true });
    await writeFile(path.join(dir, rel), text, "utf8");
  };
  const WHOLE_FILE_TARGETS = [
    ".cursor/rules/megaman.mdc",
    ".windsurfrules",
    ".github/copilot-instructions.md",
    ".agent/rules/megaman-core.md",
  ];

  beforeEach(async () => {
    logs.length = 0;
    dir = await mkdtemp(path.join(os.tmpdir(), "megaman-sync-safety-"));
    await put("BOOT.md", "# Core\nRule one.\n");
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it.each(WHOLE_FILE_TARGETS)("refuses to overwrite handwritten %s and writes nothing at all", async (rel) => {
    await put(rel, "MY HANDWRITTEN RULE\n");
    expect(await run(["sync"])).toBe(1);
    expect(await read(rel)).toBe("MY HANDWRITTEN RULE\n");
    expect(logs.join("\n")).toContain(rel);
    for (const other of [...WHOLE_FILE_TARGETS, "CLAUDE.md"].filter((p) => p !== rel)) {
      expect(existsSync(path.join(dir, other))).toBe(false);
    }
  });

  it.each(WHOLE_FILE_TARGETS)("refuses to overwrite a hand-edited generated %s", async (rel) => {
    await syncRules({ cwd: dir });
    const edited = `${await read(rel)}MY LATER NOTE\n`;
    await put(rel, edited);
    await put("BOOT.md", "# Core\nRule two.\n");
    await expect(syncRules({ cwd: dir })).rejects.toThrow(/Refusing to overwrite/);
    expect(await read(rel)).toBe(edited);
    expect(await read("CLAUDE.md")).toContain("Rule one.");
  });

  it.each(["# Core\nRule one.", "# Core\nRule one.\n", "# Core\r\nRule one.\r\n\r\n"])(
    "still updates untouched generated files when BOOT.md changes (%j)",
    async (boot) => {
      await put("BOOT.md", boot);
      await syncRules({ cwd: dir });
      await put("BOOT.md", "# Core\nRule two.\n");
      const report = await syncRules({ cwd: dir });
      expect(report.results.every((r) => r.status === "updated")).toBe(true);
    },
  );

  it.each([
    "Notes about <!-- MEGAMAN:START --> markers.\nMINE\n",
    "Between <!-- MEGAMAN:START --> MINE <!-- MEGAMAN:END --> here.\n",
    "<!-- MEGAMAN:END -->\nMINE\n<!-- MEGAMAN:START -->\n",
  ])("refuses CLAUDE.md with ambiguous markers (%j)", async (text) => {
    await put("CLAUDE.md", text);
    await expect(syncRules({ cwd: dir, targets: ["claude"] })).rejects.toThrow(/Refusing to overwrite/);
    expect(await read("CLAUDE.md")).toBe(text);
  });

  it.each([["--help"], ["-h"], ["--dry-run"]])("sync %s writes nothing and succeeds", async (flag) => {
    expect(await run(["sync", flag])).toBe(0);
    expect(existsSync(path.join(dir, "CLAUDE.md"))).toBe(false);
  });

  it.each([["--dryrun"], ["--targets"], ["--targets", "--dry-run"], ["claude"]])(
    "sync rejects bad arguments without writing (%s %s)",
    async (...args) => {
      expect(await run(["sync", ...args.filter((a) => typeof a === "string")])).toBe(1);
      expect(existsSync(path.join(dir, "CLAUDE.md"))).toBe(false);
    },
  );
});
