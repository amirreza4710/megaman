import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { collectGitState } from "../../handoff/git-collector.js";
import {
  loadLatestCheckpoint,
  saveCheckpoint,
  type LoadedCheckpoint,
} from "../../handoff/checkpoint-store.js";
import { assertNoPromptInjection } from "../../security/promptScanner.js";
import { assertNotSecret } from "../../security/secretBlocker.js";
import { SecurityError } from "../../security/errors.js";
import { logger } from "../../security/logger.js";

const MAX_RESUME_CHARS = 1200; // ~300 tokens, safely under 400 tokens

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function formatResumeBrief(
  checkpoint: LoadedCheckpoint,
  currentGit?: { branch: string | null; recentCommits: string[]; status?: string[] },
  now: Date = new Date(),
): string {
  const { metadata } = checkpoint;
  const lines: string[] = [];

  if (currentGit) {
    const currentBranch = currentGit.branch ?? "unknown";
    const currentHead = currentGit.recentCommits[0]?.split(" ")[0];
    const ageMs = metadata.createdAt ? now.getTime() - new Date(metadata.createdAt).getTime() : 0;
    const ageDays = Math.max(0, Math.floor(ageMs / (24 * 60 * 60 * 1000)));
    const diffs: string[] = [];
    if (metadata.branch && currentBranch !== metadata.branch) {
      diffs.push(`branch ${metadata.branch} -> ${currentBranch}`);
    }
    if (metadata.headSha && currentHead && currentHead !== metadata.headSha) {
      diffs.push(`HEAD ${metadata.headSha} -> ${currentHead}`);
    }
    if (diffs.length > 0 || ageDays >= 1) {
      lines.push(`STALE (${ageDays}d old${diffs.length > 0 ? `; ${diffs.join(", ")}` : ""})`);
    }
  }

  const changedCount = currentGit?.status?.length ?? metadata.changedFilesCount ?? 0;

  lines.push(
    `Handoff: ${metadata.id}`,
    `Time: ${metadata.createdAt || "unknown"} | Branch: ${metadata.branch} | Changed: ${changedCount} file(s)`,
    `Summary: ${metadata.summary}`,
  );

  if (metadata.nextSteps.length > 0) {
    lines.push("Next:");
    for (const step of metadata.nextSteps.slice(0, 5)) {
      lines.push(`- ${step}`);
    }
  }

  if (metadata.failingTests && metadata.failingTests.length > 0) {
    lines.push("Failing tests:");
    for (const test of metadata.failingTests.slice(0, 5)) {
      lines.push(`- ${test}`);
    }
  }

  if (metadata.openTodos && metadata.openTodos.length > 0) {
    lines.push("Open todos:");
    for (const todo of metadata.openTodos.slice(0, 5)) {
      lines.push(`- ${todo}`);
    }
  }

  if (metadata.wikilinks.length > 0) {
    lines.push(`Refs: ${metadata.wikilinks.join(" ")}`);
  }

  const full = lines.join("\n");
  if (full.length <= MAX_RESUME_CHARS) return full;
  return `${full.slice(0, MAX_RESUME_CHARS - 16).trimEnd()}\n... (truncated)`;
}

function wrapToolError(e: unknown): { isError: true; content: { type: "text"; text: string }[] } {
  const code = e instanceof SecurityError ? e.code : "E_INTERNAL";
  logger.warn("handoff_tool_failed", { code });
  return { isError: true, content: [{ type: "text", text: code }] };
}

export function registerHandoffTools(
  server: McpServer,
  options?: { cwd?: string },
): void {
  const cwd = options?.cwd ?? process.cwd();

  server.tool(
    "create_handoff",
    "Create a git-aware session handoff checkpoint in .megaman/sessions/",
    {
      summary: z.string().min(1).max(1000),
      nextSteps: z.array(z.string().max(300)).max(10).optional(),
      relatedDocs: z.array(z.string().max(100)).max(10).optional(),
      failingTests: z.array(z.string().max(300)).max(20).optional(),
      openTodos: z.array(z.string().max(300)).max(20).optional(),
    },
    async ({ summary, nextSteps, relatedDocs, failingTests, openTodos }) => {
      try {
        assertNotSecret(summary);
        assertNoPromptInjection(summary);
        for (const item of [...(nextSteps ?? []), ...(failingTests ?? []), ...(openTodos ?? [])]) {
          assertNotSecret(item);
          assertNoPromptInjection(item);
        }

        const git = await collectGitState(cwd);
        const saved = await saveCheckpoint(
          { summary, nextSteps, relatedDocs, failingTests, openTodos, git },
          cwd,
        );

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                id: saved.id,
                filePath: saved.filePath,
                branch: saved.metadata.branch,
                isGitRepo: saved.metadata.isGitRepo,
                wikilinks: saved.metadata.wikilinks,
              }),
            },
          ],
        };
      } catch (e) {
        return wrapToolError(e);
      }
    },
  );

  server.tool(
    "resume_latest_handoff",
    "Load the latest handoff checkpoint as a compact brief under 400 tokens",
    {},
    async () => {
      try {
        const latest = await loadLatestCheckpoint(cwd);
        if (!latest) {
          return {
            content: [{ type: "text", text: "No handoff checkpoints found in .megaman/sessions/." }],
          };
        }

        const currentGit = await collectGitState(cwd);
        const brief = formatResumeBrief(latest, currentGit);
        return {
          content: [{ type: "text", text: brief }],
        };
      } catch (e) {
        return wrapToolError(e);
      }
    },
  );
}
