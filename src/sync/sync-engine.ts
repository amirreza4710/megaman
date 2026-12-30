import { randomBytes } from "node:crypto";
import { constants, type BigIntStats } from "node:fs";
import { link, lstat, mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { assertSafeWorkspacePath } from "../security/pathValidator.js";
import { SecurityError } from "../security/errors.js";
import { assertNotSecret } from "../security/secretBlocker.js";
import { ALL_ADAPTERS, getAdapter } from "./adapters/index.js";
import { computeSha256, decodeExactUtf8, normalizeLineEndings } from "./hash.js";
import { canWriteSafely, containsReservedSyncToken, SyncConflictError } from "./overwrite-guard.js";
import type { IdeTarget, RuleAdapter, SyncItemResult, SyncReport } from "./types.js";

export function resolveCanonicalSource(cwd: string, sourcePath?: string): string {
  const requested = sourcePath ?? "BOOT.md";
  const checked = assertSafeWorkspacePath(cwd, requested);

  assertNotSecret(path.basename(requested));
  const canonicalRelative = path.relative(checked.canonicalRoot, checked.resolvedPath);
  assertNotSecret(canonicalRelative);

  if (!checked.exists) {
    if (sourcePath) {
      throw new SecurityError("E_INPUT_INVALID", "Canonical rule source not found in workspace.");
    }
    throw new SecurityError(
      "E_INPUT_INVALID",
      "Canonical rule source BOOT.md not found in workspace. Create a project BOOT.md from templates/BOOT.template.md, then run megaman sync.",
    );
  }

  return checked.resolvedPath;
}

export function selectAdapters(targets?: IdeTarget[]): readonly RuleAdapter[] {
  if (!targets || targets.length === 0) {
    return ALL_ADAPTERS;
  }
  return [...new Set(targets)].map((id) => getAdapter(id));
}

export interface SyncOptions {
  cwd?: string;
  targets?: IdeTarget[];
  dryRun?: boolean;
  sourcePath?: string;
}

interface TargetSnapshot {
  readonly canonicalRoot: string;
  readonly resolvedPath: string;
  readonly identity: BigIntStats | null;
  readonly bytes: Buffer | null;
}

function sameIdentity(a: BigIntStats, b: BigIntStats): boolean {
  return a.isFile() && b.isFile() && a.dev === b.dev && a.ino === b.ino &&
    a.mode === b.mode && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;
}

function sameSnapshot(a: TargetSnapshot, b: TargetSnapshot): boolean {
  if (a.canonicalRoot !== b.canonicalRoot || a.resolvedPath !== b.resolvedPath) return false;
  if (a.identity === null || b.identity === null) return a.identity === b.identity;
  return sameIdentity(a.identity, b.identity) && a.bytes !== null && b.bytes !== null && a.bytes.equals(b.bytes);
}

async function readTarget(cwd: string, relativePath: string, alreadyWritten: readonly string[]): Promise<TargetSnapshot> {
  const checked = assertSafeWorkspacePath(cwd, relativePath);
  if (!checked.exists) return { ...checked, identity: null, bytes: null };

  // Open first, then verify descriptor type/identity. Recheck the workspace
  // path and descriptor again after reading to detect non-adversarial races.
  const noFollow = constants.O_NOFOLLOW ?? 0;
  const nonBlocking = constants.O_NONBLOCK ?? 0;
  let handle;
  try {
    handle = await open(checked.resolvedPath, constants.O_RDONLY | noFollow | nonBlocking);
    const identity = await handle.stat({ bigint: true });
    const afterOpen = assertSafeWorkspacePath(cwd, relativePath);
    if (!identity.isFile() || !afterOpen.exists || afterOpen.resolvedPath !== checked.resolvedPath ||
        afterOpen.canonicalRoot !== checked.canonicalRoot ||
        !sameIdentity(identity, await lstat(afterOpen.resolvedPath, { bigint: true }))) {
      throw new SyncConflictError([relativePath], alreadyWritten);
    }
    const bytes = await handle.readFile();
    const afterRead = assertSafeWorkspacePath(cwd, relativePath);
    if (!afterRead.exists || afterRead.resolvedPath !== checked.resolvedPath ||
        afterRead.canonicalRoot !== checked.canonicalRoot || BigInt(bytes.length) !== identity.size ||
        !sameIdentity(identity, await handle.stat({ bigint: true })) ||
        !sameIdentity(identity, await lstat(afterRead.resolvedPath, { bigint: true }))) {
      throw new SyncConflictError([relativePath], alreadyWritten);
    }
    return { ...checked, identity, bytes };
  } catch (err) {
    if (["ENOENT", "ELOOP", "ENOTDIR"].includes((err as NodeJS.ErrnoException)?.code ?? "")) {
      throw new SyncConflictError([relativePath], alreadyWritten);
    }
    throw err;
  } finally {
    await handle?.close();
  }
}

export async function syncRules(options: SyncOptions = {}): Promise<SyncReport> {
  const cwd = path.resolve(options.cwd ?? process.cwd());
  const dryRun = Boolean(options.dryRun);
  const canonicalPath = resolveCanonicalSource(cwd, options.sourcePath);
  const canonicalContent = decodeExactUtf8(await readFile(canonicalPath));
  if (canonicalContent === null || containsReservedSyncToken(canonicalContent)) {
    throw new SecurityError("E_INPUT_INVALID", "Canonical rule source must be valid UTF-8 without reserved MEGAMAN marker/footer tokens. Nothing was written.");
  }
  const canonicalHash = computeSha256(canonicalContent);
  const adapters = selectAdapters(options.targets);

  const results: SyncItemResult[] = [];
  const pending: { adapter: RuleAdapter; snapshot: TargetSnapshot; nextContent: string }[] = [];
  const conflicts: string[] = [];

  // Inspect every target before writing any, so a conflict leaves the workspace untouched.
  for (const adapter of adapters) {
    const snapshot = await readTarget(cwd, adapter.relativePath, []);
    const existingContent = snapshot.bytes === null ? null : decodeExactUtf8(snapshot.bytes);
    if (snapshot.resolvedPath === canonicalPath ||
        (snapshot.bytes !== null && existingContent === null) ||
        (existingContent !== null && !canWriteSafely(adapter, existingContent, canonicalContent, canonicalHash))) {
      conflicts.push(adapter.relativePath);
      continue;
    }

    const nextContent = adapter.merge
      ? adapter.merge(existingContent, canonicalContent, canonicalHash)
      : adapter.render(canonicalContent, canonicalHash);

    const normalizedExisting = existingContent !== null ? normalizeLineEndings(existingContent) : null;
    const normalizedNext = normalizeLineEndings(nextContent);

    if (normalizedExisting === normalizedNext) {
      results.push({
        target: adapter.id,
        path: adapter.relativePath,
        status: "unchanged",
        hash: canonicalHash,
      });
      continue;
    }

    if (dryRun) {
      results.push({
        target: adapter.id,
        path: adapter.relativePath,
        status: "would_update",
        hash: canonicalHash,
      });
      continue;
    }

    pending.push({ adapter, snapshot, nextContent });
  }

  if (conflicts.length > 0) {
    throw new SyncConflictError(conflicts);
  }

  const written: string[] = [];
  const assertUnchanged = async (adapter: RuleAdapter, expected: TargetSnapshot) => {
    const current = await readTarget(cwd, adapter.relativePath, written);
    if (!sameSnapshot(expected, current)) throw new SyncConflictError([adapter.relativePath], written);
  };

  // Validate every planned target again before making any rule file changes.
  for (const item of pending) await assertUnchanged(item.adapter, item.snapshot);

  for (const { adapter, snapshot, nextContent } of pending) {
    await assertUnchanged(adapter, snapshot);
    const preWriteCheck = assertSafeWorkspacePath(cwd, adapter.relativePath);
    await mkdir(path.dirname(preWriteCheck.resolvedPath), { recursive: true });
    await assertUnchanged(adapter, snapshot);
    const targetPath = snapshot.resolvedPath;
    const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}-${randomBytes(4).toString("hex")}`;

    let tempCreated = false;
    try {
      const tempHandle = await open(tmpPath, "wx");
      tempCreated = true;
      try { await tempHandle.writeFile(nextContent, "utf8"); }
      finally { await tempHandle.close(); }
      // Last check before replacing a verified file. This is not an atomic
      // compare-and-swap: Node's portable rename API cannot promise that.
      await assertUnchanged(adapter, snapshot);
      if (snapshot.bytes === null) {
        // A newly created user file wins the race: link fails with EEXIST
        // rather than rename-overwriting it. Unsupported filesystems fail closed.
        try {
          await link(tmpPath, targetPath);
        } catch (err) {
          if ((err as NodeJS.ErrnoException)?.code === "EEXIST") {
            throw new SyncConflictError([adapter.relativePath], written);
          }
          throw err;
        }
        written.push(adapter.relativePath);
        await unlink(tmpPath);
      } else {
        await rename(tmpPath, targetPath);
        written.push(adapter.relativePath);
      }
      tempCreated = false;
    } finally {
      if (tempCreated) {
        try { await unlink(tmpPath); } catch { /* Never mask the original error. */ }
      }
    }

    results.push({
      target: adapter.id,
      path: adapter.relativePath,
      status: snapshot.bytes !== null ? "updated" : "created",
      hash: canonicalHash,
    });
  }

  return {
    canonicalPath,
    canonicalHash,
    dryRun,
    results,
  };
}
