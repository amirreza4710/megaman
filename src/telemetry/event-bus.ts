// src/telemetry/event-bus.ts
import { randomBytes } from "node:crypto";
import {
  closeSync,
  constants as fsConstants,
  fstatSync,
  ftruncateSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { SecurityError } from "../security/errors.js";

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
const O_NOFOLLOW = fsConstants.O_NOFOLLOW ?? 0;
const VALID_TELEMETRY_EVENT_TYPES: ReadonlySet<string> = new Set<TelemetryEventType>([
  "tool_call",
  "tool_result",
  "conflict_detected",
  "lint_run",
  "security_alert",
  "system",
]);

function isValidTelemetryEvent(value: unknown): value is TelemetryEvent {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.id !== "string" ||
    typeof candidate.timestamp !== "string" ||
    typeof candidate.source !== "string" ||
    typeof candidate.message !== "string" ||
    typeof candidate.type !== "string" ||
    !VALID_TELEMETRY_EVENT_TYPES.has(candidate.type)
  ) {
    return false;
  }

  if (
    candidate.metadata !== undefined &&
    (typeof candidate.metadata !== "object" ||
      candidate.metadata === null ||
      Array.isArray(candidate.metadata))
  ) {
    return false;
  }

  return true;
}

function isContainedWithin(parentReal: string, childReal: string): boolean {
  const rel = path.relative(parentReal, childReal);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

export class TelemetryEventBus {
  private readonly workspaceRoot: string;
  private readonly filePath: string;
  private readonly maxEvents: number;
  private readonly listeners = new Set<TelemetryListener>();
  private approxLineCount: number | null = null;

  constructor(workspaceDir: string = process.cwd(), maxEvents: number = MAX_EVENTS) {
    const resolvedWorkspace = path.resolve(workspaceDir);
    let canonicalWorkspace: string;
    try {
      canonicalWorkspace = realpathSync(resolvedWorkspace);
    } catch {
      canonicalWorkspace = resolvedWorkspace;
    }
    this.workspaceRoot = canonicalWorkspace;
    this.filePath = path.join(this.workspaceRoot, ".megaman", "activity.jsonl");
    this.maxEvents = maxEvents;
  }

  private assertSafeTelemetryDir(createIfMissing: true): string;
  private assertSafeTelemetryDir(createIfMissing: false): string | null;
  private assertSafeTelemetryDir(createIfMissing: boolean): string | null {
    let canonicalRoot: string;
    try {
      canonicalRoot = realpathSync(this.workspaceRoot);
    } catch {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry workspace root is not accessible");
    }

    const telemetryDir = path.join(canonicalRoot, ".megaman");
    let dirStat;
    try {
      dirStat = lstatSync(telemetryDir);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        if (!createIfMissing) {
          return null;
        }
        try {
          mkdirSync(telemetryDir);
        } catch (mkdirErr) {
          if ((mkdirErr as NodeJS.ErrnoException)?.code !== "EEXIST") {
            throw new SecurityError("E_PATH_FORBIDDEN", "Unable to create telemetry directory");
          }
        }
        try {
          dirStat = lstatSync(telemetryDir);
        } catch {
          throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry directory is not accessible");
        }
      } else {
        throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry directory is not accessible");
      }
    }

    if (dirStat.isSymbolicLink()) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry directory must not be a symbolic link");
    }
    if (!dirStat.isDirectory()) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry directory must be a real directory");
    }

    let realDir: string;
    try {
      realDir = realpathSync(telemetryDir);
    } catch {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry directory cannot be resolved");
    }

    if (!isContainedWithin(canonicalRoot, realDir)) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry directory escapes workspace root");
    }

    return realDir;
  }

  private assertSafeTelemetryFile(telemetryDir: string): { exists: boolean; filePath: string } {
    const candidatePath = path.join(telemetryDir, "activity.jsonl");
    let fileStat;
    try {
      fileStat = lstatSync(candidatePath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        return { exists: false, filePath: candidatePath };
      }
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry log path is not accessible");
    }

    if (fileStat.isSymbolicLink()) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry log file must not be a symbolic link");
    }
    if (!fileStat.isFile()) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry log path must be a regular file");
    }

    let realFile: string;
    try {
      realFile = realpathSync(candidatePath);
    } catch {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry log file cannot be resolved");
    }

    if (!isContainedWithin(telemetryDir, realFile)) {
      throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry log file escapes telemetry directory");
    }

    return { exists: true, filePath: realFile };
  }

  private openSafeRegularFile(filePath: string, flags: number, mode?: number): number {
    let fd: number;
    try {
      fd = openSync(filePath, flags | O_NOFOLLOW, mode);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ELOOP") {
        throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry log file must not be a symbolic link");
      }
      throw err;
    }

    try {
      const fdStat = fstatSync(fd);
      if (!fdStat.isFile()) {
        throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry log path must be a regular file");
      }
    } catch (err) {
      try {
        closeSync(fd);
      } catch {
        // Ignore close errors while unwinding
      }
      throw err;
    }

    return fd;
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

    const telemetryDir = this.assertSafeTelemetryDir(true);
    const { exists, filePath } = this.assertSafeTelemetryFile(telemetryDir);
    if (this.approxLineCount === null && !exists) {
      this.approxLineCount = 0;
    }

    const fd = this.openSafeRegularFile(
      filePath,
      fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_APPEND,
      0o600,
    );
    try {
      writeFileSync(fd, `${JSON.stringify(event)}\n`, "utf8");
    } finally {
      closeSync(fd);
    }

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
    const telemetryDir = this.assertSafeTelemetryDir(false);
    if (!telemetryDir) {
      this.approxLineCount = 0;
      return;
    }

    const { exists, filePath } = this.assertSafeTelemetryFile(telemetryDir);
    if (!exists) {
      this.approxLineCount = 0;
      return;
    }

    let raw: string;
    try {
      const fd = this.openSafeRegularFile(filePath, fsConstants.O_RDONLY);
      try {
        raw = readFileSync(fd, "utf8");
      } finally {
        closeSync(fd);
      }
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
    const verifiedDir = this.assertSafeTelemetryDir(false);
    if (!verifiedDir) {
      this.approxLineCount = 0;
      return;
    }

    const tempPath = path.join(
      verifiedDir,
      `.activity.${process.pid}.${Date.now()}.${randomBytes(6).toString("hex")}.tmp`,
    );

    try {
      const tempFd = this.openSafeRegularFile(
        tempPath,
        fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL,
        0o600,
      );
      try {
        writeFileSync(tempFd, `${kept.join("\n")}\n`, "utf8");
      } finally {
        closeSync(tempFd);
      }

      const targetDir = this.assertSafeTelemetryDir(false);
      if (!targetDir) {
        throw new SecurityError("E_PATH_FORBIDDEN", "Telemetry directory is no longer available");
      }
      const { filePath: verifiedTarget } = this.assertSafeTelemetryFile(targetDir);
      renameSync(tempPath, verifiedTarget);
      this.approxLineCount = kept.length;
    } catch (err) {
      try {
        unlinkSync(tempPath);
      } catch {
        // Ignore cleanup errors
      }
      throw err;
    }
  }

  getRecent(limit: number = this.maxEvents): TelemetryEvent[] {
    const telemetryDir = this.assertSafeTelemetryDir(false);
    if (!telemetryDir) {
      return [];
    }

    const { exists, filePath } = this.assertSafeTelemetryFile(telemetryDir);
    if (!exists) {
      return [];
    }

    let raw: string;
    try {
      const fd = this.openSafeRegularFile(filePath, fsConstants.O_RDONLY);
      try {
        raw = readFileSync(fd, "utf8");
      } finally {
        closeSync(fd);
      }
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return [];
      throw err;
    }

    const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
    const slice = lines.slice(Math.max(0, lines.length - limit));
    const events: TelemetryEvent[] = [];
    for (const line of slice) {
      try {
        const parsed: unknown = JSON.parse(line);
        if (isValidTelemetryEvent(parsed)) {
          events.push(parsed);
        }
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
    const telemetryDir = this.assertSafeTelemetryDir(false);
    if (!telemetryDir) {
      this.approxLineCount = 0;
      return;
    }

    const { exists, filePath } = this.assertSafeTelemetryFile(telemetryDir);
    if (!exists) {
      this.approxLineCount = 0;
      return;
    }

    try {
      const fd = this.openSafeRegularFile(filePath, fsConstants.O_WRONLY);
      try {
        ftruncateSync(fd, 0);
      } finally {
        closeSync(fd);
      }
      this.approxLineCount = 0;
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        this.approxLineCount = 0;
        return;
      }
      throw err;
    }
  }

  getFilePath(): string {
    return this.filePath;
  }
}

export const defaultEventBus = new TelemetryEventBus();
