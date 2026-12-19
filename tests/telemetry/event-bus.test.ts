// tests/telemetry/event-bus.test.ts
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  constants as fsConstants,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { SecurityError } from "../../src/security/errors.js";
import { TelemetryEventBus } from "../../src/telemetry/event-bus.js";

describe("TelemetryEventBus", () => {
  let tempDir: string;
  let outsideDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "megaman-telemetry-"));
    outsideDir = mkdtempSync(path.join(tmpdir(), "megaman-telemetry-outside-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
    rmSync(outsideDir, { recursive: true, force: true });
  });

  it("writes events to .megaman/activity.jsonl and reads recent events", () => {
    const bus = new TelemetryEventBus(tempDir);
    bus.emit({
      type: "tool_call",
      source: "audit_rule_conflicts",
      message: "Started rule audit",
    });

    const recent = bus.getRecent(10);
    expect(recent).toHaveLength(1);
    expect(recent[0].type).toBe("tool_call");
    expect(recent[0].source).toBe("audit_rule_conflicts");

    const raw = readFileSync(bus.getFilePath(), "utf8");
    expect(raw.trim().split("\n")).toHaveLength(1);
  });

  it("keeps only the last 500 events", () => {
    const bus = new TelemetryEventBus(tempDir, 500);
    for (let i = 1; i <= 520; i++) {
      bus.emit({
        type: "system",
        source: "test",
        message: `event-${i}`,
      });
    }

    const recent = bus.getRecent(600);
    expect(recent).toHaveLength(500);
    expect(recent[0].message).toBe("event-21");
    expect(recent[499].message).toBe("event-520");
  });

  it("notifies subscribers and supports unsubscribe and clear", () => {
    const bus = new TelemetryEventBus(tempDir);
    const listener = vi.fn();
    const unsubscribe = bus.subscribe(listener);

    bus.emit({ type: "lint_run", source: "cli", message: "ok" });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    bus.emit({ type: "lint_run", source: "cli", message: "ok-2" });
    expect(listener).toHaveBeenCalledTimes(1);

    bus.clear();
    expect(bus.getRecent()).toHaveLength(0);
  });

  it("trims accurately across restarts when existing file already exceeds or approaches maxEvents", () => {
    const logPath = path.join(tempDir, ".megaman", "activity.jsonl");
    mkdirSync(path.dirname(logPath), { recursive: true });
    const seedLines = Array.from({ length: 15 }, (_, idx) =>
      JSON.stringify({
        id: `seed-${idx + 1}`,
        timestamp: "2026-01-01T00:00:00.000Z",
        type: "system",
        source: "seed",
        message: `seed-${idx + 1}`,
      }),
    );
    writeFileSync(logPath, `${seedLines.join("\n")}\n`, "utf8");

    // Restart with a smaller maxEvents: first emit must trim the pre-existing overflow
    const bus = new TelemetryEventBus(tempDir, 10);
    bus.emit({ type: "system", source: "restart", message: "after-restart-1" });

    const afterTrim = bus.getRecent(50);
    expect(afterTrim).toHaveLength(10);
    expect(afterTrim[0].message).toBe("seed-7");
    expect(afterTrim[9].message).toBe("after-restart-1");

    // Second restart with higher maxEvents: existing file is below cap, trims only once cap is exceeded
    const bus2 = new TelemetryEventBus(tempDir, 12);
    bus2.emit({ type: "system", source: "restart-2", message: "r2-1" }); // 11 lines
    bus2.emit({ type: "system", source: "restart-2", message: "r2-2" }); // 12 lines
    expect(bus2.getRecent(50)).toHaveLength(12);

    bus2.emit({ type: "system", source: "restart-2", message: "r2-3" }); // 13 -> trimmed to 12
    const recent2 = bus2.getRecent(50);
    expect(recent2).toHaveLength(12);
    expect(recent2[0].message).toBe("seed-8");
    expect(recent2[11].message).toBe("r2-3");
  });

  it("avoids calling trimToMax on every emit below maxEvents and resets count on clear", () => {
    const bus = new TelemetryEventBus(tempDir, 5);
    const trimSpy = vi.spyOn(
      bus as unknown as { trimToMax: () => void },
      "trimToMax",
    );

    for (let i = 1; i <= 5; i++) {
      bus.emit({ type: "system", source: "test", message: `msg-${i}` });
    }
    expect(trimSpy).not.toHaveBeenCalled();

    // 6th emit exceeds maxEvents and triggers a trim
    bus.emit({ type: "system", source: "test", message: "msg-6" });
    expect(trimSpy).toHaveBeenCalledTimes(1);
    expect(bus.getRecent(10).map((e) => e.message)).toEqual([
      "msg-2",
      "msg-3",
      "msg-4",
      "msg-5",
      "msg-6",
    ]);

    // After clear(), line count resets to 0 so 5 more emits do not trigger trimToMax
    bus.clear();
    trimSpy.mockClear();
    for (let i = 1; i <= 5; i++) {
      bus.emit({ type: "system", source: "test", message: `fresh-${i}` });
    }
    expect(trimSpy).not.toHaveBeenCalled();
    expect(bus.getRecent(10)).toHaveLength(5);
  });

  it("blocks emit, trimToMax, getRecent, and clear when .megaman/activity.jsonl is a symlink to an external canary file", () => {
    const canaryPath = path.join(outsideDir, "canary.jsonl");
    const canaryContent = `${JSON.stringify({
      id: "canary-1",
      timestamp: "2026-01-01T00:00:00.000Z",
      type: "system",
      source: "outside",
      message: "ORIGINAL_CANARY_LINE",
    })}\n${JSON.stringify({
      id: "canary-2",
      timestamp: "2026-01-01T00:00:01.000Z",
      type: "system",
      source: "outside",
      message: "SECOND_CANARY_LINE",
    })}\n`;
    writeFileSync(canaryPath, canaryContent, "utf8");

    const megamanDir = path.join(tempDir, ".megaman");
    mkdirSync(megamanDir, { recursive: true });
    symlinkSync(canaryPath, path.join(megamanDir, "activity.jsonl"), "file");

    const bus = new TelemetryEventBus(tempDir, 1);
    const expectBlockedWithoutPathLeak = (fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable("Expected SecurityError to be thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(SecurityError);
        expect((err as SecurityError).code).toBe("E_PATH_FORBIDDEN");
        expect((err as Error).message).not.toContain(outsideDir);
        expect((err as Error).message).not.toContain(tempDir);
      }
    };

    expectBlockedWithoutPathLeak(() =>
      bus.emit({ type: "tool_call", source: "mcp", message: "get_project_status" }),
    );
    expectBlockedWithoutPathLeak(() => bus.getRecent(10));
    expectBlockedWithoutPathLeak(() => bus.clear());
    expectBlockedWithoutPathLeak(() =>
      (bus as unknown as { trimToMax: () => void }).trimToMax(),
    );

    expect(readFileSync(canaryPath, "utf8")).toBe(canaryContent);
  });

  it("blocks emit, getRecent, and clear when .megaman/activity.jsonl is a dangling symlink", () => {
    const missingExternalTarget = path.join(outsideDir, "should-not-exist.jsonl");
    const megamanDir = path.join(tempDir, ".megaman");
    mkdirSync(megamanDir, { recursive: true });
    symlinkSync(missingExternalTarget, path.join(megamanDir, "activity.jsonl"), "file");

    const bus = new TelemetryEventBus(tempDir);
    expect(() =>
      bus.emit({ type: "tool_call", source: "mcp", message: "dangling" }),
    ).toThrowError(SecurityError);
    expect(() => bus.getRecent(10)).toThrowError(SecurityError);
    expect(() => bus.clear()).toThrowError(SecurityError);
    expect(existsSync(missingExternalTarget)).toBe(false);
  });

  it("blocks emit, trimToMax, getRecent, and clear when .megaman directory is a symlink outside the workspace", () => {
    const externalActivity = path.join(outsideDir, "activity.jsonl");
    const canaryContent = "ORIGINAL_EXTERNAL_DIR_CANARY\n";
    writeFileSync(externalActivity, canaryContent, "utf8");

    symlinkSync(outsideDir, path.join(tempDir, ".megaman"), "dir");

    const bus = new TelemetryEventBus(tempDir, 1);
    const expectBlockedWithoutPathLeak = (fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable("Expected SecurityError to be thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(SecurityError);
        expect((err as SecurityError).code).toBe("E_PATH_FORBIDDEN");
        expect((err as Error).message).not.toContain(outsideDir);
        expect((err as Error).message).not.toContain(tempDir);
      }
    };

    expectBlockedWithoutPathLeak(() =>
      bus.emit({ type: "tool_call", source: "mcp", message: "dir-escape" }),
    );
    expectBlockedWithoutPathLeak(() => bus.getRecent(10));
    expectBlockedWithoutPathLeak(() => bus.clear());
    expectBlockedWithoutPathLeak(() =>
      (bus as unknown as { trimToMax: () => void }).trimToMax(),
    );

    expect(readFileSync(externalActivity, "utf8")).toBe(canaryContent);
  });

  it("blocks telemetry operations when .megaman/activity.jsonl is not a regular file", () => {
    const activityAsDir = path.join(tempDir, ".megaman", "activity.jsonl");
    mkdirSync(activityAsDir, { recursive: true });

    const bus = new TelemetryEventBus(tempDir);
    expect(() =>
      bus.emit({ type: "system", source: "test", message: "non-regular" }),
    ).toThrowError(SecurityError);
    expect(() => bus.getRecent(10)).toThrowError(SecurityError);
    expect(() => bus.clear()).toThrowError(SecurityError);
  });

  it("truncates via ftruncateSync without passing Windows-incompatible O_TRUNC without O_CREAT in clear()", () => {
    const bus = new TelemetryEventBus(tempDir);
    bus.emit({ type: "system", source: "test", message: "before-clear" });
    expect(bus.getRecent(10)).toHaveLength(1);

    const openSpy = vi.spyOn(
      bus as unknown as {
        openSafeRegularFile: (filePath: string, flags: number, mode?: number) => number;
      },
      "openSafeRegularFile",
    );

    bus.clear();

    expect(openSpy).toHaveBeenCalledTimes(1);
    const [, flags] = openSpy.mock.calls[0];
    // On Windows (libuv), O_TRUNC without O_CREAT maps to TRUNCATE_EXISTING with FILE_GENERIC_WRITE and fails with EINVAL.
    expect((flags & fsConstants.O_TRUNC) !== 0 && (flags & fsConstants.O_CREAT) === 0).toBe(false);
    expect(bus.getRecent(10)).toHaveLength(0);
    expect(readFileSync(bus.getFilePath(), "utf8")).toBe("");
  });
});
