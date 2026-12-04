// src/mcp/tools/rag-tools.ts
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { indexWorkspace } from "../../rag/indexer.js";
import { VectorStore } from "../../rag/vectorStore.js";
import { SecurityError } from "../../security/errors.js";
import { logger } from "../../security/logger.js";
import { assertNotSecret } from "../../security/secretBlocker.js";

const MAX_INPUT = 4096;

async function ensureStore(rootDir: string): Promise<VectorStore> {
  const store = new VectorStore(rootDir);
  const loaded = await store.load();
  if (!loaded || store.getStats().totalFiles === 0) {
    await indexWorkspace(rootDir, store);
  }
  return store;
}

function wrapErr(e: unknown): { isError: true; content: { type: "text"; text: string }[] } {
  const code = e instanceof SecurityError ? e.code : "E_INTERNAL";
  logger.warn("rag_tool_failed", { code });
  return { isError: true, content: [{ type: "text", text: code }] };
}

export function registerRagTools(server: McpServer, rootDir = process.cwd()): void {
  server.tool(
    "search_knowledge",
    "Search local Markdown knowledge base (.megaman/vectors/) using semantic + keyword matching",
    {
      query: z.string().min(1).max(MAX_INPUT),
      topK: z.number().int().min(1).max(20).optional(),
    },
    async ({ query, topK }) => {
      try {
        assertNotSecret(query);
        const store = await ensureStore(rootDir);
        const results = store.search(query, topK ?? 5);
        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
        };
      } catch (e) {
        return wrapErr(e);
      }
    },
  );

  server.tool(
    "get_related_notes",
    "Get outgoing [[wikilinks]], incoming backlinks, and semantic neighbors for a note",
    {
      notePath: z.string().min(1).max(MAX_INPUT),
      topSemantic: z.number().int().min(0).max(15).optional(),
    },
    async ({ notePath, topSemantic }) => {
      try {
        assertNotSecret(notePath);
        if (notePath.includes("..")) {
          throw new SecurityError("E_PATH_FORBIDDEN", "Path traversal not allowed");
        }
        const store = await ensureStore(rootDir);
        const related = store.getRelatedNotes(notePath, topSemantic ?? 5);
        return {
          content: [{ type: "text", text: JSON.stringify(related, null, 2) }],
        };
      } catch (e) {
        return wrapErr(e);
      }
    },
  );
}
