import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { indexCodeGraph } from "../../src/codegraph/indexer.js";
import { blastRadius, lookup, writeSnapshot } from "../../src/codegraph/store.js";
import { parseStaticGraph } from "../../src/codegraph/static-parser.js";
const dirs: string[]=[];
async function fixture() {
  const root=await mkdtemp(path.join(os.tmpdir(),"megaman-codegraph-repair-"));
  dirs.push(root);
  // Windows TEMP can use an 8.3 alias; explicitly configured DB paths must
  // be canonical. Keep runtime link rejection intact and exercise the intended guard.
  return realpath(root);
}
afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(dirs.splice(0).map(root=>rm(root,{recursive:true,force:true,maxRetries:3,retryDelay:100})));
});
describe("codegraph independent repair",()=>{
  it("blocks a different workspace from reading or replacing a configured DB",async()=>{
    const a=await fixture(), b=await fixture(), data=await fixture();
    vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH",path.join(data,"codegraph.sqlite"));
    await writeFile(path.join(a,"a.ts"),"export const onlyA=1;");
    await writeFile(path.join(b,"b.ts"),"export const onlyB=2;");
    const snap=await indexCodeGraph(a);
    await expect(lookup(b,"onlyA",undefined,20)).rejects.toThrow("E_PATH_FORBIDDEN");
    await expect(indexCodeGraph(b)).rejects.toThrow("E_PATH_FORBIDDEN");
    expect((await lookup(a,"onlyA",undefined,20)).snapshot.snapshotId).toBe(snap.snapshotId);
  });
  it("does not remove another writer's lock",async()=>{
    const root=await fixture(), data=await fixture();
    const db=path.join(data,"codegraph.sqlite");
    vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH",db);
    await writeFile(db+".lock","fixture");
    await expect(indexCodeGraph(root)).rejects.toThrow("E_TIMEOUT");
    expect(await readFile(db+".lock","utf8")).toBe("fixture");
  });
  it("leaves the previous snapshot after transaction error",async()=>{
    const root=await fixture();
    vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH","");
    await writeFile(path.join(root,"x.ts"),"export const original=1;");
    const first=await indexCodeGraph(root);
    const graph=await parseStaticGraph(root);
    await expect(writeSnapshot(root,[...graph.nodes,graph.nodes[0]],graph.edges,graph.fileCount)).rejects.toThrow();
    expect((await lookup(root,"original",undefined,1)).snapshot.snapshotId).toBe(first.snapshotId);
    expect((await indexCodeGraph(root)).snapshotId).not.toBe(first.snapshotId);
  });
  it("ignores import-like comments, strings and dynamic imports",async()=>{
    const root=await fixture();
    await writeFile(path.join(root,"x.ts"),["// import './fake.js'","/* export const fake=1; */","const s=\"import './fake.js'\";","const d=import('./fake.js');","import { real } from './real.js';","export const ok=1;"].join("\n"));
    await writeFile(path.join(root,"fake.ts"),"export const fake=1;");
    await writeFile(path.join(root,"real.ts"),"export const real=1;");
    const graph=await parseStaticGraph(root);
    expect(graph.edges.map(x=>[x.fromNodeId,x.toNodeId])).toEqual([["module:x.ts","module:real.ts"]]);
    expect(graph.nodes.filter(n=>n.filePath==="x.ts"&&n.kind==="symbol").map(n=>n.name)).toEqual(["ok"]);
  });
  it("rejects ambiguous exported names; depth, cycles and truncation are explicit",async()=>{
    const root=await fixture(); vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH","");
    await writeFile(path.join(root,"a.ts"),"import './c.js'; export const target=1;");
    await writeFile(path.join(root,"b.ts"),"import './a.js'; export const target=2;");
    await writeFile(path.join(root,"c.ts"),"import './b.js';");
    await indexCodeGraph(root);
    await expect(blastRadius(root,"target",undefined,2,20)).rejects.toThrow("Ambiguous");
    const complete=await blastRadius(root,"target","a.ts",3,2);
    expect(complete.results.map(r=>r.filePath)).toEqual(["b.ts","c.ts"]);
    expect(complete.truncated).toBe(false);
    expect((await blastRadius(root,"target","a.ts",3,1)).truncated).toBe(true);
    await expect(blastRadius(root,"target","a.ts",4,20)).rejects.toThrow("E_INPUT_INVALID");
  });
  it("skips a directory link on Linux and Windows junctions",async()=>{
    const root=await fixture(), outside=await fixture();
    await writeFile(path.join(outside,"outside.ts"),"export const outside=1;");
    await symlink(outside,path.join(root,"linked"),process.platform==="win32"?"junction":"dir");
    const graph=await parseStaticGraph(root);
    expect(graph.nodes).toEqual([]);
  });
  it("rejects a linked database parent before writing",async()=>{
    const root=await fixture(), outside=await fixture();
    await mkdir(path.join(root,".megaman"));
    await symlink(outside,path.join(root,".megaman","state"),process.platform==="win32"?"junction":"dir");
    vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH","");
    await expect(indexCodeGraph(root)).rejects.toThrow("E_PATH_FORBIDDEN");
  });
});
