#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkForUpdate, isVersionBlocked, runSelfUpdate, UPDATE_COMMAND } from "./cli/update-checker.js";
import { indexWorkspace } from "./rag/indexer.js";
import { startSecureWebUiServer } from "./webui/server/index.js";
import { syncRules } from "./sync/sync-engine.js";
import { detectDrift } from "./sync/drift-detector.js";
import { formatConflictReport, scanWorkspaceConflicts } from "./linter/conflict-scanner.js";
import { collectGitState } from "./handoff/git-collector.js";
import { loadLatestCheckpoint, saveCheckpoint } from "./handoff/checkpoint-store.js";
import { SecurityError } from "./security/errors.js";
import type { IdeTarget } from "./sync/types.js";

export interface CliOptions {
  cwd?: string;
  stdout?: (msg: string) => void;
}

const PRE_COMMIT_HOOK_MARKER = "# megaman pre-commit guard";
const PRE_COMMIT_HOOK_BODY = `#!/bin/sh\n${PRE_COMMIT_HOOK_MARKER} (installed by \`megaman doctor --install-pre-commit-hook\`)\n# Blocks commits with uncommitted changes and no handoff in the last 24h.\nnpx -y @amirreza4710/megaman-mcp doctor --pre-commit\n`;
function flavor(message: string): string {
  return process.env.MEGAMAN_CLI_FLAVOR === "1" ? ` · ${message}` : "";
}
const HELP_TEXT = `Megaman — دستیار مدیریت قواعد و دانش پروژه

Usage: megaman <command> [options]

اگر تازه شروع کرده‌اید:
  1. megaman index       ساخت یا به‌روزرسانی نمایهٔ دانش پروژه
  2. megaman ui          باز کردن رابط گرافیکی محلی
  3. megaman lint        پیدا کردن تعارض میان قواعد

فرمان‌ها:
  index                 نمایه‌سازی فایل‌های Markdown پروژه
  ui                    اجرای رابط گرافیکی محلی روی 127.0.0.1:4710
    --port <number>     انتخاب شمارهٔ پورت دیگر
  sync                  همگام‌سازی قواعد میان ابزارهای ویرایشگر
    --targets <list>    محدود کردن هدف‌ها؛ مثال: cursor,claude
  doctor                بررسی هماهنگی قواعد پروژه
    --pre-exit          بررسی handoff پیش از خروج
    --pre-commit        بررسی handoff پیش از commit
    --install-pre-commit-hook
                        نصب نگهبان خودکار برای commitهای آینده
  lint                  گزارش تعارض‌ها و پیشنهاد Keep/Fix
  handoff               نمایش آخرین یادداشت تحویل کار
    create --summary    ساخت یادداشت تحویل با خلاصهٔ دلخواه
  update                بررسی و نصب نسخهٔ جدید Megaman

نمونه‌های کاربردی:
  megaman index
  megaman ui --port 4711
  megaman sync --targets cursor,claude
  megaman lint
  megaman handoff create --summary "ادامهٔ بررسی قواعد امنیتی"

راهنما:
  megaman --help        نمایش همین راهنما
  megaman help          نمایش همین راهنما
  megaman -h            نمایش همین راهنما
`;

function resolveGitHooksDir(cwd: string): string | null {
  const dotGit = path.join(cwd, ".git");
  try {
    const content = fs.readFileSync(dotGit, "utf8").trim();
    const match = content.match(/^gitdir:\s*(.+)$/);
    if (match) return path.join(path.resolve(cwd, match[1].trim()), "hooks");
    return null;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "EISDIR") {
      return path.join(dotGit, "hooks");
    }
    return null;
  }
}

function installPreCommitHook(cwd: string, out: (msg: string) => void): number {
  const hooksDir = resolveGitHooksDir(cwd);
  if (!hooksDir) {
    out("ERROR: not a git repository. Run this inside a git repo.");
    return 1;
  }
  const hookPath = path.join(hooksDir, "pre-commit");
  fs.mkdirSync(hooksDir, { recursive: true });
  try {
    fs.writeFileSync(hookPath, PRE_COMMIT_HOOK_BODY, { encoding: "utf8", flag: "wx" });
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "EEXIST") {
      if (fs.readFileSync(hookPath, "utf8").includes(PRE_COMMIT_HOOK_MARKER)) {
        out(`Already installed: ${hookPath}`);
        return 0;
      }
      out(
        `ERROR: ${hookPath} already exists and was not created by megaman. Refusing to overwrite it. Add this line to it manually:\n  npx -y @amirreza4710/megaman-mcp doctor --pre-commit`,
      );
      return 1;
    }
    throw err;
  }
  fs.chmodSync(hookPath, 0o755);
  out(`Installed pre-commit hook: ${hookPath}`);
  return 0;
}

export async function runCli(argv: string[], optsOrCwd: string | CliOptions = process.cwd()): Promise<number> {
  const cwd = typeof optsOrCwd === "string" ? optsOrCwd : optsOrCwd.cwd ?? process.cwd();
  const out = typeof optsOrCwd === "string" ? console.log : optsOrCwd.stdout ?? console.log;
  const [cmd, ...rest] = argv;
  const prevCwd = process.cwd();
  try {
    if (cwd !== prevCwd) process.chdir(cwd);
    if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
      out(HELP_TEXT);
      return 0;
    }
    if (cmd === "update") {
      return runSelfUpdate(out);
    }

    if (process.env.MEGAMAN_SKIP_UPDATE_CHECK !== "1" && process.env.VITEST !== "true") {
      try {
        const pkgPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "package.json");
        const pkgVersion = (JSON.parse(fs.readFileSync(pkgPath, "utf8")) as { version?: string }).version ?? "0.0.0";
        if (isVersionBlocked(pkgVersion)) {
          out(`ERROR: Megaman ${pkgVersion} is deprecated and blocked. Run \`megaman update\` or: ${UPDATE_COMMAND}`);
          return 1;
        }
        const updateInfo = await checkForUpdate(pkgVersion);
        if (updateInfo) {
          out(`Update available: ${updateInfo.currentVersion} -> ${updateInfo.latestVersion}. Run \`megaman update\`.`);
        }
      } catch {
        // never block CLI on update check errors
      }
    }
    if (cmd === "index") {
      const res = await indexWorkspace(cwd);
      out(`Indexed ${res.updated} updated, ${res.removed} removed.`);
      return 0;
    }
    if (cmd === "ui") {
      const portIdx = rest.indexOf("--port");
      const port = portIdx >= 0 && rest[portIdx + 1] ? Number(rest[portIdx + 1]) : 4710;
      const srv = await startSecureWebUiServer(cwd, port);
      out(`Megaman WebUI listening on http://127.0.0.1:${srv.port}`);

      const shutdown = () => {
        out("Shutting down Megaman WebUI...");
        void srv.close().catch(() => {});
      };
      process.once("SIGINT", shutdown);
      process.once("SIGTERM", shutdown);
      return 0;
    }
    if (cmd === "sync") {
      const targetsIdx = rest.indexOf("--targets");
      const targets = targetsIdx >= 0 && rest[targetsIdx + 1]
        ? (rest[targetsIdx + 1].split(",") as IdeTarget[])
        : undefined;
      const res = await syncRules({ targets });
      out(`Synced ${res.results.length} target(s).`);
      return 0;
    }
    if (cmd === "doctor") {
      if (rest.includes("--install-pre-commit-hook")) {
        return installPreCommitHook(cwd, out);
      }
      if (rest.includes("--pre-exit") || rest.includes("--pre-commit")) {
        const isPreCommit = rest.includes("--pre-commit");
        const git = await collectGitState(cwd);
        if (git.isGitRepo && git.status.length > 0) {
          const latest = await loadLatestCheckpoint(cwd);
          const hasRecentHandoff =
            latest !== null &&
            Date.now() - new Date(latest.metadata.createdAt).getTime() <= 24 * 60 * 60 * 1000;
          if (!hasRecentHandoff) {
            const action = isPreCommit ? "committing" : "exiting";
            out(
              `WARNING: ${git.status.length} changed file(s) and no handoff in the last 24h. Run \`megaman handoff create --summary "<summary>"\` before ${action}.${flavor("Discipline protects continuity.")}`,
            );
            return 1;
          }
        }
        out("HEALTHY: no uncommitted changes without a recent handoff.");
        return 0;
      }
      const drift = await detectDrift({});
      const outOfSync = drift.results.filter((i) => i.status !== "synced");
      if (outOfSync.length === 0) {
        out("HEALTHY: all rule targets are in sync.");
        return 0;
      }
      out(`DRIFT: ${outOfSync.length} out-of-sync file(s).`);
      return 1;
    }
    if (cmd === "lint") {
      const conflicts = scanWorkspaceConflicts(cwd);
      if (conflicts.length === 0) {
        out("CLEAN: 0 rule conflicts detected.");
        return 0;
      }
      out(`CONFLICTS: ${conflicts.length} rule conflict(s) detected.`);
      out(formatConflictReport(conflicts));
      return 1;
    }
    if (cmd === "handoff") {
      const sub = rest[0] ?? "resume";
      if (sub === "create") {
        const git = await collectGitState(cwd);
        const summaryIdx = rest.indexOf("--summary");
        const summary = summaryIdx >= 0 && rest[summaryIdx + 1] ? rest[summaryIdx + 1] : `CLI handoff on ${git.branch}`;
        const saved = await saveCheckpoint(
          {
            summary,
            nextSteps: [],
            git,
          },
          cwd,
        );
        out(`Saved handoff ${saved.id} (${saved.filePath})${flavor("The journey remains recorded.")}`);
        return 0;
      }
      const latest = await loadLatestCheckpoint(cwd);
      if (!latest) {
        out("No handoff checkpoints found.");
        return 1;
      }
      out(`${latest.metadata.id} [${latest.metadata.branch}]: ${latest.metadata.summary}`);
      return 0;
    }
    out(HELP_TEXT);
    return 0;
  } catch (err) {
    if (err instanceof SecurityError) {
      out(`ERROR: ${err.message}`);
      return 1;
    }
    throw err;
  } finally {
    if (process.cwd() !== prevCwd) process.chdir(prevCwd);
  }
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  let resolved: string;
  try {
    resolved = fs.realpathSync(entry);
  } catch {
    resolved = path.resolve(entry);
  }
  return import.meta.url === pathToFileURL(resolved).href;
}

if (isDirectExecution()) {
  runCli(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
      if (code !== 0) {
        process.exit(code);
      }
    })
    .catch((err: unknown) => {
      console.error(err instanceof SecurityError ? `ERROR: ${err.message}` : "ERROR: Command failed.");
      process.exit(1);
    });
}
