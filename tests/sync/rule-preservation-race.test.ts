import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syncRules } from "../../src/sync/sync-engine.js";
import { SyncConflictError } from "../../src/sync/overwrite-guard.js";

const callbacks = vi.hoisted(() => ({
  tempWritten: undefined as undefined | ((file: string) => Promise<void>),
  beforeLink: undefined as undefined | ((file: string) => Promise<void>),
}));
vi.mock("node:fs/promises", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...real,
    open: async (...args: Parameters<typeof real.open>) => {
      const handle = await real.open(...args);
      if (args[1] === "wx" && callbacks.tempWritten) {
        const original = handle.writeFile.bind(handle);
        handle.writeFile = async (...writeArgs: Parameters<typeof original>) => {
          await original(...writeArgs);
          await callbacks.tempWritten?.(String(args[0]));
        };
      }
      return handle;
    },
    link: async (...args: Parameters<typeof real.link>) => {
      await callbacks.beforeLink?.(String(args[1]));
      return real.link(...args);
    },
  };
});

describe("P0 revalidation and non-clobbering creation", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "megaman-race-test-"));
    await writeFile(path.join(dir, "BOOT.md"), "old\n");
  });
  afterEach(async () => {
    callbacks.tempWritten = callbacks.beforeLink = undefined;
    await rm(dir, { recursive: true, force: true });
  });

  it("detected target modification after staging is preserved; earlier completed target named", async () => {
    await syncRules({ cwd: dir, targets: ["cursor", "claude"] });
    const claude = path.join(dir, "CLAUDE.md");
    await writeFile(path.join(dir, "BOOT.md"), "new\n");
    callbacks.tempWritten = async (tmp) => {
      if (tmp.startsWith(claude + ".tmp-")) await writeFile(claude, "MY LIVE EDIT\r\n");
    };
    await expect(syncRules({ cwd: dir, targets: ["cursor", "claude"] })).rejects.toThrow(
      /Earlier targets were written: \.cursor\/rules\/megaman\.mdc/,
    );
    expect(await readFile(claude, "utf8")).toBe("MY LIVE EDIT\r\n");
    expect(await readFile(path.join(dir, ".cursor/rules/megaman.mdc"), "utf8")).toContain("new");
    expect((await readdir(dir)).filter(name => name.includes(".tmp-"))).toEqual([]);
  });

  it("exclusive install never replaces a user file created after the last check", async () => {
    const dest = path.join(dir, ".windsurfrules");
    callbacks.beforeLink = async (file) => {
      if (file === dest) await writeFile(dest, "MY NEW FILE\n");
    };
    await expect(syncRules({ cwd: dir, targets: ["windsurf"] })).rejects.toBeInstanceOf(SyncConflictError);
    expect(await readFile(dest, "utf8")).toBe("MY NEW FILE\n");
    expect((await readdir(dir)).filter(name => name.includes(".tmp-"))).toEqual([]);
    expect(existsSync(path.join(dir, "CLAUDE.md"))).toBe(false);
  });
});
