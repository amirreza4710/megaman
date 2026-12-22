import { afterEach, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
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
  const missing=await client.callTool({name:"codegraph_lookup",arguments:{name:"target"}});
  expect(missing.isError).toBe(true);
  expect(existsSync(path.join(root,".megaman","state","codegraph.sqlite"))).toBe(false);
  await writeFile(path.join(root,"target.ts"),"export const target=1;");
  await writeFile(path.join(root,"caller.ts"),"import './target.js';");
  await indexCodeGraph(root);
  const result=await client.callTool({name:"codegraph_lookup",arguments:{name:"target"}});
  expect(result.isError).not.toBe(true);
  const blast=await client.callTool({name:"codegraph_blast_radius",arguments:{name:"target"}});
  expect(blast.isError).not.toBe(true);
  expect(JSON.parse((blast.content as Array<{text:string}>)[0].text).results[0].filePath).toBe("caller.ts");
  const bad=await client.callTool({name:"codegraph_blast_radius",arguments:{name:"target",depth:4}});
  expect(bad.isError).toBe(true);
},15000);
