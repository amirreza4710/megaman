import { readFile } from "node:fs/promises";
import path from "node:path";
import { assertSafeWorkspacePath } from "../security/pathValidator.js";
import { SecurityError } from "../security/errors.js";
import { computeSha256, decodeExactUtf8, extractSha256, normalizeLineEndings } from "./hash.js";
import { resolveCanonicalSource, selectAdapters } from "./sync-engine.js";
import { managedRender } from "./overwrite-guard.js";
import type { DriftItem, DriftReport, IdeTarget } from "./types.js";

export interface DriftOptions {
  cwd?: string;
  targets?: IdeTarget[];
  sourcePath?: string;
}

export async function detectDrift(options: DriftOptions = {}): Promise<DriftReport> {
  const cwd = path.resolve(options.cwd ?? process.cwd());
  const canonicalPath = resolveCanonicalSource(cwd, options.sourcePath);
  const canonicalContent = decodeExactUtf8(await readFile(canonicalPath));
  if (canonicalContent === null) {
    throw new SecurityError("E_INPUT_INVALID", "Canonical rule source must be valid UTF-8.");
  }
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

    const content = decodeExactUtf8(await readFile(checked.resolvedPath));
    if (content === null) {
      results.push({
        target: adapter.id,
        path: adapter.relativePath,
        status: "drifted",
        expectedHash: canonicalHash,
        actualHash: null,
        note: "rule file is not valid UTF-8",
      });
      continue;
    }
    const managed = managedRender(adapter, content);
    const actualHash = managed === null || managed === undefined ? null : extractSha256(managed);

    if (!actualHash) {
      const contentHash = computeSha256(content);
      if (managed !== undefined && contentHash === canonicalHash) {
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

    // Only the managed block participates in drift comparison. Accept exact
    // legacy trimmed renders of the current source as well as lossless ones.
    const matches = actualHash === canonicalHash && typeof managed === "string" &&
      (managed === adapter.render(canonicalContent, canonicalHash) ||
       normalizeLineEndings(managed) === adapter.render(canonicalContent, canonicalHash) ||
       normalizeLineEndings(managed) === adapter.render(normalizeLineEndings(canonicalContent).trimEnd(), canonicalHash));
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
