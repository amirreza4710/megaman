import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertSafeWorkspacePath } from "../security/pathValidator.js";
import { assertNotSecret } from "../security/secretBlocker.js";
import { ALL_ADAPTERS, getAdapter } from "./adapters/index.js";
import { computeSha256, normalizeLineEndings } from "./hash.js";
import { canWriteSafely, SyncConflictError } from "./overwrite-guard.js";
import type { IdeTarget, RuleAdapter, SyncItemResult, SyncReport } from "./types.js";

export function resolveCanonicalSource(cwd: string, sourcePath?: string): string {
  const requested = sourcePath ?? "BOOT.md";
  const checked = assertSafeWorkspacePath(cwd, requested);

  assertNotSecret(path.basename(requested));
  const canonicalRelative = path.relative(checked.canonicalRoot, checked.resolvedPath);
  assertNotSecret(canonicalRelative);

  if (!checked.exists) {
    if (sourcePath) {
      throw new Error(`Canonical rule source not found: ${canonicalRelative}`);
    }
    throw new Error(
      "Canonical rule source BOOT.md not found in workspace. Create a project BOOT.md from templates/BOOT.template.md, then run megaman sync.",
    );
  }

  return checked.resolvedPath;
}

export function selectAdapters(targets?: IdeTarget[]): readonly RuleAdapter[] {
  if (!targets || targets.length === 0) {
    return ALL_ADAPTERS;
  }
  return targets.map((id) => getAdapter(id));
}

export interface SyncOptions {
  cwd?: string;
  targets?: IdeTarget[];
  dryRun?: boolean;
  sourcePath?: string;
}

export async function syncRules(options: SyncOptions = {}): Promise<SyncReport> {
  const cwd = path.resolve(options.cwd ?? process.cwd());
  const dryRun = Boolean(options.dryRun);
  const canonicalPath = resolveCanonicalSource(cwd, options.sourcePath);
  const canonicalContent = await readFile(canonicalPath, "utf8");
  const canonicalHash = computeSha256(canonicalContent);
  const adapters = selectAdapters(options.targets);

  const results: SyncItemResult[] = [];
  const pending: { adapter: RuleAdapter; existingContent: string | null; nextContent: string }[] = [];
  const conflicts: string[] = [];

  // Inspect every target before writing any, so a conflict leaves the workspace untouched.
  for (const adapter of adapters) {
    const initialCheck = assertSafeWorkspacePath(cwd, adapter.relativePath);
    let existingContent: string | null = null;
    if (initialCheck.exists) {
      try {
        existingContent = await readFile(initialCheck.resolvedPath, "utf8");
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
          throw err;
        }
      }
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

    if (existingContent !== null && !canWriteSafely(adapter, existingContent)) {
      conflicts.push(adapter.relativePath);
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

    pending.push({ adapter, existingContent, nextContent });
  }

  if (conflicts.length > 0) {
    throw new SyncConflictError(conflicts);
  }

  for (const { adapter, existingContent, nextContent } of pending) {
    const preWriteCheck = assertSafeWorkspacePath(cwd, adapter.relativePath);
    await mkdir(path.dirname(preWriteCheck.resolvedPath), { recursive: true });
    const postMkdirCheck = assertSafeWorkspacePath(cwd, adapter.relativePath);
    const targetPath = postMkdirCheck.resolvedPath;
    const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}-${randomBytes(4).toString("hex")}`;

    try {
      await writeFile(tmpPath, nextContent, { encoding: "utf8", flag: "wx" });
      const preRenameCheck = assertSafeWorkspacePath(cwd, adapter.relativePath);
      await rename(tmpPath, preRenameCheck.resolvedPath);
    } catch (err) {
      try {
        await unlink(tmpPath);
      } catch {
        // Ignore cleanup errors
      }
      throw err;
    }

    results.push({
      target: adapter.id,
      path: adapter.relativePath,
      status: existingContent !== null ? "updated" : "created",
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
