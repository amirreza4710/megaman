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
import { SecurityError, toStructuredError } from "../security/errors.js";
import { TelemetryEventBus } from "../telemetry/event-bus.js";
import { detectDrift } from "../sync/drift-detector.js";
import { scanWorkspaceConflicts } from "../linter/conflict-scanner.js";
import { registerRagTools } from "../mcp/tools/rag-tools.js";
import { registerHandoffTools } from "../mcp/tools/handoff-tools.js";

const MAX_INPUT = 4096;
const BRANCH_REGEX = /^[a-zA-Z0-9_./-]{1,100}$/;
const WHITELISTED_BRANCHES = new Set(["main", "develop", "release"]);
const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function resolveDocPath(docName: string): string {
  const candidates = [
    path.resolve(process.cwd(), docName),
    path.resolve(process.cwd(), "docs", docName),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return candidates[0];
}

function wrapErr(e: unknown): { isError: true; content: { type: "text"; text: string }[] } {
  const code = e instanceof SecurityError ? e.code : "E_INTERNAL";
  logger.warn("tool_failed", { code });
  return { isError: true, content: [{ type: "text", text: JSON.stringify(toStructuredError(e)) }] };
}

export function registerTools(server: McpServer): void {
  const telemetry = new TelemetryEventBus(process.cwd());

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
    "Run git pull on a whitelisted branch. The host MUST obtain explicit user approval for this invocation before calling the tool; approval is not inferred or self-granted by Megaman.",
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
        telemetry.emit({ type: "tool_call", source: "mcp", message: "get_project_status" });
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

  // FR-04..05: RAG tools (search_knowledge, get_related_notes)
  registerRagTools(server, process.cwd());

  // FR-06..07: Handoff tools (create_handoff, resume_latest_handoff)
  registerHandoffTools(server);

  // FR-08: check_rule_drift
  server.tool(
    "check_rule_drift",
    "Detect rule drift across synced IDE target files (.cursor, .windsurfrules, CLAUDE.md, etc.)",
    {},
    async () => {
      try {
        telemetry.emit({ type: "tool_call", source: "mcp", message: "check_rule_drift" });
        const report = await detectDrift({});
        return { content: [{ type: "text", text: JSON.stringify(report, null, 2) }] };
      } catch (e) {
        return wrapErr(e);
      }
    },
  );

  // FR-09: audit_rule_conflicts
  server.tool(
    "audit_rule_conflicts",
    "Scan workspace Markdown rule files for opposing or conflicting directives",
    {
      similarityThreshold: z.number().min(0).max(1).optional(),
    },
    async ({ similarityThreshold }) => {
      try {
        telemetry.emit({ type: "lint_run", source: "mcp", message: "audit_rule_conflicts" });
        const conflicts = scanWorkspaceConflicts(process.cwd(), {
          ...(similarityThreshold !== undefined ? { similarityThreshold } : {}),
        });
        if (conflicts.length > 0) {
          telemetry.emit({
            type: "conflict_detected",
            source: "mcp",
            message: `Found ${conflicts.length} rule conflict(s)`,
            metadata: { count: conflicts.length },
          });
        }
        return { content: [{ type: "text", text: JSON.stringify({ conflicts }, null, 2) }] };
      } catch (e) {
        return wrapErr(e);
      }
    },
  );
}
