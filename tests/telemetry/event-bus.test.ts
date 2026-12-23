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

  describe("getRecent runtime shape validation", () => {
    const writeHistory = (content: string): string => {
      const logPath = path.join(tempDir, ".megaman", "activity.jsonl");
      mkdirSync(path.dirname(logPath), { recursive: true });
      writeFileSync(logPath, content, "utf8");
      return logPath;
    };

    it("accepts all 6 valid event types, optional/nested metadata, custom or empty id/timestamp, and preserves extra keys", () => {
      const validEvents = [
        {
          id: "evt-1",
          timestamp: "2026-01-01T00:00:00.000Z",
          type: "tool_call",
          source: "mcp",
          message: "call",
        },
        {
          id: "custom-id-2",
          timestamp: "legacy-2025/12/31 23:59",
          type: "tool_result",
          source: "mcp",
          message: "result",
          metadata: {},
        },
        {
          id: "",
          timestamp: "",
          type: "conflict_detected",
          source: "",
          message: "",
          metadata: {
            files: ["a.ts", null, ["nested", null]],
            nullable: null,
            nested: { ok: true, empty: null },
          },
        },
        {
          id: "evt-4",
          timestamp: "1700000000",
          type: "lint_run",
          source: "cli",
          message: "linted",
          extraFlag: true,
          extraObj: { version: 2, tags: ["a", null] },
        },
        {
          id: "evt-5",
          timestamp: "2026-01-01T00:00:05.000Z",
          type: "security_alert",
          source: "guard",
          message: "alert",
        },
        {
          id: "evt-6",
          timestamp: "2026-01-01T00:00:06.000Z",
          type: "system",
          source: "core",
          message: "ready",
        },
      ];

      writeHistory(`${validEvents.map((e) => JSON.stringify(e)).join("\n")}\n`);

      const bus = new TelemetryEventBus(tempDir);
      const recent = bus.getRecent(20);
      expect(recent).toEqual(validEvents);
      expect((recent[3] as unknown as Record<string, unknown>).extraFlag).toBe(true);
      expect((recent[3] as unknown as Record<string, unknown>).extraObj).toEqual({
        version: 2,
        tags: ["a", null],
      });
    });

    it("filters malformed JSON, non-object JSON values, missing/wrong-typed fields, invalid type enum, and invalid metadata", () => {
      const validBefore = {
        id: "ok-before",
        timestamp: "2026-01-01T00:00:00.000Z",
        type: "system",
        source: "test",
        message: "valid before",
      };
      const validAfter = {
        id: "ok-after",
        timestamp: "2026-01-01T00:00:01.000Z",
        type: "tool_call",
        source: "test",
        message: "valid after",
      };

      const invalidLines = [
        // Malformed JSON syntax
        "{not valid json",
        '{"id":"unterminated"',
        // Non-object JSON values
        "null",
        "[]",
        '["tool_call"]',
        "42",
        "0",
        '"just a string"',
        "true",
        "false",
        // Missing required fields
        JSON.stringify({ timestamp: "t", type: "system", source: "s", message: "m" }),
        JSON.stringify({ id: "i", type: "system", source: "s", message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", source: "s", message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", type: "system", message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", type: "system", source: "s" }),
        // Wrong-typed required fields
        JSON.stringify({ id: 123, timestamp: "t", type: "system", source: "s", message: "m" }),
        JSON.stringify({ id: "i", timestamp: null, type: "system", source: "s", message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", type: 1, source: "s", message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", type: "system", source: ["s"], message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", type: "system", source: "s", message: { text: "m" } }),
        // Unknown or wrong-case type enum
        JSON.stringify({ id: "i", timestamp: "t", type: "unknown", source: "s", message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", type: "SYSTEM", source: "s", message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", type: "Tool_Call", source: "s", message: "m" }),
        JSON.stringify({ id: "i", timestamp: "t", type: "", source: "s", message: "m" }),
        // Invalid metadata shapes
        JSON.stringify({ id: "i", timestamp: "t", type: "system", source: "s", message: "m", metadata: null }),
        JSON.stringify({ id: "i", timestamp: "t", type: "system", source: "s", message: "m", metadata: [] }),
        JSON.stringify({ id: "i", timestamp: "t", type: "system", source: "s", message: "m", metadata: "meta" }),
        JSON.stringify({ id: "i", timestamp: "t", type: "system", source: "s", message: "m", metadata: 42 }),
        JSON.stringify({ id: "i", timestamp: "t", type: "system", source: "s", message: "m", metadata: true }),
      ];

      writeHistory(
        `${[JSON.stringify(validBefore), ...invalidLines, JSON.stringify(validAfter)].join("\n")}\n`,
      );

      const bus = new TelemetryEventBus(tempDir);
      expect(bus.getRecent(100)).toEqual([validBefore, validAfter]);
    });

    it("does not backfill older lines, preserves order and duplicates, and leaves exact file bytes (blank lines & CRLF) unchanged", () => {
      const olderValid1 = {
        id: "old-1",
        timestamp: "2026-01-01T00:00:01.000Z",
        type: "system",
        source: "test",
        message: "older-1",
      };
      const olderValid2 = {
        id: "old-2",
        timestamp: "2026-01-01T00:00:02.000Z",
        type: "system",
        source: "test",
        message: "older-2",
      };
      const dupValid = {
        id: "dup-1",
        timestamp: "2026-01-01T00:00:03.000Z",
        type: "lint_run",
        source: "test",
        message: "same",
      };
      const latestValid = {
        id: "latest-1",
        timestamp: "2026-01-01T00:00:04.000Z",
        type: "tool_result",
        source: "test",
        message: "latest",
      };

      const rawContent = [
        JSON.stringify(olderValid1),
        "",
        JSON.stringify(olderValid2),
        "   ",
        "null",
        JSON.stringify(dupValid),
        JSON.stringify(dupValid),
        "[1, 2, 3]",
        JSON.stringify(latestValid),
        "",
      ].join("\r\n");

      const logPath = writeHistory(rawContent);
      const bytesBefore = readFileSync(logPath);

      const bus = new TelemetryEventBus(tempDir);
      // Last 5 non-empty lines are: null, dupValid, dupValid, [1, 2, 3], latestValid
      // Must return only the 3 valid items in original order (including duplicate) without backfilling olderValid1/olderValid2.
      expect(bus.getRecent(5)).toEqual([dupValid, dupValid, latestValid]);

      const bytesAfter = readFileSync(logPath);
      expect(bytesAfter.equals(bytesBefore)).toBe(true);
    });

    it("returns [] for all-invalid history, limit = 0, and missing history file", () => {
      const bus = new TelemetryEventBus(tempDir);
      // Missing .megaman directory / file
      expect(bus.getRecent(10)).toEqual([]);

      // All-invalid lines
      writeHistory(["null", "[]", "123", '"str"', "true", "{bad", '{"type":"unknown"}'].join("\n") + "\n");
      expect(bus.getRecent(10)).toEqual([]);

      // Valid lines with limit = 0 preserves existing semantics
      writeHistory(
        `${JSON.stringify({
          id: "evt-1",
          timestamp: "2026-01-01T00:00:00.000Z",
          type: "system",
          source: "test",
          message: "hello",
        })}\n`,
      );
      expect(bus.getRecent(0)).toEqual([]);
    });
  });
});
