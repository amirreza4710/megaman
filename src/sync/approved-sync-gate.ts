// Offline host-internal prototype. Not an MCP tool or a Git executor.
import path from "node:path";
import { types } from "node:util";
import { SecurityError } from "../security/errors.js";

const MAX_RECORDS = 1024;
const MAX_TTL_MS = 5 * 60_000;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const BRANCHES = new Set(["main", "develop", "release"]);

interface Scope {
  protocolVersion: 1;
  callerId: string;
  contextId: string;
  workspaceRoot: string;
  gitDirectory: string;
  workspaceIdentity: string;
  gitDirectoryIdentity: string;
  pathFlavor: "posix" | "win32";
  objectFormat: "sha1" | "sha256";
  normalizedOrigin: string;
  branch: string;
  branchRef: string;
}

export type ApprovalScope = Readonly<Scope & (
  | { action: "lookup" }
  | { action: "commit"; currentHead: string; expectedTarget: string }
)>;

interface RecordEntry {
  scope: ApprovalScope;
  issuedAt: number;
  expiresAt: number;
  spent: boolean;
}

interface HostSources {
  // Injected exclusively by the trusted host, not by a model/tool request.
  now: () => number;
  newApprovalId: () => string;
}

function invalid(): never {
  throw new SecurityError("E_INPUT_INVALID", "Invalid exact-sync approval scope");
}

function denied(): never {
  throw new SecurityError("E_AUTH_INVALID", "Exact-sync approval denied");
}

export function ownData(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object") invalid();
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) invalid();
  const entries: Record<string, unknown> = Object.create(null);
  // No inherited fields, symbols, accessors or non-enumerable extras.
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string") invalid();
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) invalid();
    entries[key] = descriptor.value;
  }
  return entries;
}

/** Synchronous host fake boundary. Native Promise rejection is observed
 * solely to prevent an unhandled event, never awaited or authorized.
 * Host callbacks remain trusted and cannot be cancelled here. */
export function rejectAsyncReturn(value: unknown): void {
  if (types.isPromise(value)) {
    void Promise.prototype.then.call(value, undefined, () => undefined);
    denied();
  }
}

function identifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value) && !/[^A-Za-z0-9._:-]/u.test(value);
}

function canonicalRoot(value: unknown, flavor: unknown): value is string {
  if (typeof value !== "string" || value.length > 1024 || /[\u0000-\u001f\u007f]/u.test(value)) return false;
  if (flavor === "posix") {
    return value.startsWith("/") && value.length > 1 && !value.includes("\\") &&
      !value.endsWith("/") && !value.includes("//") && path.posix.normalize(value) === value;
  }
  if (flavor === "win32") {
    // Deliberately refuse UNC/device/drive-relative paths and ambiguous
    // Windows components. The host supplies an already canonical native path.
    if (!/^[A-Z]:\\[^\\]/u.test(value) || /[/<>:"|?*]/u.test(value.slice(2)) ||
        value.endsWith("\\") || value.includes("\\\\") || path.win32.normalize(value) !== value) return false;
    return value.slice(3).split("\\").every(segment =>
      segment.length > 0 && !/[ .]$/u.test(segment) &&
      // Windows treats the stem before an extension (including spaces
      // immediately before the dot) as a DOS device name. Superscript
      // digits ¹²³ are also reserved for COM/LPT.
      !/^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[1-9¹²³]|LPT[1-9¹²³])$/iu.test(
        segment.split(".", 1)[0].replace(/ +$/u, ""),
      ));
  }
  return false;
}

function canonicalHttps(value: unknown): value is string {
  // A narrow canonical subset, not network validation. Reject encoded
  // paths altogether rather than guessing semantic equivalence.
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("https://") ||
      /[\s\u0000-\u001f\u007f\\%@?#]/u.test(value)) return false;
  try {
    const url = new URL(value);
    return url.href === value && url.protocol === "https:" && !!url.hostname &&
      !url.username && !url.password && !url.search && !url.hash &&
      url.pathname.length > 1 && !url.pathname.includes("//") &&
      /^\/[A-Za-z0-9._~/-]+$/u.test(url.pathname);
  } catch {
    return false;
  }
}

export function fullOid(value: unknown, format: unknown): value is string {
  const length = format === "sha1" ? 40 : format === "sha256" ? 64 : 0;
  return typeof value === "string" && value.length === length &&
    !/[^a-f0-9]/u.test(value) && !/^0+$/u.test(value);
}

export function parseScope(input: unknown): ApprovalScope {
  const v = ownData(input);
  const common = ["protocolVersion", "action", "callerId", "contextId", "workspaceRoot", "gitDirectory",
    "workspaceIdentity", "gitDirectoryIdentity", "pathFlavor", "objectFormat", "normalizedOrigin",
    "branch", "branchRef"];
  const keys = v.action === "commit" ? [...common, "currentHead", "expectedTarget"] : common;
  if (Object.keys(v).length !== keys.length || keys.some(key => !Object.hasOwn(v, key))) invalid();
  if (v.protocolVersion !== 1 || (v.action !== "lookup" && v.action !== "commit") ||
      !identifier(v.callerId) || !identifier(v.contextId) ||
      !identifier(v.workspaceIdentity) || !identifier(v.gitDirectoryIdentity) ||
      v.workspaceIdentity === v.gitDirectoryIdentity ||
      !canonicalRoot(v.workspaceRoot, v.pathFlavor) ||
      v.gitDirectory !== (v.pathFlavor === "posix" ? path.posix.join(v.workspaceRoot, ".git") : path.win32.join(v.workspaceRoot, ".git")) ||
      (v.objectFormat !== "sha1" && v.objectFormat !== "sha256") ||
      !canonicalHttps(v.normalizedOrigin) ||
      typeof v.branch !== "string" || !BRANCHES.has(v.branch) ||
      v.branchRef !== `refs/heads/${v.branch}`) invalid();
  if (v.action === "commit" &&
      (!fullOid(v.currentHead, v.objectFormat) || !fullOid(v.expectedTarget, v.objectFormat))) invalid();
  // All accepted fields are primitives; copy and freeze the validated record.
  return Object.freeze({ ...v }) as ApprovalScope;
}

export function equalScope(a: ApprovalScope, b: ApprovalScope): boolean {
  const keys = Object.keys(a) as Array<keyof ApprovalScope>;
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && a[key] === b[key]);
}

/**
 * Trusted-host-only, single-instance lifecycle prototype. issue is called only
 * after independent human authorization by the host; this class cannot prove
 * that authorization or authenticate the supplied identities. IDs are internal
 * references, not bearer authorizations. No I/O, persistence, Git operations,
 * transport or MCP integration. A successful claim is an instantaneous local
 * decision only, not proof of subsequent state or permission to execute Git.
 */
export class ApprovedSyncGateV1 {
  readonly #now: () => number;
  readonly #newApprovalId: () => string;
  readonly #records = new Map<string, RecordEntry>();
  #lastNow = -1;
  #clockFailed = false;
  #busy = false;

  constructor(host: HostSources) {
    this.#now = host.now;
    this.#newApprovalId = host.newApprovalId;
  }

  #readTime(): number {
    if (this.#clockFailed) denied();
    try {
      const now = this.#now();
      if (!Number.isSafeInteger(now) || now < 0 || now < this.#lastNow) denied();
      this.#lastNow = now;
      return now;
    } catch {
      // Fail closed on regression or unreliable trusted clock for this instance.
      this.#clockFailed = true;
      denied();
    }
  }

  #exclusive<T>(fn: () => T): T {
    // Also deny reentrancy from injected callbacks. No await in claim.
    if (this.#busy) denied();
    this.#busy = true;
    try { return fn(); } finally { this.#busy = false; }
  }

  issue(scope: unknown, ttlMs: number): string {
    return this.#exclusive(() => {
      let validated: ApprovalScope;
      try {
        validated = parseScope(scope);
      } catch {
        invalid();
      }
      if (!Number.isSafeInteger(ttlMs) || ttlMs <= 0 || ttlMs > MAX_TTL_MS) invalid();
      if (this.#records.size >= MAX_RECORDS) {
        throw new SecurityError("E_RESOURCE_LIMIT", "Exact-sync approval capacity exhausted");
      }
      const issuedAt = this.#readTime();
      const expiresAt = issuedAt + ttlMs;
      if (!Number.isSafeInteger(expiresAt)) invalid();
      let id: unknown;
      try { id = this.#newApprovalId(); } catch { denied(); }
      if (!identifier(id) || this.#records.has(id)) denied();
      // Keep spent records as tombstones until instance teardown; never evict.
      this.#records.set(id, { scope: validated, issuedAt, expiresAt, spent: false });
      return id;
    });
  }

  #consume(id: unknown, observedScope: unknown): RecordEntry {
    if (!identifier(id)) denied();
    const record = this.#records.get(id);
    if (!record || record.spent) denied();
    // Consume before validating the scope or clock, even on failure.
    record.spent = true;
    this.#assertLive(record);
    let observed: ApprovalScope;
    try { observed = parseScope(observedScope); } catch { denied(); }
    if (!equalScope(record.scope, observed)) denied();
    return record;
  }

  #assertLive(record: RecordEntry): void {
    const now = this.#readTime();
    if (now < record.issuedAt || now >= record.expiresAt) denied();
  }

  claim(id: unknown, observedScope: unknown): true {
    return this.#exclusive(() => {
      this.#consume(id, observedScope);
      return true;
    });
  }

  /**
   * Host-internal synchronous synthetic attempt. Hold the same exclusive
   * lock through the whole callback. Deadline check has no renewal and
   * cannot survive callback return; never expose it to a model/tool.
   * This isn't a bearer lease, a cross-process lock or permission to run Git.
   */
  withClaim(id: unknown, scope: unknown,
    run: (approved: ApprovalScope, assertLive: () => void) => void): void {
    this.#exclusive(() => {
      const record = this.#consume(id, scope);
      let active = true;
      let leaseFailed = false;
      const assertLive = () => {
        if (!active || leaseFailed) denied();
        try {
          this.#assertLive(record);
        } catch {
          leaseFailed = true;
          denied();
        }
      };
      try {
        assertLive();
        // Attach a rejection sink to accidental native Promises, but do
        // not await, authorize their continuation or extend the deadline.
        const result = run(record.scope, assertLive);
        rejectAsyncReturn(result);
        if (result !== undefined) denied();
        // A callback cannot swallow a failed deadline check and return
        // success. Revalidate on normal return even if it never checked.
        assertLive();
      } finally {
        active = false;
      }
    });
  }
}
