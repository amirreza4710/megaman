// src/tools/index.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateDocName } from "../security/pathValidator.js";
import { assertNoPromptInjection } from "../security/promptScanner.js";
import { assertNotSecret } from "../security/secretBlocker.js";
import { logger } from "../security/logger.js";
import { SecurityError } from "../security/errors.js";

const MAX_INPUT = 4096;
const BRANCH_REGEX = /^[a-zA-Z0-9_./-]{1,100}$/;
const WHITELISTED_BRANCHES = new Set(["main", "develop", "release"]);
const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function resolveDocPath(docName: string): string {
  const candidates = [
    path.resolve(process.cwd(), docName),
    path.resolve(process.cwd(), "docs", docName),
    path.resolve(PACKAGE_ROOT, docName),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return candidates[2];
}

function wrapErr(e: unknown): { isError: true; content: { type: "text"; text: string }[] } {
  const code = e instanceof SecurityError ? e.code : "E_INTERNAL";
  logger.warn("tool_failed", { code });
  return { isError: true, content: [{ type: "text", text: code }] };
}

export function registerTools(server: McpServer): void {
  // FR-01: read_megaman_doc
  server.tool(
    "read_megaman_doc",
    "Read a whitelisted Megaman document (workspace or bundled)",
    { docName: z.string().max(MAX_INPUT) },
    async ({ docName }) => {
      try {
        validateDocName(docName);
        assertNotSecret(docName);
        const content = await readFile(resolveDocPath(docName), "utf8");
        assertNoPromptInjection(content);
        return { content: [{ type: "text", text: content }] };
      } catch (e) {
        return wrapErr(e);
      }
    },
  );

  // FR-02: sync_megaman_branch (requires approval)
  server.tool(
    "sync_megaman_branch",
    "Run git pull on a whitelisted branch (requires user approval)",
    { branchName: z.string().max(MAX_INPUT) },
    async ({ branchName }) => {
      try {
        if (!BRANCH_REGEX.test(branchName)) {
          throw new SecurityError("E_INPUT_INVALID", "Invalid branch name");
        }
        if (!WHITELISTED_BRANCHES.has(branchName)) {
          throw new SecurityError("E_PATH_FORBIDDEN", "Branch not whitelisted");
        }
        const { execFile } = await import("node:child_process");
        const { promisify } = await import("node:util");
        const exec = promisify(execFile);
        const { stdout } = await exec("git", ["pull", "origin", branchName], { timeout: 30_000 });
        return { content: [{ type: "text", text: stdout || "ok" }] };
      } catch (e) {
        return wrapErr(e);
      }
    },
  );

  // FR-03: get_project_status
  server.tool(
    "get_project_status",
    "Return non-sensitive Megaman MCP server status",
    {},
    async () => {
      try {
        const pkg = JSON.parse(await readFile(path.resolve(PACKAGE_ROOT, "package.json"), "utf8"));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                name: pkg.name,
                version: pkg.version,
                cwd: process.cwd(),
              }),
            },
          ],
        };
      } catch (e) {
        return wrapErr(e);
      }
    },
  );
}
