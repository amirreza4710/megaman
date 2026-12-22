import { afterEach, expect, it, vi } from "vitest";
import { constants } from "node:fs";
import { mkdtemp, open, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseStaticGraph } from "../../src/codegraph/static-parser.js";
vi.mock("node:fs/promises", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs/promises")>();
  return { ...original, open: vi.fn(original.open) };
});
const dirs: string[] = [];
afterEach(async () => {
  vi.mocked(open).mockReset();
  const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
  vi.mocked(open).mockImplementation(actual.open);
  await Promise.all(dirs.splice(0).map(root => rm(root,{recursive:true,force:true,maxRetries:3,retryDelay:100})));
});
it("verifies descriptor identity before reading and closes it on mismatch", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(),"megaman-codegraph-descriptor-"));
  dirs.push(temp);
  const root = await realpath(temp);
  await writeFile(path.join(root,"fixture.ts"),"export const synthetic=1;");
  const original = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
  const read = vi.fn();
  let closed = false;
  vi.mocked(open).mockImplementationOnce(async (file, flags, mode) => {
    const handle = await original.open(file, flags, mode);
    return {
      stat: async () => {
        const real = await handle.stat({bigint:true});
        // Model a mismatching handle identity without opening any external file.
        return {isFile:()=>true,nlink:1n,dev:real.dev,ino:real.ino+1n,size:real.size};
      },
      read,
      close: async () => { try { await handle.close(); } finally { closed=true; } },
    } as unknown as Awaited<ReturnType<typeof open>>;
  });
  await expect(parseStaticGraph(root)).rejects.toThrow("E_PATH_FORBIDDEN");
  expect(read).not.toHaveBeenCalled();
  expect(closed).toBe(true);
  const flags=vi.mocked(open).mock.calls[0][1] as number;
  if (process.platform !== "win32") {
    expect(flags & constants.O_NOFOLLOW).toBe(constants.O_NOFOLLOW);
    expect(flags & constants.O_NONBLOCK).toBe(constants.O_NONBLOCK);
  }
});
