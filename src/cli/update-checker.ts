import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

export const MIN_SUPPORTED_VERSION = "0.2.3";
export const PACKAGE_NAME = "@amirreza4710/megaman-mcp";
export const UPDATE_COMMAND = `npm install -g ${PACKAGE_NAME}@latest --registry https://registry.npmjs.org/`;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const STRICT_SEMVER_RE = /^\d+\.\d+\.\d+$/;

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  isBlocked: boolean;
  updateCommand: string;
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export function isVersionBlocked(currentVersion: string, minVersion: string = MIN_SUPPORTED_VERSION): boolean {
  return compareSemver(currentVersion, minVersion) < 0;
}

interface CachedCheck {
  checkedAt: number;
  latestVersion: string;
}

function getCachePath(): string {
  return path.join(homedir(), ".megaman", "update-check.json");
}

export async function fetchLatestVersion(timeoutMs = 1500): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://registry.npmjs.org/${PACKAGE_NAME}/latest`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: string };
    return typeof data.version === "string" ? data.version : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkForUpdate(
  currentVersion: string,
  opts: { skipCache?: boolean; fetcher?: () => Promise<string | null> } = {},
): Promise<UpdateCheckResult | null> {
  const blocked = isVersionBlocked(currentVersion);
  const cachePath = getCachePath();
  let latestVersion: string | null = null;

  if (!opts.skipCache) {
    try {
      const cached = JSON.parse(readFileSync(cachePath, "utf8")) as Partial<CachedCheck> | null;
      if (
        cached !== null &&
        typeof cached === "object" &&
        typeof cached.checkedAt === "number" &&
        Number.isFinite(cached.checkedAt)
      ) {
        const age = Date.now() - cached.checkedAt;
        if (
          0 <= age &&
          age < CACHE_TTL_MS &&
          typeof cached.latestVersion === "string" &&
          STRICT_SEMVER_RE.test(cached.latestVersion)
        ) {
          latestVersion = cached.latestVersion;
        }
      }
    } catch {
      // ignore missing or corrupt cache
    }
  }

  if (!latestVersion) {
    const fetched = await (opts.fetcher ? opts.fetcher() : fetchLatestVersion());
    if (fetched && STRICT_SEMVER_RE.test(fetched)) {
      latestVersion = fetched;
      if (!opts.skipCache) {
        try {
          mkdirSync(path.dirname(cachePath), { recursive: true });
          const tmpPath = `${cachePath}.tmp-${process.pid}-${Date.now()}`;
          writeFileSync(tmpPath, JSON.stringify({ checkedAt: Date.now(), latestVersion }), "utf8");
          renameSync(tmpPath, cachePath);
        } catch {
          // ignore cache write errors
        }
      }
    }
  }

  if (!latestVersion) {
    return blocked
      ? { currentVersion, latestVersion: MIN_SUPPORTED_VERSION, isBlocked: true, updateCommand: UPDATE_COMMAND }
      : null;
  }

  if (compareSemver(latestVersion, currentVersion) > 0 || blocked) {
    return {
      currentVersion,
      latestVersion,
      isBlocked: blocked,
      updateCommand: UPDATE_COMMAND,
    };
  }

  return null;
}

export function runSelfUpdate(out: (msg: string) => void = console.log): number {
  out(`Updating ${PACKAGE_NAME} via: ${UPDATE_COMMAND}`);
  const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
  try {
    execFileSync(
      npmBin,
      ["install", "-g", `${PACKAGE_NAME}@latest`, "--registry", "https://registry.npmjs.org/"],
      { stdio: "inherit" },
    );
    out("Megaman updated successfully.");
    return 0;
  } catch (err) {
    out(`Update failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}
