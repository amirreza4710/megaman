import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAuthenticatedHttp } from "../../dist/mcp/authenticated-http.js";

const identity = { name: "fixture", version: "1" };
const origin = "https://client.example";
const JSON_SCHEMA_DRAFT_07 = "http://json-schema.org/draft-07/schema#";
const FORBIDDEN_TASK = { taskSupport: "forbidden" };
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

function expectedStdioTools(flavorEnabled: boolean) {
  const approvalSuffix = flavorEnabled ? " · Approval keeps the core aligned." : "";
  return [
    {
      name: "audit_rule_conflicts",
      description: "Scan workspace Markdown rule files for opposing or conflicting directives",
      inputSchema: {
        type: "object",
        properties: {
          similarityThreshold: { type: "number", minimum: 0, maximum: 1 },
        },
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "check_rule_drift",
      description: "Detect rule drift across synced IDE target files (.cursor, .windsurfrules, CLAUDE.md, etc.)",
      inputSchema: {
        type: "object",
        properties: {},
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "codegraph_blast_radius",
      description: "Return direct and indirect reverse dependents from the latest static code graph snapshot",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", minLength: 1, maxLength: 256 },
          filePath: { type: "string", minLength: 1, maxLength: 1024 },
          depth: { default: 2, type: "integer", minimum: 1, maximum: 3 },
          limit: { type: "integer", minimum: 1, maximum: 100 },
        },
        required: ["name"],
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "codegraph_lookup",
      description: "Look up exact symbols in the latest local static code graph snapshot",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", minLength: 1, maxLength: 256 },
          filePath: { type: "string", minLength: 1, maxLength: 1024 },
          limit: { type: "integer", minimum: 1, maximum: 100 },
        },
        required: ["name"],
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "create_handoff",
      description: "Create a git-aware session handoff checkpoint in .megaman/sessions/",
      inputSchema: {
        type: "object",
        properties: {
          summary: { type: "string", minLength: 1, maxLength: 1000 },
          nextSteps: { maxItems: 10, type: "array", items: { type: "string", maxLength: 300 } },
          relatedDocs: { maxItems: 10, type: "array", items: { type: "string", maxLength: 100 } },
          failingTests: { maxItems: 20, type: "array", items: { type: "string", maxLength: 300 } },
          openTodos: { maxItems: 20, type: "array", items: { type: "string", maxLength: 300 } },
        },
        required: ["summary"],
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "get_project_status",
      description: "Return non-sensitive Megaman MCP server status",
      inputSchema: {
        type: "object",
        properties: {},
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "get_related_notes",
      description: "Get outgoing [[wikilinks]], incoming backlinks, and approximate local hashed lexical neighbors (relation: semantic); verify returned paths.",
      inputSchema: {
        type: "object",
        properties: {
          notePath: { type: "string", minLength: 1, maxLength: 4096 },
          topSemantic: { type: "integer", minimum: 0, maximum: 15 },
        },
        required: ["notePath"],
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "read_megaman_doc",
      description: "Read a whitelisted Megaman document (workspace or bundled)",
      inputSchema: {
        type: "object",
        properties: {
          docName: { type: "string", maxLength: 4096 },
        },
        required: ["docName"],
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "resume_latest_handoff",
      description: "Load the latest handoff checkpoint as a compact brief (up to 1200 UTF-16 code units; token count varies by tokenizer)",
      inputSchema: {
        type: "object",
        properties: {},
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "search_knowledge",
      description: "Search local Markdown using hashed word/trigram similarity and keyword matching, not neural inference. Prefer an exact known .md path or unique filename; verify snippets. Use topK=1 only if the first passage suffices.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", minLength: 1, maxLength: 4096 },
          topK: { type: "integer", minimum: 1, maximum: 20 },
        },
        required: ["query"],
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
    {
      name: "sync_megaman_branch",
      description: `Run git pull on a whitelisted branch. The host MUST obtain explicit user approval for this invocation before calling the tool; approval is not inferred or self-granted by Megaman.${approvalSuffix}`,
      inputSchema: {
        type: "object",
        properties: {
          branchName: { type: "string", maxLength: 4096 },
        },
        required: ["branchName"],
        $schema: JSON_SCHEMA_DRAFT_07,
      },
      execution: FORBIDDEN_TASK,
    },
  ];
}

const EXPECTED_HTTP_TOOLS = [
  {
    name: "codegraph_blast_radius",
    description: "Return direct and indirect reverse dependents from the latest static code graph snapshot",
    inputSchema: {
      $schema: JSON_SCHEMA_DRAFT_07,
      type: "object",
      properties: {
        name: { type: "string", minLength: 1, maxLength: 256 },
        filePath: { type: "string", minLength: 1, maxLength: 1024 },
        depth: { default: 2, type: "integer", minimum: 1, maximum: 3 },
        limit: { type: "integer", minimum: 1, maximum: 100 },
      },
      required: ["name"],
    },
    execution: FORBIDDEN_TASK,
  },
  {
    name: "codegraph_lookup",
    description: "Look up exact symbols in the latest local static code graph snapshot",
    inputSchema: {
      $schema: JSON_SCHEMA_DRAFT_07,
      type: "object",
      properties: {
        name: { type: "string", minLength: 1, maxLength: 256 },
        filePath: { type: "string", minLength: 1, maxLength: 1024 },
        limit: { type: "integer", minimum: 1, maximum: 100 },
      },
      required: ["name"],
    },
    execution: FORBIDDEN_TASK,
  },
  {
    name: "get_project_status",
    description: "Report Megaman server version and the names of explicitly shared Markdown documents.",
    inputSchema: {
      $schema: JSON_SCHEMA_DRAFT_07,
      type: "object",
      properties: {},
    },
    annotations: READ_ONLY,
    execution: FORBIDDEN_TASK,
  },
  {
    name: "get_related_notes",
    description: "Find links and approximate local hashed lexical neighbors (relation: semantic) among explicitly shared Markdown documents.",
    inputSchema: {
      $schema: JSON_SCHEMA_DRAFT_07,
      type: "object",
      properties: {
        notePath: { type: "string", minLength: 1, maxLength: 100 },
        topSemantic: { type: "integer", minimum: 0, maximum: 15 },
      },
      required: ["notePath"],
    },
    annotations: READ_ONLY,
    execution: FORBIDDEN_TASK,
  },
  {
    name: "read_megaman_doc",
    description: "Read a shared Markdown document by its exact filename. Only operator-allowlisted documents are available.",
    inputSchema: {
      $schema: JSON_SCHEMA_DRAFT_07,
      type: "object",
      properties: {
        docName: { type: "string", minLength: 1, maxLength: 100 },
      },
      required: ["docName"],
    },
    annotations: READ_ONLY,
    execution: FORBIDDEN_TASK,
  },
  {
    name: "search_knowledge",
    description: "Search explicitly shared Markdown using local hashed word/trigram similarity and keyword matching, not neural inference. Prefer exact shared filenames; verify snippets.",
    inputSchema: {
      $schema: JSON_SCHEMA_DRAFT_07,
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, maxLength: 4096 },
        topK: { type: "integer", minimum: 1, maximum: 20 },
      },
      required: ["query"],
    },
    annotations: READ_ONLY,
    execution: FORBIDDEN_TASK,
  },
];

describe("MCP registerTool tools/list DTO equivalence", () => {
  let fixture: string;
  let root: string;
  let client: Client | undefined;
  let server: Server | undefined;

  beforeEach(async () => {
    fixture = await realpath(await mkdtemp(path.join(tmpdir(), "megaman-reg-")));
    root = path.join(fixture, "project");
    await mkdir(root);
    await writeFile(path.join(root, "GUIDE.md"), "# Synthetic guide");
  });

  afterEach(async () => {
    try {
      await client?.close();
    } finally {
      client = undefined;
      if (server) {
        const stopped = new Promise<void>((resolve) => server!.close(() => resolve()));
        server.closeAllConnections();
        await stopped;
        server = undefined;
      }
      vi.unstubAllEnvs();
      await rm(fixture, { recursive: true, force: true });
    }
  });

  it.each([false, true])(
    "returns exact 11-tool stdio tools/list DTOs (MEGAMAN_CLI_FLAVOR=%s)",
    async (flavorEnabled) => {
      const env: Record<string, string> = {};
      for (const [key, value] of Object.entries(process.env)) {
        if (value !== undefined && key !== "MEGAMAN_CLI_FLAVOR" && key !== "MEGAMAN_TRANSPORT") {
          env[key] = value;
        }
      }
      if (flavorEnabled) env.MEGAMAN_CLI_FLAVOR = "1";

      client = new Client(identity);
      await client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [path.resolve("dist/index.js")],
          cwd: root,
          env,
        }),
      );

      const { tools } = await client.listTools();
      const sorted = [...tools].sort((a, b) => a.name.localeCompare(b.name));
      expect(sorted).toStrictEqual(expectedStdioTools(flavorEnabled));

      const manifest = JSON.parse(await readFile("mcp-manifest.json", "utf8")) as {
        tools: Array<{ name: string; requires_approval: boolean }>;
      };
      expect(manifest.tools.find((t) => t.name === "sync_megaman_branch")?.requires_approval).toBe(true);
    },
  );

  it.each([false, true])(
    "returns exact 6-tool authenticated HTTP tools/list DTOs (MEGAMAN_CLI_FLAVOR=%s)",
    async (flavorEnabled) => {
      const token = randomBytes(32).toString("hex");
      vi.stubEnv("MEGAMAN_CODEGRAPH_DB_PATH", path.join(fixture, "codegraph.sqlite"));
      const env: NodeJS.ProcessEnv = {
        PORT: "0",
        MEGAMAN_AUTH_TOKEN: token,
        MEGAMAN_HTTP_ORIGINS: origin,
        MEGAMAN_HTTP_DOCS_DIR: root,
        MEGAMAN_HTTP_DOCS: "GUIDE.md",
        ...(flavorEnabled ? { MEGAMAN_CLI_FLAVOR: "1" } : {}),
      };

      const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
      try {
        server = await startAuthenticatedHttp(identity, env, "127.0.0.1");
      } finally {
        cwd.mockRestore();
      }
      const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

      const res = await fetch(`${url}/mcp`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          origin,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      });
      expect(res.status).toBe(200);
      const text = await res.text();
      const dataLine = text.split("\n").find((line) => line.startsWith("data:"));
      expect(dataLine).toBeDefined();
      const parsed = JSON.parse(dataLine!.slice(5)) as { result: { tools: Array<{ name: string }> } };
      const sorted = [...parsed.result.tools].sort((a, b) => a.name.localeCompare(b.name));
      expect(sorted).toStrictEqual(EXPECTED_HTTP_TOOLS);
    },
  );
});
