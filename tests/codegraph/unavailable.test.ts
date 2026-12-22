import { afterEach, expect, it, vi } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { lookup } from "../../src/codegraph/store.js";
vi.mock("node:sqlite",()=>{throw new Error("Synthetic missing sqlite module");});
let root:string|undefined;
afterEach(async()=>{vi.unstubAllEnvs();if(root)await rm(root,{recursive:true,force:true,maxRetries:3,retryDelay:100});root=undefined;});
it("fails closed with structured code when node:sqlite is unavailable without creating state",async()=>{
  root=await mkdtemp(path.join(os.tmpdir(),"megaman-graph-no-sqlite-"));vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH","");
  await mkdir(path.join(root,".megaman","state"),{recursive:true});
  await writeFile(path.join(root,".megaman","state","codegraph.sqlite"),"synthetic");
  await expect(lookup(root,"target",undefined,1)).rejects.toThrow(/E_INPUT_INVALID.*node:sqlite/);
});
