import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { execFileSyncMock } = vi.hoisted(() => ({
  execFileSyncMock: vi.fn(),
}));

vi.mock("node:child_process", () => ({
  execFileSync: execFileSyncMock,
}));

import {
  checkForUpdate,
  compareSemver,
  fetchLatestVersion,
  isVersionBlocked,
  PACKAGE_NAME,
  runSelfUpdate,
  UPDATE_COMMAND,
} from "../../src/cli/update-checker.js";

describe("Native update checker", () => {
  it("compares semver strings accurately", () => {
    expect(compareSemver("0.2.2", "0.2.3")).toBe(-1);
    expect(compareSemver("0.2.3", "0.2.3")).toBe(0);
    expect(compareSemver("0.3.0", "0.2.3")).toBe(1);
    expect(compareSemver("v1.0.0", "0.9.9")).toBe(1);
  });

  it("blocks versions below 0.2.3 and allows 0.2.3+", () => {
    expect(isVersionBlocked("0.2.2")).toBe(true);
    expect(isVersionBlocked("0.1.9")).toBe(true);
    expect(isVersionBlocked("0.2.3")).toBe(false);
    expect(isVersionBlocked("0.2.4")).toBe(false);
  });

  it("returns blocked result for < 0.2.3 even when offline", async () => {
    const res = await checkForUpdate("0.2.2", {
      skipCache: true,
      fetcher: async () => null,
    });
    expect(res).not.toBeNull();
    expect(res?.isBlocked).toBe(true);
    expect(res?.updateCommand).toContain("npm install -g @amirreza4710/megaman-mcp@latest");
  });

  it("returns non-blocking update notice when a newer version exists", async () => {
    const res = await checkForUpdate("0.2.3", {
      skipCache: true,
      fetcher: async () => "0.2.4",
    });
    expect(res).not.toBeNull();
    expect(res?.isBlocked).toBe(false);
    expect(res?.latestVersion).toBe("0.2.4");
  });

  it("returns null when already on latest supported version", async () => {
    const res = await checkForUpdate("0.2.3", {
      skipCache: true,
      fetcher: async () => "0.2.3",
    });
    expect(res).toBeNull();
  });

  it("runs self-update via execFileSync without shell execution and preserves UPDATE_COMMAND", () => {
    execFileSyncMock.mockReset();
    const messages: string[] = [];
    const expectedBin = process.platform === "win32" ? "npm.cmd" : "npm";

    const code = runSelfUpdate((msg) => messages.push(msg));
    expect(code).toBe(0);
    expect(UPDATE_COMMAND).toBe(`npm install -g ${PACKAGE_NAME}@latest --registry https://registry.npmjs.org/`);
    expect(execFileSyncMock).toHaveBeenCalledTimes(1);
    expect(execFileSyncMock).toHaveBeenCalledWith(
      expectedBin,
      ["install", "-g", `${PACKAGE_NAME}@latest`, "--registry", "https://registry.npmjs.org/"],
      { stdio: "inherit" },
    );
    expect(messages.some((m) => m.includes(UPDATE_COMMAND))).toBe(true);
  });
});

function createAbortError(): Error {
  const err = new Error("The operation was aborted.");
  err.name = "AbortError";
  return err;
}

describe("fetchLatestVersion timeout and timer cleanup", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("aborts a stalled response body at 1500ms, resolves to null, and clears timers", async () => {
    let capturedSignal: AbortSignal | undefined;
    let bodyReadStarted = false;
    let settleBody: (() => void) | undefined;

    const fetchMock = vi.fn((_url: string | URL | Request, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return Promise.resolve({
        ok: true,
        json: () => {
          bodyReadStarted = true;
          return new Promise<{ version?: string }>((resolve, reject) => {
            const onAbort = () => reject(createAbortError());
            settleBody = () => {
              capturedSignal?.removeEventListener("abort", onAbort);
              resolve({});
            };
            if (capturedSignal?.aborted) {
              reject(createAbortError());
              return;
            }
            capturedSignal?.addEventListener("abort", onAbort, { once: true });
          });
        },
      } as Response);
    });
    vi.stubGlobal("fetch", fetchMock);

    let settled = false;
    let result: string | null | undefined;
    const promise = fetchLatestVersion().then((value) => {
      settled = true;
      result = value;
      return value;
    });

    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(bodyReadStarted).toBe(true);
      expect(capturedSignal).toBeDefined();

      await vi.advanceTimersByTimeAsync(1499);
      expect(settled).toBe(false);
      expect(capturedSignal?.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      expect(capturedSignal?.aborted).toBe(true);
      expect(settled).toBe(true);
      expect(result).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      settleBody?.();
      await promise;
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("clears the timer on early fetch rejection", async () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error("network failure")));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchLatestVersion();
    expect(result).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("aborts hanging headers at 1500ms, resolves to null, and clears timers", async () => {
    let capturedSignal: AbortSignal | undefined;
    let settleHeaders: (() => void) | undefined;

    const fetchMock = vi.fn((_url: string | URL | Request, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((resolve, reject) => {
        const onAbort = () => reject(createAbortError());
        settleHeaders = () => {
          capturedSignal?.removeEventListener("abort", onAbort);
          resolve({ ok: false } as Response);
        };
        if (capturedSignal?.aborted) {
          reject(createAbortError());
          return;
        }
        capturedSignal?.addEventListener("abort", onAbort, { once: true });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    let settled = false;
    let result: string | null | undefined;
    const promise = fetchLatestVersion().then((value) => {
      settled = true;
      result = value;
      return value;
    });

    try {
      await vi.advanceTimersByTimeAsync(1499);
      expect(settled).toBe(false);
      expect(capturedSignal?.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      expect(capturedSignal?.aborted).toBe(true);
      expect(settled).toBe(true);
      expect(result).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      settleHeaders?.();
      await promise;
    }
  });

  it("clears the timer on non-OK response", async () => {
    const jsonMock = vi.fn();
    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 503,
        json: jsonMock,
      } as unknown as Response),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchLatestVersion();
    expect(result).toBeNull();
    expect(jsonMock).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("returns version and clears the timer on successful JSON response", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ version: "0.4.0" }),
      } as unknown as Response),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchLatestVersion();
    expect(result).toBe("0.4.0");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`https://registry.npmjs.org/${PACKAGE_NAME}/latest`, {
      signal: expect.any(AbortSignal),
      headers: { Accept: "application/json" },
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timer on rejected body/JSON parse", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.reject(new SyntaxError("Unexpected token")),
      } as unknown as Response),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchLatestVersion();
    expect(result).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timer on invalid or missing version", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ version: 123 }),
      } as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);

    expect(await fetchLatestVersion()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);

    expect(await fetchLatestVersion()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("honors a custom timeout across stalled body reading and clears timers", async () => {
    let capturedSignal: AbortSignal | undefined;
    let bodyReadStarted = false;
    let settleBody: (() => void) | undefined;

    const fetchMock = vi.fn((_url: string | URL | Request, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return Promise.resolve({
        ok: true,
        json: () => {
          bodyReadStarted = true;
          return new Promise<{ version?: string }>((resolve, reject) => {
            const onAbort = () => reject(createAbortError());
            settleBody = () => {
              capturedSignal?.removeEventListener("abort", onAbort);
              resolve({});
            };
            if (capturedSignal?.aborted) {
              reject(createAbortError());
              return;
            }
            capturedSignal?.addEventListener("abort", onAbort, { once: true });
          });
        },
      } as Response);
    });
    vi.stubGlobal("fetch", fetchMock);

    let settled = false;
    let result: string | null | undefined;
    const promise = fetchLatestVersion(250).then((value) => {
      settled = true;
      result = value;
      return value;
    });

    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(bodyReadStarted).toBe(true);

      await vi.advanceTimersByTimeAsync(249);
      expect(settled).toBe(false);
      expect(capturedSignal?.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      expect(capturedSignal?.aborted).toBe(true);
      expect(settled).toBe(true);
      expect(result).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      settleBody?.();
      await promise;
    }
  });
});
