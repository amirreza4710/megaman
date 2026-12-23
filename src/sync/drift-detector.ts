import { readFile } from "node:fs/promises";
import path from "node:path";
import { assertSafeWorkspacePath } from "../security/pathValidator.js";
import { computeSha256, extractSha256, normalizeLineEndings } from "./hash.js";
import { resolveCanonicalSource, selectAdapters } from "./sync-engine.js";
import type { DriftItem, DriftReport, IdeTarget } from "./types.js";

export interface DriftOptions {
  cwd?: string;
  targets?: IdeTarget[];
  sourcePath?: string;
}

export async function detectDrift(options: DriftOptions = {}): Promise<DriftReport> {
  const cwd = path.resolve(options.cwd ?? process.cwd());
  const canonicalPath = resolveCanonicalSource(cwd, options.sourcePath);
  const canonicalContent = await readFile(canonicalPath, "utf8");
  const canonicalHash = computeSha256(canonicalContent);
  const adapters = selectAdapters(options.targets);

  const results: DriftItem[] = [];

  for (const adapter of adapters) {
    const checked = assertSafeWorkspacePath(cwd, adapter.relativePath);
    if (!checked.exists) {
      results.push({
        target: adapter.id,
        path: adapter.relativePath,
        status: "missing",
        expectedHash: canonicalHash,
        actualHash: null,
      });
      continue;
    }

    const content = await readFile(checked.resolvedPath, "utf8");
    const actualHash = extractSha256(content);

    if (!actualHash) {
      const contentHash = computeSha256(content);
      if (contentHash === canonicalHash) {
        results.push({
          target: adapter.id,
          path: adapter.relativePath,
          status: "synced",
          expectedHash: canonicalHash,
          actualHash: null,
        });
      } else {
        results.push({
          target: adapter.id,
          path: adapter.relativePath,
          status: "drifted",
          expectedHash: canonicalHash,
          actualHash: null,
          note: "hash missing",
        });
      }
      continue;
    }

    const expected = adapter.merge
      ? adapter.merge(content, canonicalContent, canonicalHash)
      : adapter.render(canonicalContent, canonicalHash);
    // The footer is an identifier, not authentication. Compare the actual
    // managed content to the canonical render, preserving user-managed text.
    const matches = actualHash === canonicalHash &&
      normalizeLineEndings(content) === normalizeLineEndings(expected);
    results.push({
      target: adapter.id,
      path: adapter.relativePath,
      status: matches ? "synced" : "drifted",
      expectedHash: canonicalHash,
      actualHash,
      ...(!matches ? { note: "managed content or footer differs" } : {}),
    });
  }

  return {
    canonicalPath,
    canonicalHash,
    inSync: results.every((item) => item.status === "synced"),
    results,
  };
}
