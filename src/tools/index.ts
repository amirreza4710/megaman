// src/tools/index.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { lstatSync, realpathSync, statSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { isContainedWithin, validateDocName } from "../security/pathValidator.js";
import { assertNoPromptInjection } from "../security/promptScanner.js";
import { assertNotSecret } from "../security/secretBlocker.js";
import { SecurityError, wrapMcpToolError } from "../security/errors.js";
import { TelemetryEventBus } from "../telemetry/event-bus.js";
import { detectDrift } from "../sync/drift-detector.js";
import { scanWorkspaceConflicts } from "../linter/conflict-scanner.js";
import { registerCodeGraphTools } from "../mcp/tools/codegraph-tools.js";
import { registerRagTools } from "../mcp/tools/rag-tools.js";
import { registerHandoffTools } from "../mcp/tools/handoff-tools.js";
import { loadSoul, renderSoulContext } from "../soul/soul-loader.js";

const MAX_INPUT = 4096;
const BRANCH_REGEX = /^[a-zA-Z0-9_./-]{1,100}$/;
const WHITELISTED_BRANCHES = new Set(["main", "develop", "release"]);
// Repository-local configuration is untrusted. Permit only ordinary clone
// metadata and keys whose execution-capable values are overridden below.
// A non-standard setup can still use a separately reviewed/manual Git flow.
const SAFE_LOCAL_GIT_KEYS = new Set([
  "core.repositoryformatversion", "core.filemode", "core.bare",
  "core.logallrefupdates", "core.ignorecase", "core.precomposeunicode",
  "core.symlinks", "core.autocrlf", "core.eol", "core.safecrlf",
  "core.fsmonitor", "core.hookspath", "core.sshcommand", "core.pager",
  "diff.external", "protocol.ext.allow", "user.name", "user.email",
  "pull.ff", "pull.rebase",
]);
function isSafeLocalGitKey(key: string): boolean {
  const normalized = key.toLowerCase();
  return SAFE_LOCAL_GIT_KEYS.has(normalized) ||
    /^remote\.[a-z0-9_.-]+\.(url|fetch|pushurl)$/.test(normalized) ||
    /^branch\.[a-z0-9_./-]+\.(remote|merge|rebase)$/.test(normalized);
}
// The host's executable search path and filesystem remain trust boundaries.
// Do not pass arbitrary variables, credentials, proxy settings or dynamic-loader
// overrides to Git. Reject explicit repository/transport selectors rather than
// silently acting on a different workspace or transport than the caller expects.
const SYNC_HOST_ENV = new Set([
  "PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC", "TEMP", "TMP", "TMPDIR",
]);
const SYNC_FORBIDDEN_ENV = new Set([
  "GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE",
  "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_NAMESPACE",
  "GIT_SSH", "GIT_SSH_COMMAND", "GIT_SSH_VARIANT", "GIT_PROXY_COMMAND", "GIT_EXEC_PATH",
]);
function restrictedSyncEnv(emptyConfig: string, home: string): NodeJS.ProcessEnv {
  if (Object.keys(process.env).some((key) => SYNC_FORBIDDEN_ENV.has(key.toUpperCase()))) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Inherited Git repository or transport settings require reviewed manual Git");
  }
  return {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => SYNC_HOST_ENV.has(key.toUpperCase()))),
    HOME: home,
    LC_ALL: "C",
    GIT_TERMINAL_PROMPT: "0",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: emptyConfig,
  };
}

function isAbsoluteLocalOrigin(value: string): boolean {
  // Only native absolute paths, not UNC/network-share or file:// URLs.
  return process.platform === "win32"
    ? /^[a-zA-Z]:[\\/]/.test(value)
    : value.startsWith("/") && !value.startsWith("//");
}

function validatedSyncOrigin(rawValues: string): string {
  const values = rawValues.split("\0");
  // --null emits one delimiter. Multiple values/empty values are ambiguous.
  if (values.length !== 2 || values[1] !== "" || !values[0] || /[\u0000-\u001f\u007f]/.test(values[0])) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Origin must have one reviewed, supported URL or local repository path");
  }
  const value = values[0];
  if (isAbsoluteLocalOrigin(value)) {
    try {
      const real = realpathSync.native(value);
      if (isAbsoluteLocalOrigin(real) && statSync(real).isDirectory()) return real;
    } catch { /* No filesystem paths in error responses. */ }
  } else if (value.startsWith("https://") && !/[\\\s]/.test(value)) {
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && url.hostname && !url.username && !url.password && !url.search && !url.hash) {
        return url.href;
      }
    } catch { /* No untrusted URL in error responses. */ }
  }
  throw new SecurityError("E_PATH_FORBIDDEN", "Origin transport requires reviewed manual Git; only credential-free HTTPS or native absolute local paths are supported");
}

const GIT_PULL_TIMEOUT_MS = 30_000;
const GIT_PULL_MAX_BUFFER = 1024 * 1024;
const EMPTY_HOOKS_PATH = process.platform === "win32" ? "NUL" : "/dev/null";
const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const approvalFlavor = process.env.MEGAMAN_CLI_FLAVOR === "1" ? " · Approval keeps the core aligned." : "";

function assertNotSecretResolvedPath(workspaceReal: string, resolvedTarget: string): void {
  const rel = path.relative(workspaceReal, resolvedTarget);
  const segments = rel.split(path.sep).filter((segment) => segment.length > 0 && segment !== ".");
  for (const segment of segments) {
    assertNotSecret(segment);
  }
  assertNotSecret(path.basename(resolvedTarget));
}

export function resolveDocPath(docName: string, cwd = process.cwd()): string {
  validateDocName(docName, cwd);

  const workspaceResolved = path.resolve(cwd);
  let workspaceReal: string;
  try {
    workspaceReal = realpathSync(workspaceResolved);
  } catch {
    throw new SecurityError("E_PATH_FORBIDDEN", "Workspace root is not accessible");
  }

  const candidates = [
    path.resolve(workspaceResolved, docName),
    path.resolve(workspaceResolved, "docs", docName),
  ];

  let selectedCandidate: string | null = null;
  for (const candidate of candidates) {
    try {
      lstatSync(candidate);
      selectedCandidate = candidate;
      break;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "ENOENT" || code === "ENOTDIR") {
        continue;
      }
      throw new SecurityError("E_PATH_FORBIDDEN", "Document path is not accessible");
    }
  }

  if (selectedCandidate === null) {
    const docsDir = path.resolve(workspaceResolved, "docs");
    try {
      if (lstatSync(docsDir).isSymbolicLink()) {
        try {
          realpathSync(docsDir);
        } catch {
          throw new SecurityError("E_PATH_FORBIDDEN", "Document path cannot be resolved");
        }
      }
    } catch (err) {
      if (err instanceof SecurityError) throw err;
    }

    const notFound = new Error("Document not found") as NodeJS.ErrnoException;
    notFound.code = "ENOENT";
    throw notFound;
  }

  let resolvedTarget: string;
  try {
    resolvedTarget = realpathSync(selectedCandidate);
  } catch {
    throw new SecurityError("E_PATH_FORBIDDEN", "Document path cannot be resolved");
  }

  if (!isContainedWithin(workspaceReal, resolvedTarget)) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Resolved document path escapes workspace root");
  }

  assertNotSecretResolvedPath(workspaceReal, resolvedTarget);

  let targetStat;
  try {
    targetStat = statSync(resolvedTarget);
  } catch {
    throw new SecurityError("E_PATH_FORBIDDEN", "Document path is not accessible");
  }

  if (!targetStat.isFile()) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Document path must be a regular file");
  }

  if (path.extname(resolvedTarget).toLowerCase() !== ".md") {
    throw new SecurityError("E_PATH_FORBIDDEN", "Document path must be a Markdown file");
  }

  return resolvedTarget;
}

/** Called only after git pull has completed; blocked output never implies rollback. */
export function validateCompletedPullOutput(stdout: string): string {
  const output = stdout || "ok";
  try {
    assertNoPromptInjection(output);
  } catch (error) {
    if (error instanceof SecurityError && (error.code === "E_PROMPT_INJECTION" || error.code === "E_RESOURCE_LIMIT")) {
      throw new SecurityError(error.code, "Git pull completed but its output was blocked; the workspace may have changed. Inspect status before any retry.");
    }
    throw error;
  }
  return output;
}

export function registerTools(server: McpServer): void {
  const telemetry = new TelemetryEventBus(process.cwd());

  // FR-01: read_megaman_doc
  server.registerTool(
    "read_megaman_doc",
    {
      description: "Read a whitelisted Megaman document (workspace or bundled)",
      inputSchema: { docName: z.string().max(MAX_INPUT) },
    },
    async ({ docName }) => {
      try {
        validateDocName(docName);
        assertNotSecret(docName);
        if (docName === "SOUL.md") {
          const loaded = loadSoul(process.cwd());
          return { content: [{ type: "text", text: renderSoulContext(loaded) }] };
        }
        const resolvedPath = resolveDocPath(docName);
        const content = await readFile(resolvedPath, "utf8");
        assertNoPromptInjection(content);
        return { content: [{ type: "text", text: content }] };
      } catch (e) {
        return wrapMcpToolError(e, "tool_failed");
      }
    },
  );

  // FR-02: sync_megaman_branch (requires approval)
  server.registerTool(
    "sync_megaman_branch",
    {
      description: `Run git pull on a whitelisted branch. The host MUST obtain explicit user approval for this invocation before calling the tool; approval is not inferred or self-granted by Megaman.${approvalFlavor}`,
      inputSchema: { branchName: z.string().max(MAX_INPUT) },
    },
    async ({ branchName }) => {
      let configDir: string | undefined;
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
        // A regular empty file works on Git for Windows as well as POSIX.
        // Node's Windows null-device path caused Git config to fail in CI.
        // Create it outside the repository, exclusively, for this invocation.
        configDir = await mkdtemp(path.join(tmpdir(), "megaman-git-config-"));
        const emptyGlobalConfig = path.join(configDir, "empty.gitconfig");
        await writeFile(emptyGlobalConfig, "", { flag: "wx", mode: 0o600 });
        const gitOptions = {
          cwd: realpathSync.native(process.cwd()),
          timeout: GIT_PULL_TIMEOUT_MS,
          maxBuffer: GIT_PULL_MAX_BUFFER,
          windowsHide: true,
          env: restrictedSyncEnv(emptyGlobalConfig, configDir),
        };
        // Do not follow include/includeIf or return configuration values to the
        // client. Unknown local keys (including filters, drivers, helpers and
        // worktree-config extensions) block before any pull is attempted.
        const { stdout: configKeys } = await exec(
          "git",
          ["config", "--local", "--no-includes", "--name-only", "--null", "--list"],
          gitOptions,
        );
        const keys = configKeys.split("\0").filter(Boolean);
        if (keys.some((key) => !isSafeLocalGitKey(key))) {
          throw new SecurityError("E_PATH_FORBIDDEN", "Repository-local Git configuration is outside the approved sync profile; review it before using Git manually");
        }
        // Restrict the working checkout: a pull updates the current branch,
        // not necessarily the remote branch supplied as an argument.
        // Linked worktrees, bare repositories and non-root callers use manual Git.
        const gitDir = lstatSync(path.join(gitOptions.cwd, ".git"), { throwIfNoEntry: false });
        if (!gitDir?.isDirectory() || gitDir.isSymbolicLink()) {
          throw new SecurityError("E_PATH_FORBIDDEN", "Sync requires a standard repository root");
        }
        let currentBranch: string;
        let origin: string;
        try {
          const top = await exec("git", ["rev-parse", "--show-toplevel"], gitOptions);
          if (realpathSync.native(top.stdout.trim()) !== gitOptions.cwd) {
            throw new SecurityError("E_PATH_FORBIDDEN", "Sync requires a standard repository root");
          }
          currentBranch = (await exec("git", ["symbolic-ref", "--quiet", "--short", "HEAD"], gitOptions)).stdout.trim();
          const remote = await exec("git", ["config", "--local", "--no-includes", "--null", "--get-all", "remote.origin.url"], gitOptions);
          origin = validatedSyncOrigin(remote.stdout);
        } catch (e) {
          if (e instanceof SecurityError) throw e;
          throw new SecurityError("E_PATH_FORBIDDEN", "Sync checkout or origin cannot be verified");
        }
        if (currentBranch !== branchName) {
          throw new SecurityError("E_PATH_FORBIDDEN", "Checked-out branch must match the requested sync branch");
        }
        // Pass the validated origin directly rather than re-resolving its name.
        // This does not prove the host's identity or pin the remote tip, and
        // is not a lock against concurrent mutation of the checkout.
        const { stdout } = await exec(
          "git",
          [
            "-c",
            "core.fsmonitor=false",
            "-c",
            `core.hooksPath=${EMPTY_HOOKS_PATH}`,
            "-c",
            "core.sshCommand=false",
            "-c",
            "protocol.ext.allow=never",
            "-c",
            "protocol.allow=never",
            "-c",
            "protocol.file.allow=user",
            "-c",
            "protocol.https.allow=always",
            "-c",
            "protocol.http.allow=never",
            "-c",
            "protocol.ssh.allow=never",
            "-c",
            "protocol.git.allow=never",
            "-c",
            "core.pager=cat",
            "-c",
            "diff.external=",
            "-c",
            "http.followRedirects=false",
            "pull",
            "--ff-only",
            "--no-rebase",
            "--no-recurse-submodules",
            "--",
            origin,
            `refs/heads/${branchName}`,
          ],
          gitOptions,
        );
        return { content: [{ type: "text", text: validateCompletedPullOutput(stdout) }] };
      } catch (e) {
        return wrapMcpToolError(e, "tool_failed");
      } finally {
        if (configDir) {
          // Only the private, per-invocation empty config is removed.
          // Cleanup failure must not misreport a pull that already completed.
          await rm(configDir, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
        }
      }
    },
  );

  // FR-03: get_project_status
  server.registerTool(
    "get_project_status",
    {
      description: "Return non-sensitive Megaman MCP server status",
      inputSchema: {},
    },
    async () => {
      try {
        const pkg = JSON.parse(await readFile(path.resolve(PACKAGE_ROOT, "package.json"), "utf8"));
        assertNoPromptInjection(process.cwd());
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
        return wrapMcpToolError(e, "tool_failed");
      }
    },
  );

  // FR-04..05: RAG tools (search_knowledge, get_related_notes)
  registerRagTools(server, process.cwd());

  // FR-06..07: Handoff tools (create_handoff, resume_latest_handoff)
  registerHandoffTools(server);
  registerCodeGraphTools(server);

  // FR-08: check_rule_drift
  server.registerTool(
    "check_rule_drift",
    {
      description: "Detect rule drift across synced IDE target files (.cursor, .windsurfrules, CLAUDE.md, etc.)",
      inputSchema: {},
    },
    async () => {
      try {
        telemetry.emit({ type: "tool_call", source: "mcp", message: "check_rule_drift" });
        const report = await detectDrift({});
        const output = JSON.stringify(report, null, 2);
        assertNoPromptInjection(output);
        return { content: [{ type: "text", text: output }] };
      } catch (e) {
        return wrapMcpToolError(e, "tool_failed");
      }
    },
  );

  // FR-09: audit_rule_conflicts
  server.registerTool(
    "audit_rule_conflicts",
    {
      description: "Scan workspace Markdown rule files for opposing or conflicting directives",
      inputSchema: {
        similarityThreshold: z.number().min(0).max(1).optional(),
      },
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
        const output = JSON.stringify({ conflicts }, null, 2);
        assertNoPromptInjection(output);
        return { content: [{ type: "text", text: output }] };
      } catch (e) {
        return wrapMcpToolError(e, "tool_failed");
      }
    },
  );
}
