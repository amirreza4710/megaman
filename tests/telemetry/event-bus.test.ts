// tests/telemetry/event-bus.test.ts
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { TelemetryEventBus } from "../../src/telemetry/event-bus.js";

describe("TelemetryEventBus", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "megaman-telemetry-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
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
});
