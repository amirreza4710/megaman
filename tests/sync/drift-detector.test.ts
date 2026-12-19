import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { SecurityError } from "../../src/security/errors.js";
import { detectDrift } from "../../src/sync/drift-detector.js";

describe("drift-detector", () => {
  let tempDir: string;
  let outsideDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "megaman-drift-"));
    outsideDir = mkdtempSync(path.join(tmpdir(), "megaman-drift-outside-"));
    writeFileSync(path.join(tempDir, "BOOT.md"), "# Canonical Rules\n- Always test.\n", "utf8");
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
    rmSync(outsideDir, { recursive: true, force: true });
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

  it("reports edited file without embedded hash as drifted (hash missing)", async () => {
    mkdirSync(path.join(tempDir, ".cursor", "rules"), { recursive: true });
    writeFileSync(
      path.join(tempDir, ".cursor", "rules", "megaman.mdc"),
      "# Edited manually without hash\n",
      "utf8",
    );

    const report = await detectDrift({ cwd: tempDir, targets: ["cursor"] });
    expect(report.inSync).toBe(false);
    expect(report.results).toHaveLength(1);
    expect(report.results[0].status).toBe("drifted");
    expect(report.results[0].note).toBe("hash missing");
  });

  it("reports identical file without embedded hash as synced", async () => {
    mkdirSync(path.join(tempDir, ".cursor", "rules"), { recursive: true });
    writeFileSync(
      path.join(tempDir, ".cursor", "rules", "megaman.mdc"),
      "# Canonical Rules\n- Always test.\n",
      "utf8",
    );

    const report = await detectDrift({ cwd: tempDir, targets: ["cursor"] });
    expect(report.inSync).toBe(true);
    expect(report.results).toHaveLength(1);
    expect(report.results[0].status).toBe("synced");
  });

  it("reports absent file as missing", async () => {
    const report = await detectDrift({ cwd: tempDir, targets: ["cursor"] });
    expect(report.inSync).toBe(false);
    expect(report.results).toHaveLength(1);
    expect(report.results[0].status).toBe("missing");
  });

  it("rejects symlinked BOOT.md pointing outside workspace", async () => {
    const outsideSource = path.join(outsideDir, "external.md");
    writeFileSync(outsideSource, "EXTERNAL_SECRET_MARKER\n", "utf8");
    unlinkSync(path.join(tempDir, "BOOT.md"));
    symlinkSync(outsideSource, path.join(tempDir, "BOOT.md"), "file");

    await expectSecurityRejection(
      () => detectDrift({ cwd: tempDir, targets: ["copilot"] }),
      "E_PATH_FORBIDDEN",
    );
  });

  it("rejects symlinked BOOT.md pointing to .env and direct .env sourcePath", async () => {
    const envFile = path.join(tempDir, ".env");
    writeFileSync(envFile, "API_KEY=super-secret\n", "utf8");

    await expectSecurityRejection(
      () => detectDrift({ cwd: tempDir, sourcePath: ".env", targets: ["copilot"] }),
      "E_SECRET_BLOCKED",
    );

    unlinkSync(path.join(tempDir, "BOOT.md"));
    symlinkSync(envFile, path.join(tempDir, "BOOT.md"), "file");

    await expectSecurityRejection(
      () => detectDrift({ cwd: tempDir, targets: ["copilot"] }),
      "E_PATH_FORBIDDEN",
    );
  });

  it("rejects symlinked .github and .cursor directories pointing outside workspace", async () => {
    writeFileSync(path.join(outsideDir, "copilot-instructions.md"), "# Outside\n", "utf8");
    symlinkSync(outsideDir, path.join(tempDir, ".github"), "dir");

    await expectSecurityRejection(
      () => detectDrift({ cwd: tempDir, targets: ["copilot"] }),
      "E_PATH_FORBIDDEN",
    );

    mkdirSync(path.join(outsideDir, "rules"), { recursive: true });
    writeFileSync(path.join(outsideDir, "rules", "megaman.mdc"), "# Outside\n", "utf8");
    symlinkSync(outsideDir, path.join(tempDir, ".cursor"), "dir");

    await expectSecurityRejection(
      () => detectDrift({ cwd: tempDir, targets: ["cursor"] }),
      "E_PATH_FORBIDDEN",
    );
  });

  it("rejects dangling symlinks on target files and directories", async () => {
    const missingOutsideFile = path.join(outsideDir, "does-not-exist.md");
    symlinkSync(missingOutsideFile, path.join(tempDir, "CLAUDE.md"), "file");

    await expectSecurityRejection(
      () => detectDrift({ cwd: tempDir, targets: ["claude"] }),
      "E_PATH_FORBIDDEN",
    );
    expect(existsSync(missingOutsideFile)).toBe(false);

    const missingOutsideDir = path.join(outsideDir, "missing-dir");
    symlinkSync(missingOutsideDir, path.join(tempDir, ".github"), "dir");

    await expectSecurityRejection(
      () => detectDrift({ cwd: tempDir, targets: ["copilot"] }),
      "E_PATH_FORBIDDEN",
    );
  });

  it("rejects symlinked CLAUDE.md target file pointing outside workspace", async () => {
    const outsideClaude = path.join(outsideDir, "CLAUDE.md");
    writeFileSync(outsideClaude, "# External CLAUDE\n", "utf8");
    symlinkSync(outsideClaude, path.join(tempDir, "CLAUDE.md"), "file");

    await expectSecurityRejection(
      () => detectDrift({ cwd: tempDir, targets: ["claude"] }),
      "E_PATH_FORBIDDEN",
    );
  });

  it("allows drift detection when workspace sits under a symlinked parent directory", async () => {
    const parentLink = path.join(outsideDir, "workspace-parent-link");
    symlinkSync(tempDir, parentLink, "dir");

    const report = await detectDrift({ cwd: parentLink, targets: ["cursor"] });
    expect(report.inSync).toBe(false);
    expect(report.results).toHaveLength(1);
    expect(report.results[0].status).toBe("missing");
  });
});
