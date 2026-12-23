import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { queryGraph } from "../../codegraph/query.js";
import { SecurityError, wrapMcpToolError } from "../../security/errors.js";
import { isSecretFile } from "../../security/secretBlocker.js";
import { assertNoPromptInjection } from "../../security/promptScanner.js";

const MAX_NAME = 256;
const MAX_FILE_PATH = 1024;
const MAX_LIMIT = 100;

const relativeGraphPath = z.string().min(1).max(MAX_FILE_PATH).refine(value => !/[\\:\x00]/.test(value) && !value.split("/").some(part => !part || part === "." || part === ".."), "Expected a relative POSIX graph file identifier");
const symbolInput = z.object({
  name: z.string().min(1).max(MAX_NAME),
  filePath: relativeGraphPath.optional(),
}).strict();

function validateText(value: string): void {
  if (isSecretFile(value)) throw new SecurityError("E_SECRET_BLOCKED", "Blocked graph identifier");
  assertNoPromptInjection(value);
}

function validateGraphNode(node: {name:string;filePath:string;nodeId:string;moduleId:string;kind:string}): void {
  if (!relativeGraphPath.safeParse(node.filePath).success) throw new SecurityError("E_PATH_FORBIDDEN", "Invalid graph result path");
  const moduleId = `module:${node.filePath}`;
  const valid = node.moduleId === moduleId && (
    node.kind === "module" && node.nodeId === moduleId && node.name === node.filePath ||
    node.kind === "symbol" && node.name.length <= MAX_NAME && /^[A-Za-z_$][\w$]*$/.test(node.name) && node.nodeId === `symbol:${node.filePath}#${node.name}`
  );
  if (!valid) throw new SecurityError("E_INPUT_INVALID", "Invalid graph result identity");
  validateText(node.name); validateText(node.filePath);
}

function validateSnapshot(snapshot: {snapshotId:string;createdAt:string;fileCount:number;nodeCount:number;edgeCount:number}): void {
  const uuid = z.uuid();
  const timestamp = z.iso.datetime();
  const counters = [snapshot.fileCount,snapshot.nodeCount,snapshot.edgeCount];
  if (!uuid.safeParse(snapshot.snapshotId).success || !timestamp.safeParse(snapshot.createdAt).success ||
      counters.some(n => !Number.isInteger(n) || n < 0 || n > 100_000)) {
    throw new SecurityError("E_INPUT_INVALID", "Invalid graph snapshot metadata");
  }
}

export function registerCodeGraphTools(server: McpServer, rootDir = process.cwd()): void {
  server.registerTool(
    "codegraph_lookup",
    {
      description: "Look up exact symbols in the latest local static code graph snapshot",
      inputSchema: { ...symbolInput.shape, limit: z.number().int().min(1).max(MAX_LIMIT).optional() },
    },
    async ({ name, filePath, limit }) => {
      try {
        validateText(name);
        if (filePath) validateText(filePath);
        const result = await queryGraph("lookup", rootDir, name, filePath, 2, limit ?? 20);
        const output = JSON.stringify(result);
        validateSnapshot(result.snapshot);
        for (const item of result.results) validateGraphNode(item);
        if ("root" in result) validateGraphNode(result.root);
        assertNoPromptInjection(output);
        return { content: [{ type: "text", text: output }] };
      } catch (error) {
        return wrapMcpToolError(error, "codegraph_lookup_failed");
      }
    },
  );

  server.registerTool(
    "codegraph_blast_radius",
    {
      description: "Return direct and indirect reverse dependents from the latest static code graph snapshot",
      inputSchema: { ...symbolInput.shape, depth: z.number().int().min(1).max(3).default(2), limit: z.number().int().min(1).max(MAX_LIMIT).optional() },
    },
    async ({ name, filePath, depth, limit }) => {
      try {
        validateText(name);
        if (filePath) validateText(filePath);
        const result = await queryGraph("blast", rootDir, name, filePath, depth, limit ?? 50);
        const output = JSON.stringify(result);
        validateSnapshot(result.snapshot);
        for (const item of result.results) validateGraphNode(item);
        if ("root" in result) validateGraphNode(result.root);
        assertNoPromptInjection(output);
        return { content: [{ type: "text", text: output }] };
      } catch (error) {
        return wrapMcpToolError(error, "codegraph_blast_radius_failed");
      }
    },
  );
}
