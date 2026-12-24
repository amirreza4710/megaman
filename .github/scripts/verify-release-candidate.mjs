/** Release verification only: packs/installs a local artifact; never publishes or tags. */
import { execFileSync, spawn } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { constants } from "node:fs";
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

  const prev = process.cwd();
  let http;
  const httpClient = new Client({name:"release-http-gate",version:"1.0.0"});
  try {
    process.chdir(smoke);
    const docs = path.join(smoke,"docs");
    await mkdir(docs);
    await writeFile(path.join(docs,"BOOT.md"),"# Synthetic release smoke\n");
    const token = randomBytes(32).toString("hex");
    const {startAuthenticatedHttp} = await import(pathToFileURL(path.join(installed,"dist/mcp/authenticated-http.js")).href);
    http = await startAuthenticatedHttp({name:source.name,version:source.version},{
      MEGAMAN_AUTH_TOKEN:token,MEGAMAN_HTTP_DOCS_DIR:docs,MEGAMAN_HTTP_DOCS:"BOOT.md",PORT:"0"
    },"127.0.0.1");
    const origin = "http://127.0.0.1:" + http.address().port;
    invariant((await fetch(origin+"/healthz")).status === 200,"Health check failed");
    invariant((await fetch(origin+"/mcp",{method:"POST",headers:{"content-type":"application/json"},body:"{}"})).status === 401,"Unauthenticated request not rejected");
    await httpClient.connect(new StreamableHTTPClientTransport(new URL(origin+"/mcp"),{requestInit:{headers:{Authorization:"Bearer "+token}}}));
    const response = await httpClient.listTools();
    const allowed = ["get_project_status","read_megaman_doc","search_knowledge","get_related_notes","codegraph_lookup","codegraph_blast_radius"];
    invariant(sameNames(response.tools.map(tool=>tool.name),allowed),"Authenticated HTTP allowlist drift");
    invariant(!(await httpClient.callTool({name:"get_project_status",arguments:{}})).isError,"HTTP status failed");
  } finally {
    await httpClient.close();
    if (http) { http.close(); http.closeAllConnections(); }
    process.chdir(prev);
  }
  successReceipt = {version:source.version,integrity,files:entries.size,bins:3,stdioTools:11,httpTools:6,health:200,unauthenticated:401,approvalPreserved:true,codeGraphE2E:{installedCliToStdio:true,snapshotCounts:{files:2,nodes:4,edges:1},lookup:true,blast:true,emptyWorkspaceDenied:true,databaseUnchanged:true},platform:process.platform,actualRelease:false};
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
