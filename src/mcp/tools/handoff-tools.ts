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
import { wrapMcpToolError } from "../../security/errors.js";

const MAX_RESUME_CHARS = 1200; // UTF-16 code units, not a model-specific token limit.

// Rough character-based estimate only; actual token counts vary by tokenizer and language.
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

// Length is measured in UTF-16 units, like the existing brief cap.
function boundedText(text: string, budget: number): string {
  if (text.length <= budget) return text;
  if (budget <= 0) return "";
  let prefix = text.slice(0, budget - 1);
  // Do not split a surrogate pair at the truncation boundary.
  if (/[\uD800-\uDBFF]$/.test(prefix)) prefix = prefix.slice(0, -1);
  return `${prefix.trimEnd()}…`;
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
  const time = metadata.createdAt || "unknown";
  const sections = [{ label: "Summary: ", text: metadata.summary }];
  const addList = (label: string, entries: string[] = []) => {
    if (entries.length > 0) {
      sections.push({ label, text: entries.slice(0, 5).map((item) => `- ${item}`).join("\n") });
    }
  };
  addList("Next:\n", metadata.nextSteps);
  addList("Failing tests:\n", metadata.failingTests);
  addList("Open todos:\n", metadata.openTodos);
  if (metadata.wikilinks.length > 0) {
    sections.push({ label: "Refs: ", text: metadata.wikilinks.join(" ") });
  }

  const stale = lines[0];
  const full = [
    ...lines,
    `Handoff: ${metadata.id}`,
    `Time: ${time} | Branch: ${metadata.branch} | Changed: ${changedCount} file(s)`,
    ...sections.map(({ label, text }) => label + text),
  ].join("\n");
  if (full.length <= MAX_RESUME_CHARS) return full;

  // Reserve the stable metadata and each populated section label. Distribute
  // the remaining space fairly; short sections donate their unused share.
  const header = [
    ...(stale ? [boundedText(stale, 180)] : []),
    `Handoff: ${boundedText(metadata.id, 80)}`,
    `Time: ${boundedText(time, 48)} | Branch: ${boundedText(metadata.branch, 100)} | Changed: ${changedCount} file(s)`,
  ].join("\n");
  const footer = "... (truncated)";
  let remaining = MAX_RESUME_CHARS - header.length - footer.length -
    sections.length - 1 - sections.reduce((total, { label }) => total + label.length, 0);
  const budgets = sections.map(() => 0);
  const ordered = sections.map((section, index) => ({ length: section.text.length, index }))
    .sort((left, right) => left.length - right.length);
  for (let i = 0; i < ordered.length; i++) {
    const { length, index } = ordered[i]!;
    const share = Math.floor(remaining / (ordered.length - i));
    budgets[index] = Math.min(length, share);
    remaining -= budgets[index]!;
  }
  return [
    header,
    ...sections.map(({ label, text }, index) => label + boundedText(text, budgets[index]!)),
    footer,
  ].join("\n");
}

export function registerHandoffTools(
  server: McpServer,
  options?: { cwd?: string },
): void {
  const cwd = options?.cwd ?? process.cwd();

  server.registerTool(
    "create_handoff",
    {
      description: "Create a git-aware session handoff checkpoint in .megaman/sessions/",
      inputSchema: {
        summary: z.string().min(1).max(1000),
        nextSteps: z.array(z.string().max(300)).max(10).optional(),
        relatedDocs: z.array(z.string().max(100)).max(10).optional(),
        failingTests: z.array(z.string().max(300)).max(20).optional(),
        openTodos: z.array(z.string().max(300)).max(20).optional(),
      },
    },
    async ({ summary, nextSteps, relatedDocs, failingTests, openTodos }) => {
      try {
        assertNotSecret(summary);
        assertNoPromptInjection(summary);
        for (const item of [...(nextSteps ?? []), ...(failingTests ?? []), ...(openTodos ?? []), ...(relatedDocs ?? [])]) {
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
        return wrapMcpToolError(e, "handoff_tool_failed");
      }
    },
  );

  server.registerTool(
    "resume_latest_handoff",
    {
      description: "Load the latest handoff checkpoint as a compact brief (up to 1200 UTF-16 code units; token count varies by tokenizer)",
      inputSchema: {},
    },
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
        assertNoPromptInjection(brief);
        return {
          content: [{ type: "text", text: brief }],
        };
      } catch (e) {
        return wrapMcpToolError(e, "handoff_tool_failed");
      }
    },
  );
}
