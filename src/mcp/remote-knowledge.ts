import { closeSync, constants, fstatSync, openSync, readSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { VectorStore } from "../rag/vectorStore.js";
import { SecurityError, wrapMcpToolError } from "../security/errors.js";
import { redact } from "../security/logger.js";
import { assertSafeWorkspacePath } from "../security/pathValidator.js";
import { assertNoPromptInjection } from "../security/promptScanner.js";
import { assertNotSecret } from "../security/secretBlocker.js";
import { loadPackagedSoul, renderSoulContext } from "../soul/soul-loader.js";

const MAX_DOC_BYTES = 64 * 1024;
const MAX_DOCS = 32;
const DOC_NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,95}\.md$/;
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export interface ServerIdentity {
  name: string;
  version: string;
}

function validateName(name: string): void {
  if (!DOC_NAME.test(name) || name.includes("..")) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Only explicitly allowed Markdown basenames are accepted");
  }
  if (name.toLowerCase() === "soul.local.md") {
    throw new SecurityError("E_SECRET_BLOCKED", "Local SOUL preferences are not shared");
  }
  assertNotSecret(name);
}

function readDocument(file: string): string {
  // O_NOFOLLOW is not available on every supported platform; the path validator
  // also rejects symlinks before this open. The operator must own the directory.
  const fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > MAX_DOC_BYTES) {
      throw new SecurityError("E_RESOURCE_LIMIT", "Documents must be regular, unlinked files of at most 64 KiB");
    }
    const buffer = Buffer.alloc(MAX_DOC_BYTES + 1);
    let size = 0;
    while (size < buffer.length) {
      const count = readSync(fd, buffer, size, buffer.length - size, null);
      if (!count) break;
      size += count;
    }
    if (size > MAX_DOC_BYTES) {
      throw new SecurityError("E_RESOURCE_LIMIT", "Document exceeds 64 KiB");
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, size));
    if (text.includes("\x00") || redact(text) !== text) {
      throw new SecurityError("E_SECRET_BLOCKED", "Document contains blocked content");
    }
    assertNoPromptInjection(text);
    return text;
  } finally {
    closeSync(fd);
  }
}

/** Snapshot only operator-selected files, never scan the workspace or load a cached index. */
export class RemoteKnowledge {
  private readonly docs = new Map<string, string>();
  private readonly store: VectorStore;

  constructor(directory: string, names: readonly string[]) {
    if (!path.isAbsolute(directory) || names.length === 0 || names.length > MAX_DOCS ||
        new Set(names).size !== names.length) {
      throw new SecurityError("E_INPUT_INVALID", "Configure an absolute document directory and 1–32 unique Markdown names");
    }
    const root = realpathSync(directory);
    if (!statSync(root).isDirectory()) {
      throw new SecurityError("E_INPUT_INVALID", "Document directory is not a directory");
    }
    // The vector store is strictly in memory: no load(), save(), indexing or
    // telemetry. Requests never read or write files, execute Git, or use cwd.
    this.store = new VectorStore(root);
    for (const name of names) {
      validateName(name);
      if (name.toLowerCase() === "soul.md") {
        this.docs.set(name, renderSoulContext(loadPackagedSoul()));
        continue;
      }
      const safe = assertSafeWorkspacePath(root, name);
      if (!safe.exists) throw new SecurityError("E_PATH_FORBIDDEN", "Allowlisted document is missing");
      const text = readDocument(safe.resolvedPath);
      this.docs.set(name, text);
      this.store.upsertFile(name, text);
    }
  }

  register(server: McpServer, identity: ServerIdentity): void {
    const result = (text: string) => ({ content: [{ type: "text" as const, text }] });
    const json = (value: unknown) => result(JSON.stringify(value));
    const onError = (error: unknown) => wrapMcpToolError(error, "remote_tool_failed");
    server.registerTool("get_project_status", {
      description: "Report Megaman server version and the names of explicitly shared Markdown documents.",
      annotations: READ_ONLY,
      inputSchema: {},
    }, async () => json({ ...identity, transport: "streamable-http", readOnly: true, documents: [...this.docs.keys()].sort() }));

    server.registerTool("read_megaman_doc", {
      description: "Read a shared Markdown document by its exact filename. Only operator-allowlisted documents are available.",
      annotations: READ_ONLY,
      inputSchema: { docName: z.string().min(1).max(100) },
    }, async ({ docName }) => {
      try {
        validateName(docName);
        const text = this.docs.get(docName);
        if (text === undefined) throw new SecurityError("E_PATH_FORBIDDEN", "Document is not shared");
        return result(text);
      } catch (error) { return onError(error); }
    });

    server.registerTool("search_knowledge", {
      description: "Search explicitly shared Markdown using local hashed word/trigram similarity and keyword matching, not neural inference. Prefer exact shared filenames; verify snippets.",
      annotations: READ_ONLY,
      inputSchema: { query: z.string().min(1).max(4096), topK: z.number().int().min(1).max(20).optional() },
    }, async ({ query, topK }) => {
      try {
        assertNotSecret(query);
        assertNoPromptInjection(query);
        const matches = this.store.search(query, topK ?? 5);
        for (const match of matches) {
          assertNoPromptInjection(match.content);
          assertNoPromptInjection(match.heading);
          assertNoPromptInjection(match.filePath);
          for (const link of match.wikilinks) assertNoPromptInjection(link);
        }
        return json(matches);
      } catch (error) { return onError(error); }
    });

    server.registerTool("get_related_notes", {
      description: "Find links and approximate local hashed lexical neighbors (relation: semantic) among explicitly shared Markdown documents.",
      annotations: READ_ONLY,
      inputSchema: { notePath: z.string().min(1).max(100), topSemantic: z.number().int().min(0).max(15).optional() },
    }, async ({ notePath, topSemantic }) => {
      try {
        validateName(notePath);
        if (!this.docs.has(notePath)) throw new SecurityError("E_PATH_FORBIDDEN", "Document is not shared");
        const related = this.store.getRelatedNotes(notePath, topSemantic ?? 5).filter(note => this.docs.has(note.filePath));
        for (const note of related) assertNoPromptInjection(note.filePath);
        return json(related);
      } catch (error) { return onError(error); }
    });
  }
}
