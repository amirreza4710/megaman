import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, symlink, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { writeSnapshot } from "../../src/codegraph/store.js";
import { startAuthenticatedHttp } from "../../dist/mcp/authenticated-http.js";

const identity = { name: "fixture", version: "1" };
const token = randomBytes(32).toString("hex");
const origin = "https://client.example";
const headers = {
  authorization: "Bearer " + token,
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
};
let fixture: string, root: string, url: string;
let env: NodeJS.ProcessEnv;
let server: Server | undefined;
let client: Client | undefined;

beforeEach(async () => {
  fixture = await realpath(await mkdtemp(path.join(tmpdir(), "phase2a-")));
  root = path.join(fixture, "project");
  await mkdir(root);
  await writeFile(path.join(root, "GUIDE.md"), "# Synthetic guide");
  vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH", path.join(fixture, "codegraph.sqlite"));
  env = { PORT: "0", MEGAMAN_AUTH_TOKEN: token, MEGAMAN_HTTP_ORIGINS: origin,
    MEGAMAN_HTTP_DOCS_DIR: root, MEGAMAN_HTTP_DOCS: "GUIDE.md" };
});
afterEach(async () => {
  try {
    await client?.close();
  } finally {
    client = undefined;
    if (server) {
      const stopped = new Promise<void>(resolve => server!.close(() => resolve()));
      server.closeAllConnections();
      await stopped;
      server = undefined;
    }
    vi.unstubAllEnvs();
    await rm(fixture, { recursive: true, force: true });
  }
});

async function start() {
  // Simulate the host WORKDIR only during startup. Requests must use the captured root.
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
  try {
    server = await startAuthenticatedHttp(identity, env, "127.0.0.1");
  } finally {
    cwd.mockRestore();
  }
  url = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
}
function post(body: string, extra = {}) {
  return fetch(url + "/mcp", { method: "POST", headers: { ...headers, ...extra }, body });
}
async function rpc(method: string, params = {}) {
  const res = await post(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), { origin });
  expect(res.status).toBe(200);
  expect(res.headers.get("access-control-allow-origin")).toBe(origin);
  expect(res.headers.get("content-type")).toContain("text/event-stream");
  return JSON.parse((await res.text()).split("\n").find(line => line.startsWith("data:"))!.slice(5));
}

it.each([undefined, "short", "x".repeat(64)])("rejects absent or weak token %s", async value => {
  server = await startAuthenticatedHttp(identity, { ...env, MEGAMAN_AUTH_TOKEN: value }, "127.0.0.1")
    .catch(error => { expect(error.message).toBe("Strong host token required"); return undefined; });
  expect(server).toBeUndefined();
});
it("requires bearer authentication before parsing", async () => {
  await start();
  for (const res of [await fetch(url + "/mcp", { method: "POST" }),
    await post("invalid", { authorization: "Bearer wrong" })]) {
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: "E_AUTH_REQUIRED" } });
  }
});
it("limits bodies and rejects unlisted origins", async () => {
  await start();
  expect((await post("{}", { origin: origin + ".evil.example" })).status).toBe(403);
  expect((await post("x".repeat(65537))).status).toBe(413);
});
it("isolates rejected credentials from the authenticated and CORS budgets", async () => {
  await start();
  for (let i = 0; i < 120; i++) {
    const res = await post("invalid", { authorization: "Bearer wrong", connection: "close" });
    expect(res.status).toBe(401);
    await res.text();
  }
  const rejected = await post("invalid", { authorization: "Bearer wrong" });
  expect(rejected.status).toBe(429);
  await rejected.text();
  const preflight = await fetch(url + "/mcp", { method: "OPTIONS", headers: { origin } });
  expect(preflight.status).toBe(204);
  expect((await rpc("tools/list")).result.tools).toHaveLength(6);
}, 20_000);
it("limits CORS preflights independently without spending the authenticated budget", async () => {
  await start();
  for (let i = 0; i < 120; i++) {
    const res = await fetch(url + "/mcp", { method: "OPTIONS", headers: { origin } });
    expect(res.status).toBe(204);
  }
  const limited = await fetch(url + "/mcp", { method: "OPTIONS", headers: { origin } });
  expect(limited.status).toBe(429);
  await limited.text();
  expect((await rpc("tools/list")).result.tools).toHaveLength(6);
  expect((await post("invalid", { authorization: "Bearer wrong" })).status).toBe(401);
}, 20_000);
it("enforces the authenticated budget across sockets, then resets it without weakening auth", async () => {
  const clock = vi.spyOn(Date, "now");
  const now = Date.now();
  clock.mockReturnValue(now);
  try {
    await start();
    for (let i = 0; i < 120; i++) {
      const res = await post("{}", { connection: "close" });
      expect(res.status).toBe(400);
      await res.text();
    }
    const limited = await post("{}");
    expect(limited.status).toBe(429);
    await limited.text();
    expect((await post("invalid", { authorization: "Bearer wrong" })).status).toBe(401);
    expect((await fetch(url + "/healthz")).status).toBe(200);
    clock.mockReturnValue(now + 60001);
    expect((await rpc("tools/list")).result.tools).toHaveLength(6);
    expect((await post("invalid", { authorization: "Bearer wrong" })).status).toBe(401);
  } finally {
    clock.mockRestore();
  }
}, 20_000);
it("serves health independently of SQLite", async () => {
  vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH", "invalid");
  await start();
  expect(await (await fetch(url + "/healthz")).json()).toEqual({ ok: true });
  expect(await readdir(root)).toEqual(["GUIDE.md"]);
  expect(await readdir(fixture)).toEqual(["project"]);
});
it("lists exactly six read-only tools and denies unknown calls", async () => {
  await start();
  const list = await rpc("tools/list");
  expect(list.result.tools.map((tool: {name: string}) => tool.name).sort()).toEqual([
    "codegraph_blast_radius", "codegraph_lookup", "get_project_status",
    "get_related_notes", "read_megaman_doc", "search_knowledge",
  ]);
  for (const name of ["reindex", "unknown"]) {
    const reply = await rpc("tools/call", { name, arguments: {} });
    expect(reply.error || reply.result?.isError).toBeTruthy();
  }
  const reply = await rpc("tools/call", { name: "codegraph_lookup", arguments: { name: "Example" } });
  expect(reply.result.isError).toBe(true);
  expect(JSON.stringify(reply)).not.toContain(root);
  expect(JSON.stringify(reply)).not.toContain(token);
  expect(await readdir(root)).toEqual(["GUIDE.md"]);
  expect(await readdir(fixture)).toEqual(["project"]);
});
it("defaults to stdio with the eleven original tools", async () => {
  client = new Client(identity);
  await client.connect(new StdioClientTransport({ command: process.execPath,
    args: [path.resolve("dist/index.js")], cwd: root }));
  const { tools } = await client.listTools();
  const manifest = JSON.parse(await readFile("mcp-manifest.json", "utf8"));
  expect(tools).toHaveLength(11);
  expect(tools.map(t => t.name).sort()).toEqual(manifest.tools.map((t: { name: string }) => t.name).sort());
});

it("rejects client storage overrides and redacts invalid protocol headers", async () => {
  await start();
  for (const args of [{ sql: "SELECT 1" }, { dbPath: root }]) {
    const res = await post(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "codegraph_lookup", arguments: { name: "Example", ...args } } }));
    expect(res.status).toBe(400);
    expect(await res.text()).not.toContain(root);
  }
  const res = await post("{}", { "mcp-protocol-version": token });
  expect(res.status).toBe(400);
  expect(await res.text()).not.toContain(token);
});

it("negotiates Streamable HTTP and reads the approved snapshot", async () => {
  await start();
  client = new Client(identity);
  await client.connect(new StreamableHTTPClientTransport(new URL(url + "/mcp"),
    { requestInit: { headers: { authorization: headers.authorization } } }));
  const result = await client.callTool({ name: "read_megaman_doc", arguments: { docName: "GUIDE.md" } });
  expect(result.content).toEqual([{ type: "text", text: "# Synthetic guide" }]);
});

it.each([
  "sync_megaman_branch", "create_handoff", "resume_latest_handoff",
  "check_rule_drift", "audit_rule_conflicts",
])("denies authenticated HTTP calls to %s", async name => {
  await start();
  const reply = await rpc("tools/call", { name, arguments: {} });
  expect(reply.error || reply.result?.isError).toBeTruthy();
  expect(await readdir(root)).toEqual(["GUIDE.md"]);
  expect(await readdir(fixture)).toEqual(["project"]);
});

it.each([
  ["get_project_status", {}, { readOnly: true, documents: ["GUIDE.md", "NOTE.md"] }],
  ["read_megaman_doc", { docName: "GUIDE.md" }, "# Synthetic guide"],
  ["search_knowledge", { query: "Synthetic" }, expect.arrayContaining([expect.objectContaining({ filePath: "GUIDE.md" })])],
  ["get_related_notes", { notePath: "NOTE.md" }, expect.arrayContaining([expect.objectContaining({ filePath: "GUIDE.md" })])],
  ["codegraph_lookup", { name: "target.ts" }, { results: [{ name: "target.ts" }] }],
  ["codegraph_blast_radius", { name: "target.ts" }, { root: { name: "target.ts" }, results: [{ name: "caller.ts" }] }],
] as const)("invokes %s over authenticated HTTP", async (name, args, expected) => {
  await writeFile(path.join(root, "NOTE.md"), "# Related\nSee [[GUIDE]]");
  env.MEGAMAN_HTTP_DOCS = "GUIDE.md,NOTE.md";
  // Seed only the temporary host DB, with the same workspace identity as the server.
  const nodes = ["target.ts", "caller.ts"].map(filePath => ({
    nodeId: "module:" + filePath, moduleId: "module:" + filePath,
    kind: "module" as const, name: filePath, filePath,
  }));
  await writeSnapshot(root, nodes, [
    { fromNodeId: nodes[1].nodeId, toNodeId: nodes[0].nodeId, kind: "imports" },
  ], 2);
  const before = await readFile(path.join(fixture, "codegraph.sqlite"));
  await start();
  const reply = await rpc("tools/call", { name, arguments: args });
  expect(reply.error).toBeUndefined();
  expect(reply.result.isError).not.toBe(true);
  const text = reply.result.content[0].text;
  if (typeof expected === "string") expect(text).toBe(expected);
  else expect(JSON.parse(text)).toMatchObject(expected);
  expect(before.equals(await readFile(path.join(fixture, "codegraph.sqlite")))).toBe(true);
});

it("accepts a document directory inside the workspace", async () => {
  const docs = path.join(root, "docs");
  await mkdir(docs);
  await writeFile(path.join(docs, "GUIDE.md"), "Local guide");
  env.MEGAMAN_HTTP_DOCS_DIR = docs;
  await start();
  const reply = await rpc("tools/call", { name: "read_megaman_doc", arguments: { docName: "GUIDE.md" } });
  expect(reply.result.content[0].text).toBe("Local guide");
});

it.each(["sibling", "traversal", "link", "missing", "relative"])(
  "rejects %s document configuration before listening", async kind => {
    const other = path.join(fixture, "project-other");
    await mkdir(other);
    await writeFile(path.join(other, "GUIDE.md"), "Other project");
    const link = path.join(root, "linked");
    if (kind === "link") await symlink(other, link, process.platform === "win32" ? "junction" : "dir");
    env.MEGAMAN_HTTP_DOCS_DIR = {
      sibling: other, traversal: [root, "..", "project-other"].join(path.sep),
      link, missing: path.join(root, "missing"), relative: "docs",
    }[kind];
    await expect(start()).rejects.toMatchObject({
      code: "E_PATH_FORBIDDEN", message: "E_PATH_FORBIDDEN: Invalid workspace document directory",
    });
    expect(server).toBeUndefined();
    expect(await readdir(fixture)).not.toContain("codegraph.sqlite");
  },
);

it("rejects a graph owned by another project without changing it", async () => {
  const other = path.join(fixture, "project-other");
  await mkdir(other);
  await writeSnapshot(other, [{
    name: "private.ts", filePath: "private.ts", kind: "module",
    nodeId: "module:private.ts", moduleId: "module:private.ts",
  }], [], 1);
  const db = path.join(fixture, "codegraph.sqlite");
  const before = await readFile(db);
  await start();
  const reply = await rpc("tools/call", { name: "codegraph_lookup", arguments: { name: "private.ts" } });
  expect(reply.result.isError).toBe(true);
  expect(JSON.stringify(reply)).not.toContain("private.ts");
  expect(before.equals(await readFile(db))).toBe(true);
});
