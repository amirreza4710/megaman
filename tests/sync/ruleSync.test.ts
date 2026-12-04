import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { runCli } from "../../src/cli.js";
import { detectDrift } from "../../src/sync/drift-detector.js";
import { computeSha256, extractSha256 } from "../../src/sync/hash.js";
import { syncRules } from "../../src/sync/sync-engine.js";
import { registerTools } from "../../src/tools/index.js";

describe("Multi-IDE Rule Sync & Drift Guard", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "megaman-sync-test-"));
    await writeFile(path.join(tempDir, "BOOT.md"), "# Megaman Core\nAlways address user as مهندس جان.\n", "utf8");
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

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
      "# Custom Header\nKeep this.\n\n<!-- MEGAMAN:START -->\nold rules\n<!-- MEGAMAN:END -->\n\n## Custom Footer\nKeep this too.\n",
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
    expect(byTarget.get("copilot")).toBe("untracked");
    expect(byTarget.get("cursor")).toBe("synced");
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
});
