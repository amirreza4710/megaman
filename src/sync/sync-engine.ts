import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_ADAPTERS, getAdapter } from "./adapters/index.js";
import { computeSha256, normalizeLineEndings } from "./hash.js";
import type { IdeTarget, RuleAdapter, SyncItemResult, SyncReport } from "./types.js";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export function resolveCanonicalSource(cwd: string, sourcePath?: string): string {
  if (sourcePath) {
    const resolved = path.resolve(cwd, sourcePath);
    if (!existsSync(resolved)) {
      throw new Error(`Canonical rule source not found: ${resolved}`);
    }
    return resolved;
  }

  const candidates = [
    path.resolve(cwd, "BOOT.md"),
    path.resolve(PACKAGE_ROOT, "BOOT.md"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Canonical rule source BOOT.md not found in ${cwd} or package root`);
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

  for (const adapter of adapters) {
    const targetPath = path.resolve(cwd, adapter.relativePath);
    const exists = existsSync(targetPath);
    const existingContent = exists ? await readFile(targetPath, "utf8") : null;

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

    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, nextContent, "utf8");

    results.push({
      target: adapter.id,
      path: adapter.relativePath,
      status: exists ? "updated" : "created",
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
