import { describe, expect, it } from "vitest";
import { checkForUpdate, compareSemver, isVersionBlocked } from "../../src/cli/update-checker.js";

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
});
