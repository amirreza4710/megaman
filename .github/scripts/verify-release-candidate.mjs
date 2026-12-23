/** Release verification only: packs/installs a local artifact; never publishes or tags. */
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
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

const root = await mkdtemp(path.join(os.tmpdir(), "megaman-release-gate-"));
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
function runNode(args, cwd) {
  return execFileSync(process.execPath, args, { cwd, encoding: "utf8", timeout: 30_000 });
}
function sameNames(a, b) {
  return [...a].sort().join("\0") === [...b].sort().join("\0");
}

try {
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
  await mkdir(graph);
  await writeFile(path.join(graph,"a.ts"),"export const sample = 1;\n");
  await writeFile(path.join(graph,"b.ts"),'import {sample} from "./a";\nexport const b = sample;\n');
  const graphResult = JSON.parse(runNode([path.join(installed,expectedBins["megaman-codegraph-index"])],graph));
  invariant(graphResult.fileCount === 2 && graphResult.edgeCount === 1, "Synthetic CodeGraph smoke failed");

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
  console.log(JSON.stringify({version:source.version,integrity,files:entries.size,bins:3,stdioTools:11,httpTools:6,health:200,unauthenticated:401,approvalPreserved:true,platform:process.platform,actualRelease:false}));
} finally { await rm(root,{recursive:true,force:true,maxRetries:3}); }
