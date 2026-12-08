import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { ALL_ADAPTERS, getAdapter } from "./adapters/index.js";
import { computeSha256, normalizeLineEndings } from "./hash.js";
import type { IdeTarget, RuleAdapter, SyncItemResult, SyncReport } from "./types.js";

export function resolveCanonicalSource(cwd: string, sourcePath?: string): string {
  if (sourcePath) {
    const resolved = path.resolve(cwd, sourcePath);
    if (!existsSync(resolved)) {
      throw new Error(`Canonical rule source not found: ${resolved}`);
    }
    return resolved;
  }

  const candidate = path.resolve(cwd, "BOOT.md");
  if (existsSync(candidate)) {
    return candidate;
  }
  throw new Error(
    `Canonical rule source BOOT.md not found in ${cwd}. Create a project BOOT.md from templates/BOOT.template.md, then run megaman sync.`,
  );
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
    let existingContent: string | null = null;
    try {
      existingContent = await readFile(targetPath, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        throw err;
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
    const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`;
    await writeFile(tmpPath, nextContent, "utf8");
    await rename(tmpPath, targetPath);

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
