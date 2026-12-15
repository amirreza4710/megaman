// src/telemetry/event-bus.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import path from "node:path";

export type TelemetryEventType =
  | "tool_call"
  | "tool_result"
  | "conflict_detected"
  | "lint_run"
  | "security_alert"
  | "system";

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  type: TelemetryEventType;
  source: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export type TelemetryListener = (event: TelemetryEvent) => void;

const MAX_EVENTS = 500;

export class TelemetryEventBus {
  private readonly filePath: string;
  private readonly maxEvents: number;
  private readonly listeners = new Set<TelemetryListener>();
  private approxLineCount: number | null = null;

  constructor(workspaceDir: string = process.cwd(), maxEvents: number = MAX_EVENTS) {
    this.filePath = path.resolve(workspaceDir, ".megaman", "activity.jsonl");
    this.maxEvents = maxEvents;
  }

  private ensureDir(): void {
    const dir = path.dirname(this.filePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  }

  emit(
    input: Omit<TelemetryEvent, "id" | "timestamp"> & {
      id?: string;
      timestamp?: string;
    },
  ): TelemetryEvent {
    const event: TelemetryEvent = {
      id: input.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: input.timestamp ?? new Date().toISOString(),
      type: input.type,
      source: input.source,
      message: input.message,
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
    };

    this.ensureDir();
    if (this.approxLineCount === null && !existsSync(this.filePath)) {
      this.approxLineCount = 0;
    }
    appendFileSync(this.filePath, `${JSON.stringify(event)}\n`, "utf8");
    if (this.approxLineCount === null) {
      this.trimToMax();
    } else {
      this.approxLineCount++;
      if (this.approxLineCount > this.maxEvents) {
        this.trimToMax();
      }
    }

    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Isolate listener failures from event emission
      }
    }

    return event;
  }

  private trimToMax(): void {
    let raw: string;
    try {
      raw = readFileSync(this.filePath, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        this.approxLineCount = 0;
        return;
      }
      throw err;
    }
    const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (lines.length <= this.maxEvents) {
      this.approxLineCount = lines.length;
      return;
    }
    const kept = lines.slice(lines.length - this.maxEvents);
    writeFileSync(this.filePath, `${kept.join("\n")}\n`, "utf8");
    this.approxLineCount = kept.length;
  }

  getRecent(limit: number = this.maxEvents): TelemetryEvent[] {
    let raw: string;
    try {
      raw = readFileSync(this.filePath, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return [];
      throw err;
    }
    const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
    const slice = lines.slice(Math.max(0, lines.length - limit));
    const events: TelemetryEvent[] = [];
    for (const line of slice) {
      try {
        events.push(JSON.parse(line) as TelemetryEvent);
      } catch {
        // Skip malformed JSONL lines
      }
    }
    return events;
  }

  subscribe(listener: TelemetryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  clear(): void {
    this.approxLineCount = 0;
    try {
      writeFileSync(this.filePath, "", "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        throw err;
      }
    }
  }

  getFilePath(): string {
    return this.filePath;
  }
}

export const defaultEventBus = new TelemetryEventBus();
