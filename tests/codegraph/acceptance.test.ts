import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, expect, it, vi } from "vitest";
import { indexCodeGraph } from "../../src/codegraph/indexer.js";
import { lookup } from "../../src/codegraph/store.js";
import { parseStaticGraph, CODEGRAPH_LIMITS } from "../../src/codegraph/static-parser.js";
import { collectMarkdownFiles } from "../../src/rag/indexer.js";
import { resolveDocPath } from "../../src/tools/index.js";
const repo=path.resolve(import.meta.dirname,"../..");
const dirs:string[]=[];
async function fixture(){
  const p=await mkdtemp(path.join(os.tmpdir(),"megaman-graph-acceptance-"));
  dirs.push(p);
  return realpath(p);
}
afterEach(async()=>{
  vi.unstubAllEnvs();
  await Promise.all(dirs.splice(0).map(root=>rm(root,{recursive:true,force:true,maxRetries:3,retryDelay:100})));
});
it("rejects ambiguous source counterparts and unsupported extensions",async()=>{
  const root=await fixture();
  for(const [name,src] of Object.entries({
    "main.ts":"import './ambiguous.js';\nimport './exact.js';\nimport './data.json';\nimport './unique.js';",
    "ambiguous.ts":"export const a=1;", "ambiguous.tsx":"export const a=2;",
    "exact.js":"export const b=1;", "exact.ts":"export const b=2;",
    "data.json.ts":"export const c=1;", "unique.ts":"export const d=1;"
  })) await writeFile(path.join(root,name),src);
  expect((await parseStaticGraph(root)).edges.filter(e=>e.fromNodeId==="module:main.ts").map(e=>e.toNodeId)).toEqual(["module:exact.js","module:unique.ts"]);
});
it("indexes only complete leading relative imports in JSX/TSX modules",async()=>{
  const root=await fixture();
  for(const [name,src] of Object.entries({
    "component.tsx":`"use client";
import './side';
import type { Model } from './model';
import Default, { Item as Renamed, type Props } from './items';
import * as Helpers from './helpers';
import { Thing } from "@/thing";
export const Component = () => <div>It's a simple view</div>;`,
    "other.jsx":`import { Item } from './items';
const View = () => <div>See import './late'; example here</div>;`,
    "angleString.tsx":`import './side';
const label = "Price < 100";`,
    "angleComment.tsx":`// A comparison: a < b
import './side';
const label = "Price";`,
    "late.tsx":`const View = () => <div>Example</div>;
import './late';`,
    "noSemi.tsx":`import './late'
export const View = () => <div />;`,
    "side.ts":"export const s=1;", "model.ts":"export type Model=string;",
    "items.ts":"export const Item=1; export type Props=number;", "helpers.ts":"export const h=1;",
    "thing.ts":"export const Thing=1;", "late.ts":"export const late=1;"
  })) await writeFile(path.join(root,name),src);
  const g=await parseStaticGraph(root);
  const edges=(name:string)=>g.edges.filter(e=>e.fromNodeId===`module:${name}`).map(e=>e.toNodeId);
  expect(edges("component.tsx")).toEqual(["module:helpers.ts","module:items.ts","module:model.ts","module:side.ts"]);
  expect(edges("other.jsx")).toEqual(["module:items.ts"]);
  expect(edges("angleString.tsx")).toEqual(["module:side.ts"]);
  expect(edges("angleComment.tsx")).toEqual(["module:side.ts"]);
  expect(edges("late.tsx")).toEqual([]);
  expect(edges("noSemi.tsx")).toEqual([]);
  expect(g.nodes.filter(n=>n.filePath==="component.tsx"&&n.kind==="symbol")).toEqual([]);
});
it("indexes type-only re-exports and their relative module edges",async()=>{
  const root=await fixture();
  await writeFile(path.join(root,"types.ts"),"export type Alpha = string;\nexport interface Beta { id: number }\n");
  await writeFile(path.join(root,"index.ts"),"export type { Alpha, Beta as BetaAlias } from './types';\n");
  const graph=await parseStaticGraph(root);
  expect(graph.edges.filter(e=>e.fromNodeId==="module:index.ts").map(e=>e.toNodeId)).toEqual(["module:types.ts"]);
  expect(graph.nodes.filter(n=>n.filePath==="index.ts"&&n.kind==="symbol").map(n=>n.name).sort()).toEqual(["Alpha","BetaAlias"]);
});
it("indexes type-only star re-export edges without treating type aliases as imports",async()=>{
  const root=await fixture();
  await writeFile(path.join(root,"types.ts"),"export type Alpha = string;");
  await writeFile(path.join(root,"index.ts"),"export type * from './types';\nexport type Local = string;\n");
  const graph=await parseStaticGraph(root);
  expect(graph.edges.filter(e=>e.fromNodeId==="module:index.ts").map(e=>e.toNodeId)).toEqual(["module:types.ts"]);
  expect(graph.nodes.filter(n=>n.filePath==="index.ts"&&n.kind==="symbol").map(n=>n.name)).toEqual(["Local"]);
});
it("refuses oversized source and preserves the last snapshot on scan failure",async()=>{
  const root=await fixture();vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH","");
  await writeFile(path.join(root,"original.ts"),"export const original=1;");
  const prior=await indexCodeGraph(root);
  await writeFile(path.join(root,"large.ts"),Buffer.alloc(CODEGRAPH_LIMITS.MAX_FILE_BYTES+1,32));
  await expect(indexCodeGraph(root)).rejects.toThrow("E_RESOURCE_LIMIT");
  expect((await lookup(root,"original",undefined,10)).snapshot.snapshotId).toBe(prior.snapshotId);
});
it("does not put a configured graph inside package or source directories",async()=>{
  const root=await fixture();const dest=path.join(root,"dist","codegraph.sqlite");
  vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH",dest);
  await expect(indexCodeGraph(root)).rejects.toThrow("E_PATH_FORBIDDEN");
  expect(existsSync(dest)).toBe(false);
  expect(existsSync(path.dirname(dest))).toBe(false);
});
it("isolates a real, externally configured synthetic graph database from documents and RAG",async()=>{
  const root=await fixture(), data=await fixture();
  const db=path.join(data,"codegraph.sqlite");
  vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH",db);
  await writeFile(path.join(root,"src.ts"),"export const exported=1;");
  await writeFile(path.join(root,"AGENTS.md"),"public note");
  await indexCodeGraph(root);
  expect(existsSync(db)).toBe(true);
  expect((await lookup(root,"exported",undefined,10)).results.length).toBe(1);
  expect(await collectMarkdownFiles(root)).toEqual(["AGENTS.md"]);
  expect(()=>resolveDocPath(db,root)).toThrow(/E_PATH_FORBIDDEN|E_INPUT_INVALID/);
  expect(()=>resolveDocPath(path.relative(root,db),root)).toThrow(/E_PATH_FORBIDDEN|E_INPUT_INVALID/);
  await mkdir(path.join(root,".megaman","state"),{recursive:true});
  execFileSync("git",["init","-q",root]);
  await writeFile(path.join(root,".gitignore"),readFileSync(path.join(repo,".gitignore"),"utf8"));
  await writeFile(path.join(root,"SOUL.local.json"),'{"version":1}');
  await writeFile(path.join(root,".megaman","state","codegraph.sqlite"),await readFile(db));
  expect(execFileSync("git",["-C",root,"status","--short","--untracked-files=all"],{encoding:"utf8"})).not.toMatch(/SOUL\.local\.json|\.sqlite/);
});
it("npm pack independently excludes local profile, SQLite and sidecars even under dist",async()=>{
  const root=await fixture();
  await writeFile(path.join(root,"package.json"),readFileSync(path.join(repo,"package.json"),"utf8"));
  await mkdir(path.join(root,"dist","nested"),{recursive:true});
  await mkdir(path.join(root,"templates"),{recursive:true});
  await mkdir(path.join(root,".megaman","state"),{recursive:true});
  for(const f of ["SOUL.md","templates/SOUL.local.template.json","dist/index.js","SOUL.local.json","dist/nested/SOUL.local.json"]) await writeFile(path.join(root,f),"fixture");
  for (const dir of ["dist/nested",".megaman/state"]) for(const suffix of ["","-wal","-shm","-journal",".lock"]) await writeFile(path.join(root,dir,"codegraph.sqlite"+suffix),"fixture");
  const cmd=process.platform==="win32"?process.execPath:"npm";
  const args=process.platform==="win32"?[process.env.npm_execpath!,"pack","--dry-run","--json","--ignore-scripts"]:["pack","--dry-run","--json","--ignore-scripts"];
  const packed=JSON.parse(execFileSync(cmd,args,{cwd:root,encoding:"utf8"}))[0];
  const entries=packed.files.map((f:{path:string})=>f.path);
  expect(entries).toContain("SOUL.md");
  expect(entries).toContain("templates/SOUL.local.template.json");
  expect(entries).not.toContain("SOUL.local.json");
  expect(entries).not.toContain("dist/nested/SOUL.local.json");
  expect(entries.filter((p:string)=>/\.sqlite(?:[-.]|$)|\.megaman\/state/.test(p))).toEqual([]);
});
it("retains the previous committed snapshot after an actual writer exits before commit",async()=>{
  const root=await fixture(), harness=await fixture();vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH","");
  await writeFile(path.join(root,"original.ts"),"export const original=1;");
  const prior=await indexCodeGraph(root);
  await writeFile(path.join(root,"original.ts"),"export const replacement=2;");
  const script=path.join(harness,"interrupt.mjs");
  await writeFile(script,`
    import { DatabaseSync } from "node:sqlite";
    import { indexCodeGraph } from ${JSON.stringify(pathToFileURL(path.join(repo,"dist","codegraph","indexer.js")).href)};
    const exec=DatabaseSync.prototype.exec;
    DatabaseSync.prototype.exec=function(sql) {
      if(sql==="COMMIT") process.exit(71);
      return exec.call(this,sql);
    };
    await indexCodeGraph(process.cwd());
  `);
  const child=spawnSync(process.execPath,[script],{cwd:root,encoding:"utf8",timeout:15000,env:{...process.env,MEGAMAN_CODEGRAPH_DB_PATH:""}});
  expect(child.status).toBe(71);
  expect(existsSync(path.join(root,".megaman","state","codegraph.sqlite.lock"))).toBe(true);
  await expect(indexCodeGraph(root)).rejects.toThrow("E_TIMEOUT");
  expect((await lookup(root,"original",undefined,10)).snapshot.snapshotId).toBe(prior.snapshotId);
  expect((await lookup(root,"replacement",undefined,10)).results).toEqual([]);
},20000);
