import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { queryGraph } from "../../codegraph/query.js";
import { wrapMcpToolError } from "../../security/errors.js";
import { assertNotSecret } from "../../security/secretBlocker.js";
import { assertNoPromptInjection } from "../../security/promptScanner.js";

const MAX_NAME = 256;
const MAX_FILE_PATH = 1024;
const MAX_LIMIT = 100;

const symbolInput = z.object({
  name: z.string().min(1).max(MAX_NAME),
  filePath: z.string().min(1).max(MAX_FILE_PATH).optional(),
}).strict();

function validateText(value: string): void {
  assertNotSecret(value);
  assertNoPromptInjection(value);
}

export function registerCodeGraphTools(server: McpServer, rootDir = process.cwd()): void {
  server.tool(
    "codegraph_lookup",
    "Look up exact symbols in the latest local static code graph snapshot",
    { ...symbolInput.shape, limit: z.number().int().min(1).max(MAX_LIMIT).optional() },
    async ({ name, filePath, limit }) => {
      try {
        validateText(name);
        if (filePath) validateText(filePath);
        const result = await queryGraph("lookup", rootDir, name, filePath, 2, limit ?? 20);
        const output = JSON.stringify(result);
        for (const item of result.results) { validateText(item.name); validateText(item.filePath); }
        if ("root" in result) { validateText(result.root.name); validateText(result.root.filePath); }
        assertNoPromptInjection(output);
        return { content: [{ type: "text", text: output }] };
      } catch (error) {
        return wrapMcpToolError(error, "codegraph_lookup_failed");
      }
    },
  );

  server.tool(
    "codegraph_blast_radius",
    "Return direct and indirect reverse dependents from the latest static code graph snapshot",
    { ...symbolInput.shape, depth: z.number().int().min(1).max(3).default(2), limit: z.number().int().min(1).max(MAX_LIMIT).optional() },
    async ({ name, filePath, depth, limit }) => {
      try {
        validateText(name);
        if (filePath) validateText(filePath);
        const result = await queryGraph("blast", rootDir, name, filePath, depth, limit ?? 50);
        const output = JSON.stringify(result);
        for (const item of result.results) { validateText(item.name); validateText(item.filePath); }
        if ("root" in result) { validateText(result.root.name); validateText(result.root.filePath); }
        assertNoPromptInjection(output);
        return { content: [{ type: "text", text: output }] };
      } catch (error) {
        return wrapMcpToolError(error, "codegraph_blast_radius_failed");
      }
    },
  );
}
