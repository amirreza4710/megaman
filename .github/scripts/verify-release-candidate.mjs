/** Release verification only: packs/installs a local artifact; never publishes or tags. */
import { execFileSync, spawn } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { constants } from "node:fs";
import { request as httpRequest } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { lstat, mkdtemp, mkdir, open, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { list, extract } from "tar";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const npm = process.env.npm_execpath;
if (!npm || !path.isAbsolute(npm)) throw new Error("Run with npm run release:preflight");
const source = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
const expectedManifest = JSON.parse(await readFile(path.join(ROOT, "mcp-manifest.json"), "utf8"));
const releaseManifest = JSON.parse(await readFile(path.join(ROOT, "docs/release-manifest.json"), "utf8"));
if (!/^\d+\.\d+\.\d+$/.test(source.version)) throw new Error("Stable SemVer required");
const changelog = await readFile(path.join(ROOT,"CHANGELOG.md"),"utf8");
if (!changelog.split(/\r?\n/).some(line => line.startsWith("## ["+source.version+"]"))) throw new Error("Release changelog section missing");
await readFile(path.join(ROOT,"docs","RELEASE_NOTES_v"+source.version+".md"),"utf8");
if (releaseManifest.version !== source.version || releaseManifest.toolCount !== 11) throw new Error("Site release metadata drift");

// Refuse a temp directory inside the checkout or any Git working tree before
// creating a fixture. Only inspect ancestor .git metadata, never contents.
async function assertSafeFixtureDirectory(directory) {
  const canonical = await realpath(directory);
  const relative = path.relative(await realpath(ROOT), canonical);
  invariant(canonical === directory &&
    (path.isAbsolute(relative) || relative === ".." || relative.startsWith(".." + path.sep)),
    "Unsafe candidate fixture location");
  for (let current = canonical; ; current = path.dirname(current)) {
    try {
      await lstat(path.join(current, ".git"));
    } catch (error) {
      invariant(error.code === "ENOENT", "Cannot verify candidate fixture ancestor metadata");
      if (path.dirname(current) === current) return;
      continue;
    }
    throw new Error("Candidate fixture is inside a Git repository");
  }
}
const tempParent = await realpath(os.tmpdir());
await assertSafeFixtureDirectory(tempParent);
const root = await mkdtemp(path.join(tempParent, "megaman-release-gate-"));
const rootIdentity = await lstat(root, { bigint: true });
invariant(rootIdentity.isDirectory() && !rootIdentity.isSymbolicLink() && rootIdentity.ino !== 0n,
  "Unsafe candidate fixture identity");
const expectedBins = {
  "megaman": "dist/cli.js",
  "megaman-mcp": "dist/index.js",
  "megaman-codegraph-index": "dist/cli/codegraph-index.js",
};
const exactRoot = new Set([
  "LICENSE", "README.md", "README.en.md", "README.ar.md", "SOUL.md",
  "package.json", "server.json", "mcp-manifest.json",
  "templates/BOOT.template.md", "templates/SOUL.local.template.json",
]);
const required = [...exactRoot, ...Object.values(expectedBins),
  "dist/soul/soul-loader.js", "dist/soul/soul-schema.js",
  "dist/mcp/authenticated-http.js", "dist/codegraph/indexer.js"];

function invariant(condition, message) { if (!condition) throw new Error(message); }
function runNpm(args, cwd) {
  return execFileSync(process.execPath, [npm, ...args], {
    cwd, encoding: "utf8", timeout: 180_000, maxBuffer: 4 * 1024 * 1024,
  });
}
function runNode(args, cwd, env) {
  return execFileSync(process.execPath, args, {
    cwd, env, encoding: "utf8", timeout: 30_000, killSignal: "SIGKILL", maxBuffer: 256 * 1024,
  });
}
function fixtureEnv(home) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    ["PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC"].includes(key.toUpperCase())));
  return { ...env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home,
    TMPDIR: home, TEMP: home, TMP: home, MEGAMAN_CODEGRAPH_DB_PATH: "" };
}
function bounded(promise, timeout, message) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeout);
  })]).finally(() => clearTimeout(timer));
}

// A fresh owned installed stdio child, with actual process/pipe closure.
// Unlike a reconnect on the same transport, each invocation proves a fresh
// process. Forced termination is failure cleanup, never a positive result.
async function graphStdio(bin, workspace, env, scenario) {
  await assertSafeFixtureDirectory(workspace);
  await assertSafeFixtureDirectory(env.HOME);
  const child = spawn(process.execPath, [bin], {
    cwd: workspace, env, stdio: ["pipe", "pipe", "pipe"], windowsHide: true,
  });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  let sequence = 0, pending, failure, primaryFailure = false, outputBytes = 0;
  function fail(message) {
    failure ??= new Error(message);
    pending?.reject(failure);
  }
  function count(chunk) {
    outputBytes += chunk.length;
    if (outputBytes > 256 * 1024) {
      fail("Installed graph stdio output exceeded fixture budget");
      child.kill("SIGKILL");
    }
  }
  child.stdout.on("data", count);
  child.stderr.on("data", count);
  child.on("error", () => fail("Installed graph stdio process failed"));
  for (const pipe of [child.stdin, child.stdout, child.stderr]) {
    pipe.on("error", () => fail("Installed graph stdio pipe failed"));
  }
  const closed = new Promise(resolve => child.once("close", (code, signal) => {
    if (pending) fail("Installed graph stdio closed during request");
    resolve({ code, signal });
  }));
  lines.on("line", line => {
    try {
      const message = JSON.parse(line);
      invariant(message.jsonrpc === "2.0" && pending && message.id === pending.id &&
        message.error === undefined && Object.hasOwn(message, "result"), "Invalid stdio response");
      pending.resolve(message.result);
    } catch {
      fail("Malformed or unexpected installed graph stdio response");
    }
  });
  async function request(method, params) {
    if (failure) throw failure;
    invariant(!pending, "Unexpected concurrent graph request");
    const id = ++sequence;
    try {
      return await bounded(new Promise((resolve, reject) => {
        pending = { id, resolve, reject };
        child.stdin.write(JSON.stringify({jsonrpc:"2.0",id,method,params}) + "\n");
      }), 15_000, "Installed graph stdio request timed out");
    } finally { pending = undefined; }
  }
  try {
    const initialized = await request("initialize", {
      protocolVersion: "2024-11-05", capabilities: {},
      clientInfo: {name:"release-graph-e2e",version:"1"},
    });
    invariant(initialized.protocolVersion === "2024-11-05", "Installed graph stdio protocol mismatch");
    child.stdin.write(JSON.stringify({jsonrpc:"2.0",method:"notifications/initialized"}) + "\n");
    return await scenario(request);
  } catch (error) {
    primaryFailure = true;
    throw error;
  } finally {
    child.stdin.end();
    try {
      const exit = await bounded(closed, 2_000, "Installed graph stdio did not close normally");
      if (!primaryFailure) {
        if (failure) throw failure;
        invariant(exit.code === 0 && exit.signal === null, "Installed graph stdio exit was not successful");
      }
    } catch (closeFailure) {
      try {
        child.kill("SIGKILL");
        await bounded(closed, 3_000, "Installed graph stdio termination failed");
      } catch {
        console.error("Installed graph stdio cleanup could not establish process closure");
      }
      if (!primaryFailure) throw closeFailure;
    } finally { lines.close(); }
  }
}
function parseGraphJson(text, message) {
  try { return JSON.parse(text); }
  catch { throw new Error(message); }
}
function graphToolJson(result) {
  invariant(result.isError !== true && result.content?.length === 1 &&
    result.content[0]?.type === "text" && typeof result.content[0].text === "string",
    "Installed graph tool returned an unexpected error or content");
  return parseGraphJson(result.content[0].text, "Installed graph tool returned malformed JSON");
}
// Bounded evidence for this two-file synthetic snapshot only. Never follow
// a database link or expose raw contents in an assertion failure. Identity
// rechecks are defense in depth, not an atomic concurrent-writer sandbox.
const MAX_GRAPH_EVIDENCE_BYTES = 4 * 1024 * 1024;
function sameIdentity(a, b) {
  return a.dev > 0n && a.ino > 0n && a.dev === b.dev && a.ino === b.ino;
}
async function graphDirectoryIdentity(directory) {
  const stat = await lstat(directory, { bigint: true });
  invariant(stat.isDirectory() && !stat.isSymbolicLink() && sameIdentity(stat, stat) &&
    await realpath(directory) === directory, "Invalid synthetic graph evidence directory");
  return stat;
}
function regularEvidenceFile(stat) {
  return stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1n && sameIdentity(stat, stat) &&
    stat.size > 0n && stat.size <= BigInt(MAX_GRAPH_EVIDENCE_BYTES);
}
function sameEvidenceFile(a, b) {
  return regularEvidenceFile(a) && regularEvidenceFile(b) && sameIdentity(a, b) &&
    a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;
}
async function readGraphEvidence(workspace) {
  const metadata = path.join(workspace, ".megaman");
  const state = path.join(metadata, "state");
  const database = path.join(state, "codegraph.sqlite");
  let handle;
  try {
    try {
      const relative = path.relative(root, workspace);
      invariant(relative && !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep),
        "Synthetic graph evidence is outside the owned fixture");
      const directories = [workspace, metadata, state];
      const initialDirectories = await Promise.all(directories.map(graphDirectoryIdentity));
      // Open before making any file-specific path decision. POSIX needs
      // both no-follow and nonblocking flags (a substituted FIFO must not
      // block before fstat). Windows may lack these constants: never read
      // contents there until descriptor type, identity and canonical path
      // checks all succeed. The owned fixture is not an atomic sandbox.
      const noFollow = constants.O_NOFOLLOW ?? 0;
      const nonBlocking = constants.O_NONBLOCK ?? 0;
      invariant(process.platform === "win32" || (noFollow !== 0 && nonBlocking !== 0),
        "Required synthetic graph descriptor flags unavailable");
      handle = await open(database, constants.O_RDONLY | noFollow | nonBlocking);
      const opened = await handle.stat({ bigint: true });
      invariant(regularEvidenceFile(opened) &&
        sameEvidenceFile(opened, await lstat(database, { bigint: true })) &&
        await realpath(database) === database, "Invalid opened synthetic graph evidence file");
      for (let i = 0; i < directories.length; i++) {
        invariant(sameIdentity(initialDirectories[i], await graphDirectoryIdentity(directories[i])),
          "Synthetic graph evidence directory changed");
      }
      invariant(isDeepStrictEqual((await readdir(metadata)).sort(), ["state"]) &&
        isDeepStrictEqual((await readdir(state)).sort(), ["codegraph.sqlite"]),
        "Unexpected synthetic graph evidence inventory");

      const bytes = Buffer.alloc(Number(opened.size));
      let offset = 0;
      while (offset < bytes.length) {
        const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
        invariant(bytesRead > 0, "Synthetic graph evidence was truncated");
        offset += bytesRead;
      }
      const extra = Buffer.alloc(1);
      invariant((await handle.read(extra, 0, 1, offset)).bytesRead === 0,
        "Synthetic graph evidence grew during reading");
      invariant(sameEvidenceFile(opened, await handle.stat({ bigint: true })) &&
        sameEvidenceFile(opened, await lstat(database, { bigint: true })) &&
        await realpath(database) === database, "Synthetic graph evidence file changed after reading");
      for (let i = 0; i < directories.length; i++) {
        invariant(sameIdentity(initialDirectories[i], await graphDirectoryIdentity(directories[i])),
          "Synthetic graph evidence directory changed");
      }
      invariant(isDeepStrictEqual((await readdir(metadata)).sort(), ["state"]) &&
        isDeepStrictEqual((await readdir(state)).sort(), ["codegraph.sqlite"]),
        "Unexpected synthetic graph evidence inventory");
      return { bytes, identity: opened };
    } finally { await handle?.close(); }
  } catch {
    throw new Error("Installed synthetic graph database evidence invalid or unavailable");
  }
}
// Read the SDK request stream under the same deadline as the network
// request. Do not aggregate a chunk that would exceed the 16 KiB cap.
async function boundedHttpBody(incoming, signal) {
  if (!incoming.body) {
    invariant(!signal.aborted, "Synthetic HTTP request aborted");
    return Buffer.alloc(0);
  }
  const reader = incoming.body.getReader();
  const chunks = [];
  let size = 0, rejectAbort;
  const aborted = new Promise((_,reject) => { rejectAbort = reject; });
  const abort = () => rejectAbort(new Error("Synthetic HTTP request body aborted"));
  // Attach a rejection handler even if the stream is already aborted.
  void aborted.catch(() => {});
  signal.addEventListener("abort",abort,{once:true});
  try {
    invariant(!signal.aborted, "Synthetic HTTP request aborted");
    while (true) {
      const {value,done} = await Promise.race([reader.read(),aborted]);
      if (done) break;
      invariant(value instanceof Uint8Array && value.byteLength <= 16 * 1024 - size,
        "Synthetic HTTP request exceeded fixture budget");
      size += value.byteLength;
      chunks.push(Buffer.from(value));
    }
    invariant(!signal.aborted,"Synthetic HTTP request aborted");
    return Buffer.concat(chunks,size);
  } catch {
    // Cancellation is requested even if an uncooperative stream never
    // settles its underlying cancel promise; do not await that promise.
    void reader.cancel().catch(() => {});
    throw new Error("Synthetic HTTP request body rejected");
  } finally {
    signal.removeEventListener("abort",abort);
    reader.releaseLock();
  }
}
// Direct loopback fetch for the installed SDK transport: no ambient proxy,
// redirect, alternate host/port or unbounded response body. Preserve actual
// HTTP requests/streamable-SSE responses rather than mocking the transport.
function fixtureLoopbackFetch(port) {
  invariant(Number.isInteger(port) && port > 0 && port <= 65535, "Invalid synthetic HTTP port");
  const origin = "http://127.0.0.1:" + port;
  return async (input, init) => {
    const incoming = new Request(input, init);
    const url = new URL(incoming.url);
    invariant(url.origin === origin && !url.username && !url.password && !url.search && !url.hash &&
      (url.pathname === "/mcp" || url.pathname === "/healthz") &&
      ["GET","POST","DELETE"].includes(incoming.method), "Synthetic HTTP destination rejected");
    const signal = AbortSignal.any([incoming.signal, AbortSignal.timeout(10_000)]);
    const body = await boundedHttpBody(incoming,signal);
    const headers = Object.fromEntries(incoming.headers);
    if (body.length) headers["content-length"] = String(body.length);
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error("Synthetic loopback HTTP request failed"));
      const req = httpRequest({hostname:"127.0.0.1",port,path:url.pathname,method:incoming.method,
        agent:false,headers,signal}, res => {
        const chunks = [];
        let size = 0;
        res.on("error", fail);
        res.on("aborted", fail);
        res.on("data", chunk => {
          size += chunk.length;
          if (size > 256 * 1024) {
            fail();
            req.destroy();
          } else chunks.push(chunk);
        });
        res.on("end", () => {
          try {
            invariant(res.statusCode >= 200 && res.statusCode <= 599 &&
              !(res.statusCode >= 300 && res.statusCode < 400), "Synthetic HTTP response rejected");
            const responseHeaders = new Headers();
            for (let i=0; i<res.rawHeaders.length; i+=2) {
              responseHeaders.append(res.rawHeaders[i],res.rawHeaders[i+1]);
            }
            const content = [204,205,304].includes(res.statusCode) ? null : Buffer.concat(chunks);
            resolve(new Response(content,{status:res.statusCode,headers:responseHeaders}));
          } catch { fail(); }
        });
      });
      req.on("error", fail);
      req.end(body.length ? body : undefined);
    });
  };
}

// Documents are tiny synthetic fixtures. Apply the same descriptor-first
// discipline as graph evidence (never read a linked/replaced/oversized file).
async function readHttpFixtureDocument(docs, name, expected) {
  const file = path.join(docs,name);
  let handle;
  try {
    try {
      invariant(["BOOT.md","NOTE.md","UNSHARED.md"].includes(name), "Unexpected synthetic HTTP document");
      const initial = await graphDirectoryIdentity(docs);
      const noFollow = constants.O_NOFOLLOW ?? 0, nonBlocking = constants.O_NONBLOCK ?? 0;
      invariant(process.platform === "win32" || (noFollow !== 0 && nonBlocking !== 0),
        "Required synthetic HTTP descriptor flags unavailable");
      handle = await open(file,constants.O_RDONLY | noFollow | nonBlocking);
      const opened = await handle.stat({bigint:true});
      invariant(regularEvidenceFile(opened) && opened.size === BigInt(expected.length) &&
        expected.length <= 4096 && sameEvidenceFile(opened,await lstat(file,{bigint:true})) &&
        await realpath(file) === file &&
        sameIdentity(initial,await graphDirectoryIdentity(docs)), "Invalid synthetic HTTP document evidence");
      const bytes = Buffer.alloc(expected.length);
      let offset = 0;
      while (offset < bytes.length) {
        const {bytesRead} = await handle.read(bytes,offset,bytes.length-offset,offset);
        invariant(bytesRead > 0, "Synthetic HTTP document was truncated");
        offset += bytesRead;
      }
      invariant((await handle.read(Buffer.alloc(1),0,1,offset)).bytesRead === 0 && bytes.equals(expected) &&
        sameEvidenceFile(opened,await handle.stat({bigint:true})) &&
        sameEvidenceFile(opened,await lstat(file,{bigint:true})) &&
        await realpath(file) === file &&
        sameIdentity(initial,await graphDirectoryIdentity(docs)), "Synthetic HTTP document changed");
      return opened;
    } finally { await handle?.close(); }
  } catch { throw new Error("Invalid synthetic HTTP document evidence"); }
}
// Exact deterministic chunk DTOs from chunkMarkdown()/VectorStore.search.
// Scores may vary with matching, but each returned record must match one of
// the explicitly shared source chunks in every other field, with no extras.
function assertFixtureSearch(results,docsExpected,maxCount) {
  invariant(Array.isArray(results) && results.length <= maxCount && results.length <= 2,
    "Installed HTTP search result count invalid");
  const seen = new Set();
  for (const hit of results) {
    invariant(hit && typeof hit === "object" && !Array.isArray(hit) &&
      ["BOOT.md","NOTE.md"].includes(hit.filePath) && !seen.has(hit.filePath) &&
      Number.isFinite(hit.score), "Installed HTTP search hit invalid");
    const expected = docsExpected.get(hit.filePath).toString("utf8");
    const {score,...fields} = hit;
    invariant(isDeepStrictEqual(fields,{
      filePath:hit.filePath,
      heading:hit.filePath === "BOOT.md" ? "Synthetic HTTP release smoke" : "Synthetic related note",
      content:expected.trim(), wikilinks:hit.filePath === "BOOT.md" ? [] : ["BOOT"],
      startLine:1,endLine:expected.trimEnd().split(/\r?\n/).length,
    }),"Installed HTTP search chunk/schema did not match allowlisted fixture");
    seen.add(hit.filePath);
  }
}
// Fixed test-only HTTP targets. Even denied Host/Origin values are sent to
// the literal owned listener, never resolved as a network destination.
function webUiRequest(port, method, pathname, query = {}, denial) {
  invariant(Number.isInteger(port) && port > 0 && port <= 65535 &&
    (method === "GET" && ["/","/api/health","/api/tree","/api/file","/api/search","/api/graph"].includes(pathname) ||
     method === "POST" && pathname === "/api/reindex") &&
    [undefined,"host","origin"].includes(denial) && (denial !== "origin" || method === "POST"),
    "Synthetic WebUI request rejected");
  const qs = new URLSearchParams(query).toString();
  invariant(qs.length <= 1024 && (method === "GET" || !qs),"Synthetic WebUI query rejected");
  const headers = {Host: denial === "host" ? "invalid.example" : "127.0.0.1:"+port};
  if (method === "POST") headers.Origin = denial === "origin" ? "https://invalid.example" : "http://127.0.0.1:"+port;
  return new Promise((resolve,reject)=>{
    const fail = () => reject(new Error("Synthetic WebUI loopback request failed"));
    const req = httpRequest({hostname:"127.0.0.1",port,agent:false,method,headers,
      path:pathname+(qs ? "?"+qs : ""),signal:AbortSignal.timeout(10_000)},res=>{
      const parts = []; let size = 0;
      res.on("error",fail); res.on("aborted",fail);
      res.on("data",chunk=>{
        size+=chunk.length;
        if (size>256*1024) {fail(); req.destroy();} else parts.push(chunk);
      });
      res.on("end",()=>{
        if (size>256*1024 || res.statusCode<200 || res.statusCode>599 ||
          res.statusCode>=300 && res.statusCode<400) return fail();
        resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(parts).toString("utf8")});
      });
    });
    req.on("error",fail); req.end();
  });
}
const WEBUI_STATE_FILES = [path.join(".megaman","state","index-manifest.json"),
  path.join(".megaman","state","graph-cache.json"),path.join(".megaman","vectors","chunks.json")];
// Exact owned file names only; descriptor-first bounded evidence, never
// trust filenames supplied by an API or cache. No file writes here.
async function webUiEvidence(directory, relative) {
  let handle;
  try {
    const rel = path.relative(root,directory);
    invariant(rel && !path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".."+path.sep) &&
      ["GUIDE.md","NOTE.md",".env.fixture.md","OUTSIDE.md",...WEBUI_STATE_FILES].includes(relative),
      "Synthetic WebUI evidence path rejected");
    const file = path.join(directory,relative), parents = [directory];
    if (WEBUI_STATE_FILES.includes(relative)) parents.push(path.join(directory,".megaman"),path.dirname(file));
    const identities = await Promise.all(parents.map(graphDirectoryIdentity));
    const noFollow = constants.O_NOFOLLOW ?? 0, nonBlocking = constants.O_NONBLOCK ?? 0;
    invariant(process.platform === "win32" || noFollow && nonBlocking,"Required synthetic WebUI flags unavailable");
    handle=await open(file,constants.O_RDONLY|noFollow|nonBlocking);
    const stat=await handle.stat({bigint:true});
    invariant(regularEvidenceFile(stat) && stat.size<=1024n*1024n,"Invalid synthetic WebUI evidence size/type");
    async function check() {
      invariant(sameEvidenceFile(stat,await handle.stat({bigint:true})) &&
        sameEvidenceFile(stat,await lstat(file,{bigint:true})) && await realpath(file)===file,
        "Synthetic WebUI evidence changed");
      for(let i=0;i<parents.length;i++) invariant(sameIdentity(identities[i],await graphDirectoryIdentity(parents[i])),
        "Synthetic WebUI evidence directory changed");
    }
    await check();
    const bytes=Buffer.alloc(Number(stat.size)); let offset=0;
    while(offset<bytes.length){const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);
      invariant(bytesRead>0,"Truncated synthetic WebUI evidence"); offset+=bytesRead;}
    invariant((await handle.read(Buffer.alloc(1),0,1,offset)).bytesRead===0,"Synthetic WebUI evidence grew");
    await check(); return {bytes,identity:stat};
  } catch { throw new Error("Invalid synthetic WebUI evidence"); }
  finally { await handle?.close(); }
}
function webUiCheckedJson(response,status) {
  invariant(response.status===status && response.headers["content-type"]==="application/json; charset=utf-8" &&
    response.headers["content-security-policy"]==="default-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'" &&
    response.headers["x-content-type-options"]==="nosniff" && response.headers["x-frame-options"]==="DENY",
    "Synthetic WebUI response status/headers mismatch");
  return parseGraphJson(response.body,"Synthetic WebUI JSON malformed");
}
function webUiSame(actual,expected) {
  invariant(isDeepStrictEqual(actual,expected),"Synthetic WebUI response schema/content mismatch");
}
function webUiSorted(items,key) {
  invariant(Array.isArray(items),"Synthetic WebUI result list invalid");
  return [...items].sort((a,b)=>String(a?.[key]).localeCompare(String(b?.[key])));
}
function webUiExpectedChunk(name,title,body,links,embedLexicalVector) {
  const id=name.slice(0,-3);
  const embeddingText=`passage: [doc | normal] ${id} > ${title}\n${body}`;
  return {chunkId:createHash("sha256").update(`${name}::${title}::0`).digest("hex").slice(0,24),
    filePath:name,noteId:id,type:"doc",priority:"normal",status:"active",tags:[],headingPath:title,
    content:body,embeddingText,tokenCount:Math.ceil(body.length/3.8),links,vector:embedLexicalVector(embeddingText)};
}
function webUiSearchHits(hits,chunks,expectedNames) {
  invariant(Array.isArray(hits) && hits.length===expectedNames.length,"Synthetic WebUI search count mismatch");
  const seen=[];
  for(const hit of hits){
    invariant(hit && typeof hit==="object" && Number.isFinite(hit.score) && chunks.has(hit.chunk?.filePath),
      "Synthetic WebUI hit invalid");
    webUiSame(Object.keys(hit).sort(),["chunk","score"]);
    webUiSame(hit.chunk,chunks.get(hit.chunk.filePath)); seen.push(hit.chunk.filePath);
  }
  webUiSame(seen.sort(),[...expectedNames].sort());
}
// Manually seeded governance fixtures, never invoking a sync adapter or
// Git. Exact relative file names are the only descriptor evidence targets.
const GOV_TARGETS = [
  ["cursor",".cursor/rules/megaman.mdc"], ["claude","CLAUDE.md"],
  ["windsurf",".windsurfrules"], ["copilot",".github/copilot-instructions.md"],
  ["antigravity",".agent/rules/megaman-core.md"],
];
const GOV_ACTIVITY = ".megaman/activity.jsonl";
const GOV_FILES = ["BOOT.md","RULES.md",".env.fixture.md","node_modules/ignored.md","OUTSIDE.md",GOV_ACTIVITY,...GOV_TARGETS.map(t=>t[1])];
const GOV_ALLOW = "- Always run synthetic checks before sample build.";
const GOV_DENY = "- Never run synthetic checks before sample build.";
const GOV_NOTE = "- Keep synthetic release notes concise.";
function govFixture(mixed) {
  const canonical = GOV_ALLOW+"\n", hash=createHash("sha256").update(canonical).digest("hex");
  const footer=`<!-- MEGAMAN:SHA256=${hash} -->`;
  const standard=canonical+"\n"+footer+"\n";
  // Claude's user-managed contradictory text is intentionally outside its
  // managed block in mixed mode, while the healthy control uses a compatible
  // user-managed note: drift preserves/ignores both, and only verified
  // managed content is suppressed by the conflict scanner.
  const claude=(mixed?GOV_DENY:GOV_NOTE)+"\n\n<!-- MEGAMAN:START -->\n"+canonical+"\n"+footer+"\n<!-- MEGAMAN:END -->\n";
  const cursor="---\ndescription: Megaman Central Core Rules\nglobs:\nalwaysApply: true\n---\n\n"+standard;
  const texts=new Map([["BOOT.md",canonical],[".cursor/rules/megaman.mdc",cursor],["CLAUDE.md",claude],
    [".windsurfrules",mixed?GOV_DENY+"\n\n"+footer+"\n":standard],
    [".agent/rules/megaman-core.md",mixed?"Synthetic footerless drift sample\n":standard],
    [".env.fixture.md",GOV_DENY+"\n"],["node_modules/ignored.md",GOV_DENY+"\n"]]);
  if(mixed) texts.set("RULES.md",GOV_DENY+"\n");
  else texts.set(".github/copilot-instructions.md",standard);
  return {hash,files:new Map([...texts].map(([name,text])=>[name,Buffer.from(text)]))};
}
function govDriftExpected(workspace,hash,mixed) {
  return {canonicalPath:path.join(workspace,"BOOT.md"),canonicalHash:hash,inSync:!mixed,
    results:GOV_TARGETS.map(([target,file])=>{
      const missing=mixed&&target==="copilot", noHash=mixed&&target==="antigravity", forged=mixed&&target==="windsurf";
      return {target,path:file,status:missing?"missing":noHash||forged?"drifted":"synced",expectedHash:hash,
        actualHash:missing||noHash?null:hash,...(noHash?{note:"hash missing"}:forged?{note:"managed content or footer differs"}:{})};
    })};
}
function govConflictsExpected(mixed) {
  return {conflicts:mixed?[
    {id:"conflict-1",severity:"high",similarity:1,opposingPair:["never","always"],
      ruleA:{file:".windsurfrules",line:1,text:GOV_DENY,keyword:"never"},
      ruleB:{file:"BOOT.md",line:1,text:GOV_ALLOW,keyword:"always"},
      recommendation:{keep:"B",reason:"BOOT.md is the canonical authority."}},
    {id:"conflict-2",severity:"high",similarity:1,opposingPair:["always","never"],
      ruleA:{file:"BOOT.md",line:1,text:GOV_ALLOW,keyword:"always"},
      ruleB:{file:"CLAUDE.md",line:1,text:GOV_DENY,keyword:"never"},
      recommendation:{keep:"A",reason:"BOOT.md is the canonical authority."}},
    {id:"conflict-3",severity:"high",similarity:1,opposingPair:["always","never"],
      ruleA:{file:"BOOT.md",line:1,text:GOV_ALLOW,keyword:"always"},
      ruleB:{file:"RULES.md",line:1,text:GOV_DENY,keyword:"never"},
      recommendation:{keep:"A",reason:"BOOT.md is the canonical authority."}},
  ]:[]};
}
async function govEvidence(directory,relative) {
  let handle;
  try {
    const rel=path.relative(root,directory);
    invariant(rel&&!path.isAbsolute(rel)&&rel!==".."&&!rel.startsWith(".."+path.sep)&&GOV_FILES.includes(relative),
      "Synthetic governance evidence path rejected");
    const parts=relative.split("/"), file=path.join(directory,...parts), parents=[directory];
    for(let i=1;i<parts.length;i++) parents.push(path.join(directory,...parts.slice(0,i)));
    const identities=await Promise.all(parents.map(graphDirectoryIdentity));
    const noFollow=constants.O_NOFOLLOW??0, nonBlocking=constants.O_NONBLOCK??0;
    invariant(process.platform==="win32"||noFollow&&nonBlocking,"Required synthetic governance flags unavailable");
    handle=await open(file,constants.O_RDONLY|noFollow|nonBlocking);
    const stat=await handle.stat({bigint:true});
    invariant(regularEvidenceFile(stat)&&stat.size<=64n*1024n,"Synthetic governance evidence size/type invalid");
    async function check(){
      invariant(sameEvidenceFile(stat,await handle.stat({bigint:true}))&&sameEvidenceFile(stat,await lstat(file,{bigint:true}))&&
        await realpath(file)===file,"Synthetic governance evidence changed");
      for(let i=0;i<parents.length;i++) invariant(sameIdentity(identities[i],await graphDirectoryIdentity(parents[i])),
        "Synthetic governance evidence directory changed");
    }
    await check(); const bytes=Buffer.alloc(Number(stat.size));let offset=0;
    while(offset<bytes.length){const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);
      invariant(bytesRead>0,"Synthetic governance evidence truncated");offset+=bytesRead;}
    invariant((await handle.read(Buffer.alloc(1),0,1,offset)).bytesRead===0,"Synthetic governance evidence grew");
    await check();return {bytes,identity:stat};
  } catch {throw new Error("Invalid synthetic governance evidence");}
  finally {await handle?.close();}
}
// Enumerate only predeclared fixture directories; reject an extra name before
// descending into it. No unrelated data reads or directory traversal.
async function govInventory(directory,names) {
  const dirs=new Map([["",new Set()]]);
  for(const name of names){const parts=name.split("/");for(let i=0;i<parts.length;i++){
    const parent=parts.slice(0,i).join("/");if(!dirs.has(parent))dirs.set(parent,new Set());dirs.get(parent).add(parts[i]);}}
  for(const [parent,expected] of dirs){const actual=path.join(directory,...(parent?parent.split("/"):[]));
    await graphDirectoryIdentity(actual);
    invariant(isDeepStrictEqual((await readdir(actual)).sort(),[...expected].sort()),"Synthetic governance inventory changed");}
}
function govSame(actual,expected) {
  invariant(isDeepStrictEqual(actual,expected),"Synthetic governance response or telemetry mismatch");
}
function govTelemetry(bytes,mixed) {
  const text=bytes.toString("utf8");invariant(text.endsWith("\n"),"Synthetic governance telemetry framing invalid");
  const lines=text.slice(0,-1).split("\n");
  const expected=[{type:"tool_call",source:"mcp",message:"check_rule_drift"},
    {type:"lint_run",source:"mcp",message:"audit_rule_conflicts"},
    ...(mixed?[{type:"conflict_detected",source:"mcp",message:"Found 3 rule conflict(s)",metadata:{count:3}}]:[])];
  invariant(lines.length===expected.length,"Synthetic governance telemetry count mismatch");
  const ids=new Set();
  for(let i=0;i<lines.length;i++){
    const event=parseGraphJson(lines[i],"Synthetic governance telemetry JSON malformed");
    invariant(event&&typeof event==="object"&&!Array.isArray(event),"Synthetic governance telemetry event invalid");
    const {id,timestamp,...payload}=event;
    invariant(typeof id==="string"&&id.length>0&&id.length<=64&&!ids.has(id)&&typeof timestamp==="string"&&
      Number.isFinite(Date.parse(timestamp))&&new Date(timestamp).toISOString()===timestamp,"Synthetic governance telemetry identity invalid");
    ids.add(id);govSame(payload,expected[i]);
  }
}
function installedText(result) {
  invariant(result.isError !== true && result.content?.length === 1 &&
    result.content[0]?.type === "text" && typeof result.content[0].text === "string",
    "Installed HTTP tool result rejected");
  return result.content[0].text;
}
// Local RAG is intentionally writable, but solely in this owned synthetic
// fixture. Descriptor-first bounds also cover the one deliberate same-size
// cache forgery and controlled source edit; never open by an index field.
const RAG_INDEX_REL = path.join(".megaman","vectors","index.json");
const RAG_FIXTURE_FILES = ["GUIDE.md","NOTE.md","LINK.md","B.md","SOUL.md","SOUL.local.json",RAG_INDEX_REL];
const MAX_RAG_EVIDENCE_BYTES = 1024 * 1024;
async function ragEvidence(workspace, relative, replacement) {
  let handle;
  try {
    try {
      const owned = path.relative(root,workspace);
      invariant(owned && !path.isAbsolute(owned) && owned !== ".." && !owned.startsWith(".." + path.sep) &&
        RAG_FIXTURE_FILES.includes(relative),"Invalid synthetic RAG evidence path");
      invariant(!replacement || relative === RAG_INDEX_REL || relative === "GUIDE.md",
        "Unexpected synthetic RAG replacement target");
      const file = path.join(workspace,relative);
      const directories = relative === RAG_INDEX_REL
        ? [workspace,path.join(workspace,".megaman"),path.join(workspace,".megaman","vectors")]
        : [workspace];
      const initialDirectories = await Promise.all(directories.map(graphDirectoryIdentity));
      const noFollow = constants.O_NOFOLLOW ?? 0, nonBlocking = constants.O_NONBLOCK ?? 0;
      invariant(process.platform === "win32" || (noFollow !== 0 && nonBlocking !== 0),
        "Required synthetic RAG descriptor flags unavailable");
      handle = await open(file,(replacement ? constants.O_RDWR : constants.O_RDONLY) | noFollow | nonBlocking);
      const opened = await handle.stat({bigint:true});
      invariant(regularEvidenceFile(opened) && opened.size <= BigInt(MAX_RAG_EVIDENCE_BYTES),
        "Invalid opened synthetic RAG evidence file");
      async function checkIdentity(identity) {
        invariant(sameEvidenceFile(identity,await lstat(file,{bigint:true})) &&
          await realpath(file) === file,"Synthetic RAG evidence identity changed");
        for (let i=0; i<directories.length; i++) {
          invariant(sameIdentity(initialDirectories[i],await graphDirectoryIdentity(directories[i])),
            "Synthetic RAG evidence directory changed");
        }
      }
      async function readExact(identity) {
        await checkIdentity(identity);
        const bytes = Buffer.alloc(Number(identity.size));
        let offset = 0;
        while (offset < bytes.length) {
          const {bytesRead} = await handle.read(bytes,offset,bytes.length-offset,offset);
          invariant(bytesRead > 0,"Synthetic RAG evidence truncated");
          offset += bytesRead;
        }
        invariant((await handle.read(Buffer.alloc(1),0,1,offset)).bytesRead === 0 &&
          sameEvidenceFile(identity,await handle.stat({bigint:true})),"Synthetic RAG evidence changed while reading");
        await checkIdentity(identity);
        return bytes;
      }
      const before = await readExact(opened);
      if (!replacement) return {bytes:before,identity:opened};
      invariant(sameEvidenceFile(replacement.identity,opened) && before.equals(replacement.bytes) &&
        Buffer.isBuffer(replacement.nextBytes) && replacement.nextBytes.length === before.length,
        "Synthetic RAG replacement was not bound to exact owned evidence");
      // Write only the already-opened, identity-verified fixture descriptor;
      // never resolve a new path, truncate, or follow a link for replacement.
      let offset = 0;
      while (offset < replacement.nextBytes.length) {
        const {bytesWritten} = await handle.write(replacement.nextBytes,offset,replacement.nextBytes.length-offset,offset);
        invariant(bytesWritten > 0,"Synthetic RAG replacement write failed");
        offset += bytesWritten;
      }
      await handle.sync();
      const edited = await handle.stat({bigint:true});
      invariant(regularEvidenceFile(edited) && sameIdentity(opened,edited) && edited.size === opened.size,
        "Synthetic RAG replacement identity changed");
      const after = await readExact(edited);
      invariant(after.equals(replacement.nextBytes),"Synthetic RAG replacement bytes mismatch");
      return {bytes:after,identity:edited};
    } finally { await handle?.close(); }
  } catch { throw new Error("Invalid synthetic RAG evidence or replacement"); }
}
function ragChunk(name,bytes) {
  const content = bytes.toString("utf8");
  const heading = content.split(/\r?\n/)[0].replace(/^#{1,3}\s+/,"").trim();
  const id = createHash("sha256").update(name+"::"+heading+"::0").digest("hex").slice(0,24);
  const wikilinks = [...content.matchAll(/\[\[([^\]|#]+)/g)].map(match=>match[1].trim());
  return {id,filePath:name,heading,content:content.trim(),wikilinks,tags:[],startLine:1,endLine:content.trimEnd().split(/\r?\n/).length};
}
function assertRagSearch(results,sources) {
  invariant(Array.isArray(results) && results.length === sources.size,"Installed local RAG result count mismatch");
  const seen = new Set();
  for (const hit of results) {
    invariant(hit && sources.has(hit.filePath) && !seen.has(hit.filePath) && Number.isFinite(hit.score),
      "Installed local RAG search result invalid");
    const {id,tags,...expected} = ragChunk(hit.filePath,sources.get(hit.filePath));
    const {score,...actual} = hit;
    invariant(isDeepStrictEqual(actual,expected),"Installed local RAG search not source-derived");
    seen.add(hit.filePath);
  }
}
function assertRagIndex(index,sources,embedText,forgedContent) {
  invariant(index && isDeepStrictEqual(Object.keys(index).sort(),["dimension","entries","files","version"]) &&
    index.version === 1 && index.dimension === 256 &&
    index.files && isDeepStrictEqual(Object.keys(index.files).sort(),[...sources.keys()].sort()) &&
    Array.isArray(index.entries) && index.entries.length === sources.size,
    "Installed RAG cache identity/schema mismatch");
  const seen = new Set();
  for (const entry of index.entries) {
    const name = entry?.chunk?.filePath;
    invariant(sources.has(name) && !seen.has(name) &&
      isDeepStrictEqual(Object.keys(entry).sort(),["chunk","vector"]),"Installed RAG cache entry invalid");
    const bytes = sources.get(name);
    const chunk = ragChunk(name,bytes);
    const meta = index.files[name];
    invariant(meta && Number.isFinite(meta.mtimeMs) &&
      isDeepStrictEqual(meta,{filePath:name,hash:createHash("sha256").update(bytes).digest("hex"),
        mtimeMs:meta.mtimeMs,chunkIds:[chunk.id],wikilinks:chunk.wikilinks,tags:[]}),
      "Installed RAG cache source metadata mismatch");
    // The deliberate forgery changes only GUIDE's chunk content, retaining
    // its real source hash, chunk ID, metadata and installed derived vector.
    const expectedChunk = name === "GUIDE.md" && forgedContent !== undefined
      ? {...chunk,content:forgedContent} : chunk;
    invariant(isDeepStrictEqual(entry.chunk,expectedChunk) && Array.isArray(entry.vector) &&
      entry.vector.length === 256 && entry.vector.every(Number.isFinite) &&
      isDeepStrictEqual(entry.vector,embedText(chunk.heading+"\n"+chunk.content)),
      "Installed RAG cache chunk/vector mismatch");
    seen.add(name);
  }
}
async function ragCache(workspace,sources,embedText,forgedContent) {
  const data = await ragEvidence(workspace,RAG_INDEX_REL);
  invariant(isDeepStrictEqual((await readdir(path.join(workspace,".megaman"))).sort(),["vectors"]) &&
    isDeepStrictEqual((await readdir(path.join(workspace,".megaman","vectors"))).sort(),["index.json"]),
    "Unexpected synthetic RAG state inventory");
  const index = parseGraphJson(data.bytes.toString("utf8"),"Installed RAG cache JSON malformed");
  assertRagIndex(index,sources,embedText,forgedContent);
  return {...data,index};
}
function sameNames(a, b) {
  return [...a].sort().join("\0") === [...b].sort().join("\0");
}

let primaryFailure = false;
let successReceipt;
try {
  await assertSafeFixtureDirectory(root);
  const args = process.argv.slice(2);
  invariant(args.length === 0 || (args.length === 2 && args[0] === "--archive"), "Usage: npm run release:preflight [-- --archive FILE]");
  let archive, packIntegrity;
  if (args.length) {
    archive = path.resolve(args[1]);
  } else {
    const pack = JSON.parse(runNpm(["pack", "--json", "--ignore-scripts", "--pack-destination", root], ROOT));
    invariant(Array.isArray(pack) && pack.length === 1, "Expected exactly one packed artifact");
    invariant(pack[0].version === source.version, "Pack version mismatch");
    invariant(path.basename(pack[0].filename) === pack[0].filename && pack[0].filename.endsWith(".tgz"), "Invalid archive name");
    archive = path.join(root, pack[0].filename);
    packIntegrity = pack[0].integrity;
  }
  const integrity = "sha512-" + createHash("sha512").update(await readFile(archive)).digest("base64");
  if (packIntegrity) invariant(integrity === packIntegrity, "Packed archive integrity mismatch");

  // Inspect actual tar entries before extraction. Permit only the known package
  // roots and compiled JavaScript from dist; no links, traversal, duplicate paths,
  // hidden files, checkpoint databases or custom local configuration.
  const entries = new Set();
  const violations = [];
  await list({ file: archive, strict: true, onReadEntry(entry) {
    const raw = entry.path;
    const relative = raw.startsWith("package/") ? raw.slice(8) : "";
    const safe = relative && !relative.includes("\\") &&
      relative.split("/").every(part => part && part !== "." && part !== ".." && !part.startsWith(".")) &&
      (exactRoot.has(relative) || /^dist\/[A-Za-z0-9_/-]+\.js$/.test(relative));
    if (entry.type !== "File" || !safe || entries.has(relative)) {
      violations.push("Unexpected, unsafe, or duplicate archive entry");
    } else entries.add(relative);
  }});
  invariant(violations.length === 0, "Archive contains unexpected/unsafe entries");
  invariant(required.every(name => entries.has(name)), "Required release files are missing");

  const unpack = path.join(root, "unpack");
  await mkdir(unpack);
  await extract({ file: archive, cwd: unpack, strict: true, preservePaths: false });
  const packageDir = path.join(unpack, "package");
  // Bind inspected bytes to the exact built checkout, not just file names.
  for (const entry of entries) {
    invariant((await readFile(path.join(packageDir, entry))).equals(await readFile(path.join(ROOT, entry))),
      "Packed file bytes differ from the built checkout");
  }
  const json = async name => JSON.parse(await readFile(path.join(packageDir, name), "utf8"));
  const actual = await json("package.json"), manifest = await json("mcp-manifest.json"), server = await json("server.json");
  invariant(actual.name === source.name && actual.version === source.version && manifest.version === source.version && server.version === source.version, "Archive metadata does not match exact source");
  invariant(sameNames(Object.keys(actual.bin), Object.keys(expectedBins)) && Object.entries(expectedBins).every(([name, target]) => actual.bin[name] === target), "Archive bin contract drift");
  invariant(sameNames(manifest.tools.map(tool => tool.name), expectedManifest.tools.map(tool => tool.name)), "Archive tool manifest drift");
  invariant(manifest.tools.length === 11 && manifest.tools.filter(tool => tool.requires_approval === true).length === 1 &&
    manifest.tools.find(tool => tool.name === "sync_megaman_branch")?.requires_approval === true, "Approval contract drift");

  // Install the precise verified tarball in an isolated synthetic workspace.
  // Use npm's JS entry point to avoid shell wrappers on Windows.
  const smoke = path.join(root, "smoke");
  await mkdir(smoke);
  await writeFile(path.join(smoke, "package.json"), '{"name":"megaman-release-smoke","version":"1.0.0","private":true}\n');
  runNpm(["install","--ignore-scripts","--no-audit","--no-fund","--registry=https://registry.npmjs.org",archive],smoke);
  invariant(runNpm(["exec","--no","--","megaman","--help"],smoke).includes("Usage: megaman"), "Installed CLI did not show help");
  const installed = path.join(smoke,"node_modules","@amirreza4710","megaman-mcp");
  const graph = path.join(smoke,"graph");
  const emptyGraph = path.join(smoke,"graph-empty");
  const graphHome = path.join(root,"graph-private-home");
  await Promise.all([mkdir(graph), mkdir(emptyGraph), mkdir(graphHome)]);
  for (const directory of [graph, emptyGraph, graphHome]) await assertSafeFixtureDirectory(directory);
  const graphEnv = fixtureEnv(graphHome);
  await writeFile(path.join(graph,"a.ts"),"export const sample = 1;\n");
  await writeFile(path.join(graph,"b.ts"),'import {sample} from "./a";\nexport const b = sample;\n');
  await assertSafeFixtureDirectory(graph);
  await assertSafeFixtureDirectory(graphHome);
  const graphResult = parseGraphJson(runNode([path.join(installed,expectedBins["megaman-codegraph-index"])],graph,graphEnv),
    "Installed graph CLI returned malformed JSON");
  invariant(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(graphResult.snapshotId) &&
    typeof graphResult.createdAt === "string" && new Date(graphResult.createdAt).toISOString() === graphResult.createdAt,
    "Synthetic CodeGraph snapshot identity is invalid");
  invariant(isDeepStrictEqual(graphResult, {snapshotId: graphResult.snapshotId, createdAt: graphResult.createdAt,
    fileCount:2, nodeCount:4, edgeCount:1, coverage:"partial-static-module"}),
    "Installed synthetic graph snapshot unexpected metadata");
  const dbBefore = await readGraphEvidence(graph);
  async function unchangedGraph() {
    const after = await readGraphEvidence(graph);
    invariant(sameEvidenceFile(dbBefore.identity, after.identity) && dbBefore.bytes.equals(after.bytes) &&
      isDeepStrictEqual((await readdir(graph)).sort(), [".megaman","a.ts","b.ts"]),
      "Installed synthetic graph evidence changed");
  }
  const bin = path.join(installed,expectedBins["megaman-mcp"]);
  const symbol = {nodeId:"symbol:a.ts#sample",kind:"symbol",name:"sample",filePath:"a.ts",moduleId:"module:a.ts"};
  await graphStdio(bin, graph, graphEnv, async request => {
    const lookup = graphToolJson(await request("tools/call",{name:"codegraph_lookup",arguments:{name:"sample",filePath:"a.ts"}}));
    invariant(isDeepStrictEqual(lookup, {snapshot:graphResult, results:[symbol], truncated:false}),
      "Installed synthetic graph lookup did not match the index snapshot");
    await unchangedGraph();
    const blast = graphToolJson(await request("tools/call",{name:"codegraph_blast_radius",arguments:{name:"sample",filePath:"a.ts",depth:1}}));
    invariant(isDeepStrictEqual(blast, {snapshot:graphResult,root:symbol,results:[{
      nodeId:"module:b.ts",kind:"module",name:"b.ts",filePath:"b.ts",moduleId:"module:b.ts",distance:1,
    }],truncated:false}), "Installed synthetic graph blast radius did not match the index snapshot");
    await unchangedGraph();
  });
  await unchangedGraph();
  await graphStdio(bin, emptyGraph, graphEnv, async request => {
    const denied = await request("tools/call",{name:"codegraph_lookup",arguments:{name:"sample",filePath:"a.ts"}});
    // Missing B snapshot is an error, not an empty A-backed lookup or new DB.
    invariant(denied.isError === true && denied.content?.length === 1 && denied.content[0]?.type === "text",
      "Empty installed graph workspace did not fail closed");
    invariant(isDeepStrictEqual(parseGraphJson(denied.content[0].text, "Empty installed graph workspace returned malformed JSON"),
      {error:{code:"E_INTERNAL",message:"The operation failed unexpectedly.",retryable:false}}),
      "Empty installed graph workspace returned unexpected error evidence");
  });
  invariant(isDeepStrictEqual(await readdir(emptyGraph), []), "Empty installed graph workspace changed");
  await unchangedGraph();

  const stdio = new Client({name:"release-gate",version:"1.0.0"});
  const transport = new StdioClientTransport({command:process.execPath,args:[path.join(installed,expectedBins["megaman-mcp"])],cwd:smoke,stderr:"pipe"});
  try {
    await stdio.connect(transport);
    const response = await stdio.listTools();
    invariant(sameNames(response.tools.map(tool=>tool.name),manifest.tools.map(tool=>tool.name)), "Installed stdio tool discovery drift");
    invariant(!(await stdio.callTool({name:"get_project_status",arguments:{}})).isError,"Installed stdio status failed");
    invariant(!(await stdio.callTool({name:"read_megaman_doc",arguments:{docName:"SOUL.md"}})).isError,"Installed packaged SOUL read failed");
  } finally { await stdio.close(); }

  // Reuse the exact CLI-produced graph A snapshot for the installed
  // authenticated HTTP module, as a single coherent six-tool E2E scenario.
  const docs = path.join(graph,"docs");
  await mkdir(docs);
  await assertSafeFixtureDirectory(docs);
  const marker = "Synthetic HTTP release evidence cobalt orchid";
  const decoy = "Synthetic unshared evidence vermilion cactus";
  const docsExpected = new Map([
    ["BOOT.md",Buffer.from("# Synthetic HTTP release smoke\n" + marker + "\n")],
    ["NOTE.md",Buffer.from("# Synthetic related note\nSee [[BOOT]]\n")],
    ["UNSHARED.md",Buffer.from("# Unshared fixture\n" + decoy + "\n")],
  ]);
  const documentIdentities = new Map();
  for (const [name,bytes] of docsExpected) {
    await writeFile(path.join(docs,name),bytes);
    documentIdentities.set(name,await readHttpFixtureDocument(docs,name,bytes));
  }
  const allowed = ["get_project_status","read_megaman_doc","search_knowledge","get_related_notes","codegraph_lookup","codegraph_blast_radius"];
  async function unchangedHttpEvidence() {
    const after = await readGraphEvidence(graph);
    invariant(sameEvidenceFile(dbBefore.identity,after.identity) && dbBefore.bytes.equals(after.bytes) &&
      isDeepStrictEqual((await readdir(graph)).sort(), [".megaman","a.ts","b.ts","docs"]) &&
      isDeepStrictEqual((await readdir(docs)).sort(), ["BOOT.md","NOTE.md","UNSHARED.md"]) &&
      isDeepStrictEqual(await readdir(emptyGraph), []), "Installed HTTP fixture state changed");
    for (const [name,bytes] of docsExpected) {
      invariant(sameEvidenceFile(documentIdentities.get(name),await readHttpFixtureDocument(docs,name,bytes)),
        "Installed HTTP fixture document identity changed");
    }
  }

  const prev = process.cwd();
  const previousGraphPath = process.env.MEGAMAN_CODEGRAPH_DB_PATH;
  let http, started, httpPrimaryFailure = false, startupAborted = false, stage = "startup";
  async function stopHttp(server) {
    const stopped = new Promise((resolve,reject) => server.close(error => error ? reject(error) : resolve()));
    server.closeAllConnections();
    await bounded(stopped,5_000,"Installed HTTP server close timed out");
  }
  const httpClient = new Client({name:"release-http-gate",version:"1.0.0"});
  try {
    await assertSafeFixtureDirectory(graph);
    await assertSafeFixtureDirectory(docs);
    process.chdir(graph);
    // The installed graph worker obtains this setting from process.env; bind
    // it to the default within A, never an inherited user/host SQLite path.
    process.env.MEGAMAN_CODEGRAPH_DB_PATH = "";
    const token = randomBytes(32).toString("hex");
    const wrongToken = (token[0] === "0" ? "1" : "0") + token.slice(1);
    const {startAuthenticatedHttp} = await import(pathToFileURL(path.join(installed,"dist/mcp/authenticated-http.js")).href);
    started = startAuthenticatedHttp({name:source.name,version:source.version},{
      MEGAMAN_AUTH_TOKEN:token,MEGAMAN_HTTP_DOCS_DIR:docs,MEGAMAN_HTTP_DOCS:"BOOT.md,NOTE.md",PORT:"0"
    },"127.0.0.1").then(async server => {
      if (startupAborted) {
        // A late listen completion is still owned and closed; timeout must
        // not turn a live loopback listener into a successful verification.
        await stopHttp(server);
        return undefined;
      }
      http = server;
      return server;
    });
    try { await bounded(started,10_000,"Installed HTTP startup timed out"); }
    catch (error) { startupAborted = true; throw error; }
    const address = http.address();
    invariant(address?.address === "127.0.0.1","Installed HTTP did not bind only to loopback");
    const origin = "http://127.0.0.1:" + address.port;
    const directFetch = fixtureLoopbackFetch(address.port);
    let sdkRequests = 0;
    const sdkFetch = (input,init) => { sdkRequests++; return directFetch(input,init); };

    stage = "health and authentication";
    const health = await directFetch(origin+"/healthz");
    invariant(health.status === 200 && isDeepStrictEqual(await health.json(),{ok:true}),"Health check failed");
    for (const credentials of [undefined,wrongToken]) {
      const headers = {"content-type":"application/json"};
      if (credentials !== undefined) headers.authorization = "Bearer " + credentials;
      const denied = await directFetch(origin+"/mcp",{method:"POST",headers,body:"{"});
      invariant(denied.status === 401 && denied.headers.get("www-authenticate") === "Bearer" &&
        isDeepStrictEqual(await denied.json(),{error:{code:"E_AUTH_REQUIRED",message:"E_AUTH_REQUIRED: Request rejected",retryable:false}}),
        "Installed HTTP authentication did not fail before parsing");
    }
    await unchangedHttpEvidence();

    stage = "handshake and discovery";
    await bounded(httpClient.connect(new StreamableHTTPClientTransport(new URL(origin+"/mcp"),{
      fetch:sdkFetch,requestInit:{headers:{Authorization:"Bearer "+token},redirect:"error"}
    })),15_000,"Installed HTTP connect timed out");
    const response = await bounded(httpClient.listTools(),15_000,"Installed HTTP discovery timed out");
    invariant(sdkRequests > 0 && !response.nextCursor && sameNames(response.tools.map(tool=>tool.name),allowed),
      "Installed HTTP allowlist drift");
    for (const name of ["get_project_status","read_megaman_doc","search_knowledge","get_related_notes"]) {
      invariant(isDeepStrictEqual(response.tools.find(tool=>tool.name===name)?.annotations,
        {readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}),
        "Installed HTTP snapshot read-only annotation drift");
    }
    async function invoke(name,args) {
      stage = name;
      const beforeRequests = sdkRequests;
      const result = await bounded(httpClient.callTool({name,arguments:args}),15_000,"Installed HTTP tool timed out");
      // Prove every call went through the actual bounded loopback transport.
      invariant(sdkRequests > beforeRequests,"Installed HTTP tool did not use loopback transport");
      await unchangedHttpEvidence();
      return result;
    }
    const status = parseGraphJson(installedText(await invoke("get_project_status",{})),"Installed HTTP status JSON malformed");
    invariant(isDeepStrictEqual(status,{name:source.name,version:source.version,transport:"streamable-http",readOnly:true,documents:["BOOT.md","NOTE.md"]}),
      "Installed HTTP status did not match fixture");
    invariant(installedText(await invoke("read_megaman_doc",{docName:"NOTE.md"})) === docsExpected.get("NOTE.md").toString("utf8"),
      "Installed HTTP document did not match fixture");
    const matches = parseGraphJson(installedText(await invoke("search_knowledge",{query:marker,topK:1})),"Installed HTTP search JSON malformed");
    assertFixtureSearch(matches,docsExpected,1);
    invariant(matches.length === 1 && matches[0].filePath === "BOOT.md" && matches[0].content.includes(marker),
      "Installed HTTP search did not match allowlisted synthetic marker");
    const related = parseGraphJson(installedText(await invoke("get_related_notes",{notePath:"NOTE.md",topSemantic:0})),"Installed HTTP related JSON malformed");
    invariant(isDeepStrictEqual(related,[{filePath:"BOOT.md",relation:"outgoing"}]),
      "Installed HTTP related note did not match fixture");
    const lookup = graphToolJson(await invoke("codegraph_lookup",{name:"sample",filePath:"a.ts"}));
    invariant(isDeepStrictEqual(lookup,{snapshot:graphResult,results:[symbol],truncated:false}),
      "Installed HTTP graph lookup did not match CLI snapshot");
    const blast = graphToolJson(await invoke("codegraph_blast_radius",{name:"sample",filePath:"a.ts",depth:1}));
    invariant(isDeepStrictEqual(blast,{snapshot:graphResult,root:symbol,results:[{
      nodeId:"module:b.ts",kind:"module",name:"b.ts",filePath:"b.ts",moduleId:"module:b.ts",distance:1,
    }],truncated:false}),"Installed HTTP graph blast radius did not match CLI snapshot");

    stage = "unshared document boundary";
    const unshared = await invoke("read_megaman_doc",{docName:"UNSHARED.md"});
    invariant(unshared.isError === true && unshared.content?.length === 1 && unshared.content[0]?.type === "text" &&
      isDeepStrictEqual(parseGraphJson(unshared.content[0].text,"Installed HTTP unshared error JSON malformed"),
        {error:{code:"E_INTERNAL",message:"The operation failed unexpectedly.",retryable:false}}),
      "Installed HTTP unshared document was not denied");
    const decoySearch = parseGraphJson(installedText(await invoke("search_knowledge",{query:decoy,topK:5})),
      "Installed HTTP unshared search JSON malformed");
    assertFixtureSearch(decoySearch,docsExpected,5);
    // Full exact allowed chunk DTOs above prove neither absolute paths,
    // extra output fields, nor unshared content can appear in either search.
    invariant(!JSON.stringify(decoySearch).includes(decoy), "Installed HTTP unshared document leaked into search");

    // Send a valid wire request for a deliberately nonexistent harmless name,
    // not a real sync/mutator or an SDK-side discovery check. RemoteTransport
    // sanitizes protocol InvalidParams as E_INPUT_INVALID; SDK versions that
    // return an in-band tool error are instead sanitized to exact E_INTERNAL.
    // Only those correlated HTTP 200/SSE MCP error envelopes are accepted.
    stage = "unknown tool protocol denial";
    const unknown = await directFetch(origin+"/mcp",{
      method:"POST",headers:{Authorization:"Bearer "+token,"content-type":"application/json",
        accept:"application/json, text/event-stream"},
      body:JSON.stringify({jsonrpc:"2.0",id:76,method:"tools/call",params:{name:"fixture_never_registered_probe",arguments:{}}}),
    });
    invariant(unknown.status === 200 && unknown.headers.get("content-type")?.includes("text/event-stream"),
      "Installed HTTP unknown tool did not return MCP response");
    const payload = (await unknown.text()).split(/\r?\n/).filter(line=>line.startsWith("data:"));
    invariant(payload.length === 1,"Installed HTTP unknown tool response framing invalid");
    const envelope = parseGraphJson(payload[0].slice(5).trim(),"Installed HTTP unknown tool JSON malformed");
    const invalidParams = {code:"E_INPUT_INVALID",message:"E_INPUT_INVALID: Invalid MCP request",retryable:false};
    const generic = {error:{code:"E_INTERNAL",message:"The operation failed unexpectedly.",retryable:false}};
    invariant(isDeepStrictEqual(envelope,{jsonrpc:"2.0",id:76,error:{code:-32602,message:invalidParams.message,data:{error:invalidParams}}}) ||
      isDeepStrictEqual(envelope,{jsonrpc:"2.0",id:76,result:{isError:true,content:[{type:"text",text:JSON.stringify(generic)}]}}),
      "Installed HTTP unknown tool was not rejected by MCP");
    await unchangedHttpEvidence();
  } catch {
    httpPrimaryFailure = true;
    throw new Error("Installed HTTP E2E failed at " + stage);
  } finally {
    let cleanupFailed = false;
    try { await bounded(httpClient.close(),5_000,"Installed HTTP client close timed out"); }
    catch { cleanupFailed = true; }
    try {
      if (startupAborted && started && !http) {
        await bounded(started,5_000,"Installed HTTP late startup cleanup timed out");
      }
      if (http) await stopHttp(http);
    } catch { cleanupFailed = true; }
    finally {
      try { process.chdir(prev); } catch { cleanupFailed = true; }
      if (previousGraphPath === undefined) delete process.env.MEGAMAN_CODEGRAPH_DB_PATH;
      else process.env.MEGAMAN_CODEGRAPH_DB_PATH = previousGraphPath;
    }
    if (cleanupFailed) {
      if (!httpPrimaryFailure) throw new Error("Installed HTTP cleanup failed");
      console.error("Installed HTTP cleanup failed; preserving earlier failure");
    }
  }
  await unchangedHttpEvidence();
  // Local installed CLI→persisted cache→fresh installed stdio E2E. Unlike
  // the prior HTTP snapshot, this deliberately writes only owned A/B local
  // RAG cache files. No user cache, network/update check or Git sync.
  const ragA = path.join(smoke,"rag-a"), ragB = path.join(smoke,"rag-b"), ragHome = path.join(root,"rag-private-home");
  await Promise.all([mkdir(ragA),mkdir(ragB),mkdir(ragHome)]);
  for (const directory of [ragA,ragB,ragHome]) await assertSafeFixtureDirectory(directory);
  const ragEnv = {...fixtureEnv(ragHome),MEGAMAN_SKIP_UPDATE_CHECK:"1"};
  const {embedText} = await import(pathToFileURL(path.join(installed,"dist/rag/embeddings.js")).href);
  const firstMarker = "Original amber bridge marker";
  const updatedMarker = "Revised orchid garden marker";
  const forgedMarker = "Forged violet phantom marker";
  invariant(firstMarker.length === updatedMarker.length && firstMarker.length === forgedMarker.length,
    "Synthetic RAG same-size marker fixture mismatch");
  const guide = marker => Buffer.from("# Synthetic local RAG guide\n"+marker+"\n");
  const aSources = new Map([["GUIDE.md",guide(firstMarker)],
    ["NOTE.md",Buffer.from("# Synthetic local related note\nSee [[GUIDE]]\n")]]);
  const decoys = new Map([["SOUL.md",Buffer.from("# Synthetic excluded SOUL canary\n")],
    ["SOUL.local.json",Buffer.from('{"version":1,"synthetic":"excluded local SOUL canary"}\n')]]);
  const bSources = new Map([["B.md",Buffer.from("# Synthetic independent RAG note\nIndependent silver meadow marker\n")]]);
  for (const [name,bytes] of [...aSources,...decoys]) await writeFile(path.join(ragA,name),bytes,{flag:"wx"});
  for (const [name,bytes] of bSources) await writeFile(path.join(ragB,name),bytes,{flag:"wx"});
  async function ragSourcesUnchanged(workspace,sources,extras,hasState) {
    const expected = new Map([...sources,...extras]);
    const names = [...expected.keys(),...(hasState ? [".megaman"] : [])].sort();
    invariant(isDeepStrictEqual((await readdir(workspace)).sort(),names),"Synthetic RAG fixture inventory changed");
    for (const [name,bytes] of expected) {
      invariant((await ragEvidence(workspace,name)).bytes.equals(bytes),"Synthetic RAG source fixture changed");
    }
  }
  await ragSourcesUnchanged(ragA,aSources,decoys,false);
  await ragSourcesUnchanged(ragB,bSources,new Map(),false);
  const cliOutput = runNode([path.join(installed,expectedBins["megaman"]),"index"],ragA,ragEnv);
  invariant(cliOutput.trim() === "Indexed 2 updated, 0 removed.","Installed RAG CLI index result mismatch");
  const initialRag = await ragCache(ragA,aSources,embedText);
  await ragSourcesUnchanged(ragA,aSources,decoys,true);
  await ragSourcesUnchanged(ragB,bSources,new Map(),false);
  invariant(Buffer.from(JSON.stringify(initialRag.index)).equals(initialRag.bytes),"Synthetic RAG cache serialization mismatch");
  const changed = structuredClone(initialRag.index);
  const target = changed.entries.find(entry=>entry.chunk.filePath === "GUIDE.md");
  invariant(target && target.chunk.content.includes(firstMarker),"Synthetic RAG forgery target missing");
  const correctContent = target.chunk.content;
  target.chunk.content = correctContent.replace(firstMarker,forgedMarker);
  const forgedContent = target.chunk.content;
  invariant(forgedContent !== correctContent,"Synthetic RAG forgery was not applied");
  assertRagIndex(changed,aSources,embedText,forgedContent);
  const forgedBytes = Buffer.from(JSON.stringify(changed));
  target.chunk.content = correctContent;
  invariant(isDeepStrictEqual(changed,initialRag.index),"Synthetic RAG forgery broadened beyond chunk content");
  const forged = await ragEvidence(ragA,RAG_INDEX_REL,{...initialRag,nextBytes:forgedBytes});
  const forgedOnDisk = await ragCache(ragA,aSources,embedText,forgedContent);
  invariant(forgedOnDisk.bytes.equals(forged.bytes) && !forgedOnDisk.bytes.equals(initialRag.bytes),
    "Synthetic RAG deliberate forgery not persisted");

  async function ragCall(request,name,args) {
    return graphToolJson(await request("tools/call",{name,arguments:args}));
  }
  await graphStdio(bin,ragA,ragEnv,async request=>{
    const results = await ragCall(request,"search_knowledge",{query:firstMarker,topK:10});
    assertRagSearch(results,aSources);
    const related = await ragCall(request,"get_related_notes",{notePath:"NOTE.md",topSemantic:0});
    invariant(isDeepStrictEqual(related,[{filePath:"GUIDE.md",relation:"outgoing"}]),
      "Installed local RAG related notes did not match original sources");
  });
  const repaired = await ragCache(ragA,aSources,embedText);
  invariant(!repaired.bytes.equals(forged.bytes),"Installed local RAG did not repair the forged cache");
  await ragSourcesUnchanged(ragA,aSources,decoys,true);

  // Keep the repaired disk cache from the previous process; change only
  // owned source fixtures before a fresh installed stdio process.
  const oldGuide = await ragEvidence(ragA,"GUIDE.md");
  const newGuide = guide(updatedMarker);
  await ragEvidence(ragA,"GUIDE.md",{...oldGuide,nextBytes:newGuide});
  await rm(path.join(ragA,"NOTE.md"));
  aSources.set("GUIDE.md",newGuide);
  aSources.delete("NOTE.md");
  aSources.set("LINK.md",Buffer.from("# Synthetic replacement note\nSee [[GUIDE]]\n"));
  await writeFile(path.join(ragA,"LINK.md"),aSources.get("LINK.md"),{flag:"wx"});
  const stillOld = await ragEvidence(ragA,RAG_INDEX_REL);
  invariant(sameEvidenceFile(repaired.identity,stillOld.identity) && repaired.bytes.equals(stillOld.bytes),
    "Synthetic RAG prior cache changed before restart");
  await graphStdio(bin,ragA,ragEnv,async request=>{
    const results = await ragCall(request,"search_knowledge",{query:updatedMarker,topK:10});
    assertRagSearch(results,aSources);
    const related = await ragCall(request,"get_related_notes",{notePath:"LINK.md",topSemantic:0});
    invariant(isDeepStrictEqual(related,[{filePath:"GUIDE.md",relation:"outgoing"}]),
      "Installed local RAG related notes did not match updated sources");
  });
  const freshA = await ragCache(ragA,aSources,embedText);
  invariant(!freshA.bytes.equals(repaired.bytes),"Installed local RAG did not rebuild stale cache");
  await ragSourcesUnchanged(ragA,aSources,decoys,true);
  await ragSourcesUnchanged(ragB,bSources,new Map(),false);
  await graphStdio(bin,ragB,ragEnv,async request=>{
    const results = await ragCall(request,"search_knowledge",{query:"Independent silver meadow marker",topK:10});
    assertRagSearch(results,bSources);
  });
  await ragCache(ragB,bSources,embedText);
  await ragSourcesUnchanged(ragB,bSources,new Map(),true);
  const afterB = await ragCache(ragA,aSources,embedText);
  invariant(sameEvidenceFile(freshA.identity,afterB.identity) && freshA.bytes.equals(afterB.bytes),
    "Installed independent local RAG workspace changed A cache");
  await ragSourcesUnchanged(ragA,aSources,decoys,true);
  invariant(isDeepStrictEqual(await readdir(ragHome),[]),"Synthetic RAG private home changed");
  // Installed WebUI server/API E2E (not browser JavaScript/UI interaction).
  // One synthetic reindex writes only this owned fixture's separate cache.
  const webRoot=path.join(smoke,"webui-a"), webOutside=path.join(smoke,"webui-outside"), webHome=path.join(root,"webui-private-home");
  await Promise.all([mkdir(webRoot),mkdir(webOutside),mkdir(webHome)]);
  for(const directory of [webRoot,webOutside,webHome]) await assertSafeFixtureDirectory(directory);
  const webSources=new Map([["GUIDE.md",Buffer.from("# Synthetic WebUI Guide\nSaffron orchard beacon\n")],
    ["NOTE.md",Buffer.from("# Synthetic WebUI Note\nSee [[GUIDE]]\n")],
    [".env.fixture.md",Buffer.from("# Synthetic forbidden decoy\nForbidden quartz canary\n")]]);
  const outsideBytes=Buffer.from("# Synthetic outside decoy\nOutside copper canary\n");
  for(const [name,bytes] of webSources) await writeFile(path.join(webRoot,name),bytes,{flag:"wx"});
  await writeFile(path.join(webOutside,"OUTSIDE.md"),outsideBytes,{flag:"wx"});
  const webSourceEvidence=new Map();
  for(const [name,bytes] of webSources){const ev=await webUiEvidence(webRoot,name);
    invariant(ev.bytes.equals(bytes),"Synthetic WebUI initial source mismatch"); webSourceEvidence.set(name,ev);}
  const outsideEvidence=await webUiEvidence(webOutside,"OUTSIDE.md");
  invariant(outsideEvidence.bytes.equals(outsideBytes),"Synthetic WebUI outside fixture mismatch");
  async function unchangedWebDocs(hasState){
    webUiSame((await readdir(webRoot)).sort(),[...webSources.keys(),...(hasState?[".megaman"]:[])].sort());
    for(const [name,prior] of webSourceEvidence){const ev=await webUiEvidence(webRoot,name);
      invariant(sameEvidenceFile(prior.identity,ev.identity)&&prior.bytes.equals(ev.bytes),"Synthetic WebUI document changed");}
    webUiSame(await readdir(webOutside),["OUTSIDE.md"]);
    const out=await webUiEvidence(webOutside,"OUTSIDE.md");
    invariant(sameEvidenceFile(outsideEvidence.identity,out.identity)&&outsideEvidence.bytes.equals(out.bytes),"Synthetic WebUI outside fixture changed");
    webUiSame(await readdir(webHome),[]);
  }
  async function webCacheInventory(expected){
    const metadata=path.join(webRoot,".megaman"), state=path.join(metadata,"state"), vectors=path.join(metadata,"vectors");
    for(const dir of [metadata,state,vectors]) await graphDirectoryIdentity(dir);
    webUiSame((await readdir(metadata)).sort(),["state","vectors"]);
    webUiSame((await readdir(state)).sort(),expected?["graph-cache.json","index-manifest.json"]:[]);
    webUiSame(await readdir(vectors),expected?["chunks.json"]:[]);
  }
  await unchangedWebDocs(false);
  const {startSecureWebUiServer}=await import(pathToFileURL(path.join(installed,"dist/webui/server/index.js")).href);
  const {embedLexicalVector}=await import(pathToFileURL(path.join(installed,"dist/rag/embedder.js")).href);
  const webChunks=new Map([["GUIDE.md",webUiExpectedChunk("GUIDE.md","Synthetic WebUI Guide","Saffron orchard beacon",[],embedLexicalVector)],
    ["NOTE.md",webUiExpectedChunk("NOTE.md","Synthetic WebUI Note","See [[GUIDE]]",["GUIDE"],embedLexicalVector)]]);
  const webNodes=[{id:"GUIDE",title:"Synthetic WebUI Guide",type:"doc",priority:"normal",ghost:false,degree:1},
    {id:"NOTE",title:"Synthetic WebUI Note",type:"doc",priority:"normal",ghost:false,degree:1}];
  const webEdges=[{source:"NOTE",target:"GUIDE",kind:"wikilink"}];
  const priorHome=new Map(["HOME","USERPROFILE","XDG_CONFIG_HOME"].map(key=>[key,process.env[key]]));
  let webServer,webStart,webAborted=false,webFailure=false,webStage="start";
  const webCache=new Map();
  async function unchangedWebCache(){
    await webCacheInventory(true);
    invariant(webCache.size===WEBUI_STATE_FILES.length,"Synthetic WebUI cache receipt incomplete");
    for(const [name,prior] of webCache){const next=await webUiEvidence(webRoot,name);
      invariant(sameEvidenceFile(prior.identity,next.identity)&&prior.bytes.equals(next.bytes),"Synthetic WebUI cache changed after read/denial/close");}
  }
  async function stopWebServer(handle){
    const closing=handle.close();
    try{await bounded(closing,5_000,"Synthetic WebUI close timed out");}
    catch{handle.server.closeAllConnections(); await bounded(closing,5_000,"Synthetic WebUI forced cleanup timed out");
      throw new Error("Synthetic WebUI required forced cleanup");}
    invariant(!handle.server.listening,"Synthetic WebUI still listening");
  }
  try {
    for(const key of priorHome.keys()) process.env[key]=webHome;
    webStart=startSecureWebUiServer(webRoot,0).then(async handle=>{
      if(webAborted){await stopWebServer(handle); throw new Error("Synthetic WebUI startup timed out");}
      return handle;
    });
    webServer=await bounded(webStart,10_000,"Synthetic WebUI startup timed out");
    const address=webServer.server.address();
    invariant(address && typeof address==="object" && address.address==="127.0.0.1" && address.port===webServer.port &&
      webServer.server.listening,"Synthetic WebUI bound unexpected address");
    const call=(method,route,params={},denial)=>webUiRequest(webServer.port,method,route,params,denial);
    const get=async(route,params={})=>webUiCheckedJson(await call("GET",route,params),200);
    webStage="root and security headers";
    const page=await call("GET","/");
    invariant(page.status===200 && page.headers["content-type"]==="text/html; charset=utf-8" &&
      page.headers["content-security-policy"]==="default-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'" &&
      page.headers["x-content-type-options"]==="nosniff" && page.headers["x-frame-options"]==="DENY" &&
      page.body.startsWith("<!doctype html>") && page.body.includes("<title>MEGAMAN VAULT — Local Knowledge OS</title>") &&
      ["id=\"file-tree\"","id=\"search-input\"","id=\"graph-canvas\""].every(s=>page.body.includes(s)),
      "Synthetic WebUI installed HTML/security headers mismatch");
    webUiSame(await get("/api/health"),{status:"ok",workspaceRoot:webRoot,nodes:0,edges:0,embedder:"bm25-lexical"});
    await webCacheInventory(false);
    webStage="denials before reindex";
    for(const denial of ["host","origin"]){const response=await call(denial==="host"?"GET":"POST",
      denial==="host"?"/api/health":"/api/reindex",{},denial);
      webUiSame(webUiCheckedJson(response,403),{error:"Forbidden Host or Origin"});}
    for(const forbidden of ["../webui-outside/OUTSIDE.md",".env.fixture.md",".git/CONFIG.md"]){
      webUiSame(webUiCheckedJson(await call("GET","/api/file",{path:forbidden}),403),{error:"Forbidden path"});}
    for(const value of ["0","21","1.5","NaN"]){webUiSame(webUiCheckedJson(await call("GET","/api/search",{q:"",topK:value}),400),
      {error:"topK must be an integer between 1 and 20"});}
    await webCacheInventory(false);
    webUiSame(await get("/api/graph"),{nodes:[],edges:[]});
    await unchangedWebDocs(true);
    webStage="synthetic reindex";
    const reindex=webUiCheckedJson(await call("POST","/api/reindex"),200);
    invariant(Number.isFinite(reindex.durationMs)&&reindex.durationMs>=0,"Synthetic WebUI reindex duration invalid");
    webUiSame(reindex,{updated:2,removed:0,durationMs:reindex.durationMs});
    await webCacheInventory(true);
    for(const name of WEBUI_STATE_FILES) webCache.set(name,await webUiEvidence(webRoot,name));
    const cacheJson=name=>parseGraphJson(webCache.get(name).bytes.toString("utf8"),"Synthetic WebUI cache JSON malformed");
    const expectedManifest=Object.fromEntries([...webChunks].map(([name,chunk])=>[name,{sha256:createHash("sha256").update(webSources.get(name)).digest("hex"),chunkIds:[chunk.chunkId]}]));
    webUiSame(cacheJson(WEBUI_STATE_FILES[0]),expectedManifest);
    const cachedGraph=cacheJson(WEBUI_STATE_FILES[1]);
    webUiSame({...cachedGraph,nodes:webUiSorted(cachedGraph.nodes,"id")},{nodes:webNodes,edges:webEdges});
    webUiSame(webUiSorted(cacheJson(WEBUI_STATE_FILES[2]),"filePath"),[...webChunks.values()]);
    webStage="read API DTOs";
    webUiSame(await get("/api/health"),{status:"ok",workspaceRoot:webRoot,nodes:2,edges:1,embedder:"bm25-lexical"});
    const tree=await get("/api/tree");
    webUiSame({...tree,files:webUiSorted(tree.files,"path")},webNodes.reduce((out,n)=>{
      out.files.push({path:n.id+".md",id:n.id,title:n.title,type:n.type,priority:n.priority}); return out;},{files:[]}));
    const note=await get("/api/file",{path:"NOTE.md"});
    const {neighbors,...fileDTO}=note;
    webUiSame(fileDTO,{path:"NOTE.md",content:webSources.get("NOTE.md").toString("utf8"),
      frontmatter:{id:"NOTE",title:"Synthetic WebUI Note",type:"doc",priority:"normal",status:"active",tags:[],applies_to:[],updated:""},
      links:[{raw:"[[GUIDE]]",target:"GUIDE",kind:"wikilink"}]});
    webUiSearchHits(neighbors,webChunks,["GUIDE.md"]);
    const search=await get("/api/search",{q:"Saffron orchard beacon",topK:"2"});
    webUiSame(Object.keys(search),["results"]); webUiSearchHits(search.results,webChunks,["GUIDE.md","NOTE.md"]);
    const top=await get("/api/search",{q:"Saffron orchard beacon",topK:"1"});
    webUiSame(Object.keys(top),["results"]); webUiSearchHits(top.results,webChunks,["GUIDE.md"]);
    for(const args of [{},{focus:"NOTE"}]){const graph=await get("/api/graph",args);
      webUiSame({...graph,nodes:webUiSorted(graph.nodes,"id")},{nodes:webNodes,edges:webEdges});}
    // Wrong-origin mutation is still refused after materialization; exact
    // cache descriptors prove no changed bytes/identity after all read calls.
    webUiSame(webUiCheckedJson(await call("POST","/api/reindex",{},"origin"),403),{error:"Forbidden Host or Origin"});
    await unchangedWebCache();
    await unchangedWebDocs(true);
  } catch {webFailure=true; webAborted=true; throw new Error("Installed WebUI E2E failed at "+webStage);}
  finally {
    let cleanupFailed=false;
    try{if(webServer) await stopWebServer(webServer);
      else if(webStart&&webAborted) await bounded(webStart.catch(()=>{}),5_000,"Synthetic WebUI startup cleanup timed out");}
    catch{cleanupFailed=true;}
    finally{for(const [key,value] of priorHome){if(value===undefined) delete process.env[key]; else process.env[key]=value;}}
    if(cleanupFailed){if(!webFailure) throw new Error("Installed WebUI cleanup failed");
      console.error("Installed WebUI cleanup failed; preserving earlier failure");}
  }
  await unchangedWebDocs(true);
  await unchangedWebCache();
  // Fresh installed stdio governance tools, intentionally no Git or sync
  // invocation. Fixture files are manually rendered independently of runtime.
  const govA=path.join(smoke,"governance-mixed"),govB=path.join(smoke,"governance-clean"),
    govOutside=path.join(smoke,"governance-outside"),govHome=path.join(root,"governance-private-home");
  await Promise.all([mkdir(govA),mkdir(govB),mkdir(govOutside),mkdir(govHome)]);
  for(const directory of [govA,govB,govOutside,govHome]) await assertSafeFixtureDirectory(directory);
  const govEnv={...fixtureEnv(govHome),MEGAMAN_SKIP_UPDATE_CHECK:"1"};
  const outsideRule=Buffer.from(GOV_DENY+"\n");
  await writeFile(path.join(govOutside,"OUTSIDE.md"),outsideRule,{flag:"wx"});
  const govOutsideBefore=await govEvidence(govOutside,"OUTSIDE.md");
  invariant(govOutsideBefore.bytes.equals(outsideRule),"Synthetic governance outside fixture mismatch");
  async function govSeed(workspace,mixed){
    const fixture=govFixture(mixed), evidence=new Map();
    for(const [name,bytes] of fixture.files){
      const file=path.join(workspace,...name.split("/"));
      await mkdir(path.dirname(file),{recursive:true});await writeFile(file,bytes,{flag:"wx"});
      const ev=await govEvidence(workspace,name);invariant(ev.bytes.equals(bytes),"Synthetic governance initial source mismatch");
      evidence.set(name,ev);
    }
    await govInventory(workspace,fixture.files.keys());return {...fixture,evidence};
  }
  const ga=await govSeed(govA,true),gb=await govSeed(govB,false);
  async function unchangedGov(workspace,fixture,telemetry){
    await govInventory(workspace,[...fixture.files.keys(),...(telemetry?[GOV_ACTIVITY]:[])]);
    for(const [name,prior] of fixture.evidence){const ev=await govEvidence(workspace,name);
      invariant(sameEvidenceFile(prior.identity,ev.identity)&&prior.bytes.equals(ev.bytes),"Synthetic governance source changed");}
    if(telemetry){const ev=await govEvidence(workspace,GOV_ACTIVITY);
      invariant(sameEvidenceFile(telemetry.identity,ev.identity)&&telemetry.bytes.equals(ev.bytes),"Synthetic governance telemetry changed");}
    await govInventory(govOutside,["OUTSIDE.md"]);
    const outside=await govEvidence(govOutside,"OUTSIDE.md");
    invariant(sameEvidenceFile(govOutsideBefore.identity,outside.identity)&&govOutsideBefore.bytes.equals(outside.bytes),"Synthetic governance outside fixture changed");
    govSame(await readdir(govHome),[]);
  }
  async function checkGovernance(workspace,fixture,mixed){
    await graphStdio(bin,workspace,govEnv,async request=>{
      const drift=graphToolJson(await request("tools/call",{name:"check_rule_drift",arguments:{}}));
      govSame(drift,govDriftExpected(workspace,fixture.hash,mixed));
      const conflicts=graphToolJson(await request("tools/call",{name:"audit_rule_conflicts",arguments:{similarityThreshold:0.45}}));
      govSame(conflicts,govConflictsExpected(mixed));
    });
    const receipt=await govEvidence(workspace,GOV_ACTIVITY);govTelemetry(receipt.bytes,mixed);
    await unchangedGov(workspace,fixture,receipt);return receipt;
  }
  await unchangedGov(govA,ga);await unchangedGov(govB,gb);
  const gaReceipt=await checkGovernance(govA,ga,true);
  await unchangedGov(govB,gb);
  const gbReceipt=await checkGovernance(govB,gb,false);
  await unchangedGov(govA,ga,gaReceipt);await unchangedGov(govB,gb,gbReceipt);
  successReceipt = {version:source.version,integrity,files:entries.size,bins:3,stdioTools:11,httpTools:6,health:200,unauthenticated:401,approvalPreserved:true,codeGraphE2E:{installedCliToStdio:true,snapshotCounts:{files:2,nodes:4,edges:1},lookup:true,blast:true,emptyWorkspaceDenied:true,databaseUnchanged:true},httpE2E:{allSixReadOnly:true,missingAndWrongAuthDenied:true,unsharedDenied:true,unknownToolDenied:true,cliSnapshotMatched:true,databaseAndDocsUnchanged:true},localRagE2E:{installedCliIndexed:true,coherentCacheForged:true,sourceRederived:true,cacheRepaired:true,restartFreshness:true,deletedNoteAbsent:true,excludedDecoysAbsent:true,independentWorkspace:true,aCacheUnchangedAfterB:true},webUiE2E:{installedServer:true,rootHtmlAndSecurityHeaders:true,hostOriginDenied:true,forbiddenPathsDenied:true,invalidTopKDenied:true,syntheticReindex:true,treeFileSearchGraphMatched:true,docsAndCacheUnchangedAfterReads:true,closed:true},governanceE2E:{installedStdio:true,allFiveAdapterResults:true,retainedHashForgeryDetected:true,missingTargetDetected:true,healthyControl:true,exactConflict:true,excludedDecoysAndCleanControl:true,documentsUnchanged:true,scopedTelemetry:true,closed:true},platform:process.platform,actualRelease:false};
} catch (error) {
  primaryFailure = true;
  throw error;
} finally {
  try {
    const current = await lstat(root, { bigint: true });
    invariant(current.isDirectory() && !current.isSymbolicLink() && current.ino === rootIdentity.ino &&
      current.dev === rootIdentity.dev && await realpath(root) === root,
      "Owned candidate fixture identity changed; cleanup refused");
    await rm(root,{recursive:true,force:true,maxRetries:3});
  } catch (cleanupFailure) {
    if (!primaryFailure) throw cleanupFailure;
    console.error("Owned candidate fixture cleanup failed; preserving earlier failure");
  }
}

// Report success only after every existing gate and owned fixture cleanup.
invariant(successReceipt, "Candidate verification did not complete");
console.log(JSON.stringify(successReceipt));
