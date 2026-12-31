// src/mcp/tools/rag-tools.ts
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { indexWorkspace } from "../../rag/indexer.js";
import { VectorStore } from "../../rag/vectorStore.js";
import { wrapMcpToolError } from "../../security/errors.js";
import { assertNotSecret } from "../../security/secretBlocker.js";
import { assertNoPromptInjection } from "../../security/promptScanner.js";
import { validateNotePath } from "../../security/pathValidator.js";

const MAX_INPUT = 4096;

async function ensureStore(rootDir: string): Promise<VectorStore> {
  const store = new VectorStore(rootDir);
  await indexWorkspace(rootDir, store);
  return store;
}

export function registerRagTools(server: McpServer, rootDir = process.cwd()): void {
  server.registerTool(
    "search_knowledge",
    {
      description: "Search local Markdown using hashed word/trigram similarity and keyword matching, not neural inference. Prefer an exact known .md path or unique filename; verify snippets. Use topK=1 only if the first passage suffices.",
      inputSchema: {
        query: z.string().min(1).max(MAX_INPUT),
        topK: z.number().int().min(1).max(20).optional(),
      },
    },
    async ({ query, topK }) => {
      try {
        assertNotSecret(query);
        assertNoPromptInjection(query);
        const store = await ensureStore(rootDir);
        const results = store.search(query, topK ?? 5);
        for (const result of results) {
          assertNoPromptInjection(result.content);
          assertNoPromptInjection(result.heading);
          assertNoPromptInjection(result.filePath);
          for (const link of result.wikilinks) assertNoPromptInjection(link);
        }
        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
        };
      } catch (e) {
        return wrapMcpToolError(e, "rag_tool_failed");
      }
    },
  );

  server.registerTool(
    "get_related_notes",
    {
      description: "Get outgoing [[wikilinks]], incoming backlinks, and approximate local hashed lexical neighbors (relation: semantic); verify returned paths.",
      inputSchema: {
        notePath: z.string().min(1).max(MAX_INPUT),
        topSemantic: z.number().int().min(0).max(15).optional(),
      },
    },
    async ({ notePath, topSemantic }) => {
      try {
        assertNotSecret(notePath);
        assertNoPromptInjection(notePath);
        const normalizedNotePath = validateNotePath(notePath);
        const store = await ensureStore(rootDir);
        const related = store.getRelatedNotes(normalizedNotePath, topSemantic ?? 5);
        for (const note of related) assertNoPromptInjection(note.filePath);
        return {
          content: [{ type: "text", text: JSON.stringify(related, null, 2) }],
        };
      } catch (e) {
        return wrapMcpToolError(e, "rag_tool_failed");
      }
    },
  );
}
