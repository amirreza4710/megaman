import { afterEach, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { indexCodeGraph } from "../../src/codegraph/indexer.js";
const rootDir = path.resolve(import.meta.dirname,"../..");
let root:string|undefined, client:Client|undefined;
afterEach(async()=>{
  try { await client?.close(); }
  finally { if(root) await rm(root,{recursive:true,force:true,maxRetries:3,retryDelay:100}); root=undefined;client=undefined; }
});
it("runs eleven unique stdio tools, queries through the built worker, and never indexes on startup",async()=>{
  root=await mkdtemp(path.join(os.tmpdir(),"megaman-codegraph-stdio-"));
  const transport=new StdioClientTransport({command:process.execPath,args:[path.join(rootDir,"dist/index.js")],cwd:root,env:{MEGAMAN_CODEGRAPH_DB_PATH:""}});
  client=new Client({name:"graph-test",version:"1"});
  await client.connect(transport);
  const {tools}=await client.listTools();
  expect(new Set(tools.map(t=>t.name)).size).toBe(11);
  expect(existsSync(path.join(root,".megaman","state","codegraph.sqlite"))).toBe(false);
  const old=await client.callTool({name:"get_project_status",arguments:{}});
  expect(old.isError).not.toBe(true);
  const soul=await client.callTool({name:"read_megaman_doc",arguments:{docName:"SOUL.md"}});
  expect(soul.isError).not.toBe(true);
  for(const docName of ["SOUL.local.json",".megaman/state/codegraph.sqlite",".megaman/state/codegraph.sqlite-wal",".megaman/state/codegraph.sqlite-shm",".megaman/state/codegraph.sqlite-journal"]) {
    const denied=await client.callTool({name:"read_megaman_doc",arguments:{docName}});
    expect(denied.isError).toBe(true);
  }
  const missing=await client.callTool({name:"codegraph_lookup",arguments:{name:"target"}});
  expect(missing.isError).toBe(true);
  expect(existsSync(path.join(root,".megaman","state","codegraph.sqlite"))).toBe(false);
  const corruptPath=path.join(root,".megaman","state","codegraph.sqlite");
  await mkdir(path.dirname(corruptPath),{recursive:true});
  await writeFile(corruptPath,"synthetic corrupt DB");
  const corrupt=await client.callTool({name:"codegraph_lookup",arguments:{name:"target"}});
  expect(corrupt.isError).toBe(true);
  expect(JSON.stringify(corrupt)).not.toContain(root);
  await rm(corruptPath);
  await writeFile(path.join(root,"target.ts"),"export const target=1;");
  await writeFile(path.join(root,"caller.ts"),"import './target.js';");
  await writeFile(path.join(root,"second.ts"),"import './caller.js';");
  await writeFile(path.join(root,"third.ts"),"import './second.js';");
  await indexCodeGraph(root);
  const result=await client.callTool({name:"codegraph_lookup",arguments:{name:"target"}});
  expect(result.isError).not.toBe(true);
  const blast=await client.callTool({name:"codegraph_blast_radius",arguments:{name:"target"}});
  expect(blast.isError).not.toBe(true);
  expect(JSON.parse((blast.content as Array<{text:string}>)[0].text).results.map((x:{filePath:string})=>x.filePath)).toEqual(["caller.ts","second.ts"]);
  const third=await client.callTool({name:"codegraph_blast_radius",arguments:{name:"target",depth:3}});
  expect(JSON.parse((third.content as Array<{text:string}>)[0].text).results.map((x:{filePath:string})=>x.filePath)).toEqual(["caller.ts","second.ts","third.ts"]);
  for(const filePath of ["../target.ts","/target.ts","C:\\target.ts"]) {
    const invalid=await client.callTool({name:"codegraph_lookup",arguments:{name:"target",filePath}});
    expect(invalid.isError).toBe(true);
  }
  const bad=await client.callTool({name:"codegraph_blast_radius",arguments:{name:"target",depth:4}});
  expect(bad.isError).toBe(true);
},15000);
