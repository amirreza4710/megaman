import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { detectDrift } from "../../src/sync/drift-detector.js";

describe("drift-detector", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "megaman-drift-"));
    writeFileSync(path.join(tempDir, "BOOT.md"), "# Canonical Rules\n- Always test.\n", "utf8");
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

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
});
