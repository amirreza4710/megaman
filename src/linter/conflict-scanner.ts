// src/linter/conflict-scanner.ts
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { ALL_ADAPTERS } from "../sync/adapters/index.js";

export interface DirectiveEntry {
  file: string;
  line: number;
  text: string;
  polarity: "positive" | "negative";
  keyword: string;
  subjectTokens: string[];
}

export interface ConflictRecommendation {
  keep: "A" | "B";
  reason: string;
}

export interface RuleConflict {
  id: string;
  severity: "high" | "medium";
  similarity: number;
  opposingPair: [string, string];
  ruleA: { file: string; line: number; text: string; keyword: string };
  ruleB: { file: string; line: number; text: string; keyword: string };
  recommendation?: ConflictRecommendation;
}

export interface ScanOptions {
  similarityThreshold?: number;
  files?: string[];
  fileMtimes?: Record<string, number>;
}

const OPPOSING_PAIRS: ReadonlyArray<[string[], string[]]> = [
  [["always"], ["never"]],
  [["must"], ["must not", "never"]],
  [["use"], ["avoid", "do not use", "don't use"]],
  [["enable"], ["disable"]],
  [["allow", "permit"], ["forbid", "disallow", "prohibit"]],
  [["require"], ["skip", "omit"]],
  [["include"], ["exclude"]],
  [["sync", "synchronous"], ["async", "asynchronous"]],
  // Persian opposing pairs
  [["همیشه"], ["هرگز"]],
  [["باید"], ["نباید"]],
  [["استفاده کن"], ["استفاده نکن", "نکن"]],
  [["فعال کن"], ["غیرفعال کن"]],
  [["مجاز است"], ["ممنوع است"]],
  [["الزامی است"], ["لازم نیست"]],
  [["شامل شود"], ["حذف شود"]],
  [["همگام"], ["ناهمگام"]],
];

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of",
  "with", "by", "from", "is", "are", "be", "should", "shall", "will", "can",
  "do", "not", "don't", "it", "this", "that", "all", "any", "every", "when",
  "if", "then", "than", "as", "into", "onto", "your", "our", "their",
  // Persian stop words (polarity words are intentionally excluded)
  "و", "یا", "در", "به", "از", "که", "این", "آن", "است", "را", "با", "برای",
  "تا", "بر", "هم", "یک", "های", "ها", "می", "شود", "کند", "کنید", "باشد", "دارد",
]);

const CONCEPT_SYNONYMS: Record<string, string> = {
  async: "__concept_async_sync__",
  await: "__concept_async_sync__",
  asynchronous: "__concept_async_sync__",
  sync: "__concept_async_sync__",
  synchronous: "__concept_async_sync__",
};

const ALL_POLARITY_WORDS = new Set(
  OPPOSING_PAIRS.flatMap(([pos, neg]) => [...pos, ...neg]).flatMap((phrase) =>
    phrase.split(/\s+/),
  ),
);

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\u064A/g, "\u06CC") // Arabic ي -> Persian ی
    .replace(/\u0643/g, "\u06A9") // Arabic ك -> Persian ک
    .replace(/[\u0640\u064B-\u065F\u0670]/g, "") // strip tatweel & diacritics
    .replace(/\u200C/g, " ") // normalize ZWNJ to space
    .replace(/[`*_~#>\[\]()]/g, " ")
    .replace(/[^a-z0-9\u0600-\u06FF\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSubjectTokens(normalized: string): string[] {
  return normalized
    .split(" ")
    .filter(
      (tok) =>
        tok.length > 1 &&
        !STOP_WORDS.has(tok) &&
        (!ALL_POLARITY_WORDS.has(tok) || tok in CONCEPT_SYNONYMS),
    )
    .map((tok) => CONCEPT_SYNONYMS[tok] ?? tok);
}

function matchPolarity(
  normalized: string,
): { polarity: "positive" | "negative"; keyword: string; groupIndex: number } | null {
  for (let i = 0; i < OPPOSING_PAIRS.length; i++) {
    const [positives, negatives] = OPPOSING_PAIRS[i];
    // Check negative phrases first so "must not" matches before "must"
    for (const neg of negatives) {
      const escaped = neg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
      const pattern = new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`);
      if (pattern.test(normalized)) {
        return { polarity: "negative", keyword: neg, groupIndex: i };
      }
    }
    for (const pos of positives) {
      const escaped = pos.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
      const pattern = new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`);
      if (pattern.test(normalized)) {
        return { polarity: "positive", keyword: pos, groupIndex: i };
      }
    }
  }
  return null;
}

export function extractDirectives(file: string, content: string): DirectiveEntry[] {
  const lines = content.split(/\r?\n/);
  const entries: DirectiveEntry[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx].trim();
    if (!rawLine || rawLine.startsWith("```") || rawLine.startsWith("<!--")) {
      continue;
    }

    const normalized = normalizeText(rawLine);
    if (!normalized) continue;

    const match = matchPolarity(normalized);
    if (!match) continue;

    const subjectTokens = extractSubjectTokens(normalized);
    if (subjectTokens.length < 1) continue;

    entries.push({
      file,
      line: idx + 1,
      text: rawLine,
      polarity: match.polarity,
      keyword: match.keyword,
      subjectTokens,
    });
  }

  return entries;
}

export function jaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function buildRecommendation(
  fileA: string,
  fileB: string,
  fileMtimes?: Record<string, number>,
): ConflictRecommendation {
  const baseA = path.basename(fileA).toUpperCase();
  const baseB = path.basename(fileB).toUpperCase();

  if (baseA === "BOOT.MD" && baseB !== "BOOT.MD") {
    return { keep: "A", reason: "BOOT.md is the canonical authority." };
  }
  if (baseB === "BOOT.MD" && baseA !== "BOOT.MD") {
    return { keep: "B", reason: "BOOT.md is the canonical authority." };
  }

  const mtimeA = fileMtimes?.[fileA];
  const mtimeB = fileMtimes?.[fileB];
  if (mtimeA !== undefined && mtimeB !== undefined && mtimeA !== mtimeB) {
    return mtimeA > mtimeB
      ? { keep: "A", reason: `${fileA} was modified more recently.` }
      : { keep: "B", reason: `${fileB} was modified more recently.` };
  }

  return { keep: "A", reason: `${fileA} is listed first as primary.` };
}

function sharesConceptToken(tokensA: string[], tokensB: string[]): boolean {
  const setB = new Set(tokensB);
  return tokensA.some((t) => t.startsWith("__concept_") && setB.has(t));
}

export function scanRuleConflicts(
  documents: Array<{ file: string; content: string }>,
  options: ScanOptions = {},
): RuleConflict[] {
  const threshold = options.similarityThreshold ?? 0.45;
  const allDirectives: Array<DirectiveEntry & { groupIndex: number }> = [];

  for (const doc of documents) {
    const directives = extractDirectives(doc.file, doc.content);
    for (const d of directives) {
      const normalized = normalizeText(d.text);
      const match = matchPolarity(normalized);
      if (match) {
        allDirectives.push({ ...d, groupIndex: match.groupIndex });
      }
    }
  }

  const conflicts: RuleConflict[] = [];
  for (let i = 0; i < allDirectives.length; i++) {
    for (let j = i + 1; j < allDirectives.length; j++) {
      const a = allDirectives[i];
      const b = allDirectives[j];

      if (a.groupIndex !== b.groupIndex) continue;
      if (a.polarity === b.polarity) continue;

      const similarity = jaccardSimilarity(a.subjectTokens, b.subjectTokens);
      // Concept matches use their own 0.3 floor and do NOT depend on
      // whether the caller passed similarityThreshold explicitly: the same
      // threshold value must behave the same passed or not. (Previously the
      // gate `similarityThreshold === undefined` silently disabled concept
      // matching for any explicit threshold, so an MCP caller passing 0.45
      // lost paraphrase pairs that the default path found.)
      const conceptMatch =
        similarity >= 0.3 &&
        sharesConceptToken(a.subjectTokens, b.subjectTokens);

      if (similarity < threshold && !conceptMatch) continue;

      conflicts.push({
        id: `conflict-${conflicts.length + 1}`,
        severity: similarity >= 0.7 ? "high" : "medium",
        similarity: Number(similarity.toFixed(3)),
        opposingPair: [a.keyword, b.keyword],
        ruleA: { file: a.file, line: a.line, text: a.text, keyword: a.keyword },
        ruleB: { file: b.file, line: b.line, text: b.text, keyword: b.keyword },
        recommendation: buildRecommendation(a.file, b.file, options.fileMtimes),
      });
    }
  }

  return conflicts.sort((x, y) => y.similarity - x.similarity);
}

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  ".megaman",
  "dist",
  "coverage",
  ".next",
  "build",
  "out",
]);

// Generated adapter target files mirror BOOT.md; exclude them so the same
// conflict is not double-reported across BOOT.md and its synced targets.
// Derived from the adapters themselves so the list cannot drift out of sync
// with the real sync targets (a hardcoded list previously missed CLAUDE.md
// and .agent/rules/megaman-core.md and listed two non-targets).
const GENERATED_ADAPTER_TARGETS = new Set(
  ALL_ADAPTERS.map((adapter) => adapter.relativePath),
);

function isRuleFile(relPosixPath: string): boolean {
  if (GENERATED_ADAPTER_TARGETS.has(relPosixPath)) return false;
  const base = path.posix.basename(relPosixPath);
  if (relPosixPath.endsWith(".md") || relPosixPath.endsWith(".mdc")) return true;
  if (base === ".cursorrules") return true;
  if (relPosixPath.startsWith(".cursor/rules/")) return true;
  return false;
}

function collectRuleFiles(workspaceDir: string, currentDir = workspaceDir): string[] {
  const results: string[] = [];
  let entries;
  try {
    entries = readdirSync(currentDir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      results.push(...collectRuleFiles(workspaceDir, path.join(currentDir, entry.name)));
    } else if (entry.isFile()) {
      const fullPath = path.join(currentDir, entry.name);
      const relPosix = path.relative(workspaceDir, fullPath).split(path.sep).join("/");
      if (isRuleFile(relPosix)) {
        results.push(relPosix);
      }
    }
  }

  return results.sort();
}

export function scanWorkspaceConflicts(
  workspaceDir: string = process.cwd(),
  options: ScanOptions = {},
): RuleConflict[] {
  const targetFiles =
    options.files && options.files.length > 0
      ? options.files
      : collectRuleFiles(workspaceDir);

  const documents: Array<{ file: string; content: string }> = [];
  const fileMtimes: Record<string, number> = { ...(options.fileMtimes ?? {}) };

  for (const relPath of targetFiles) {
    const fullPath = path.resolve(workspaceDir, relPath);
    if (!existsSync(fullPath)) continue;
    documents.push({
      file: relPath,
      content: readFileSync(fullPath, "utf8"),
    });
    if (fileMtimes[relPath] === undefined) {
      try {
        fileMtimes[relPath] = statSync(fullPath).mtimeMs;
      } catch {
        // ignore stat errors
      }
    }
  }

  return scanRuleConflicts(documents, { ...options, fileMtimes });
}

export function formatConflictReport(conflicts: RuleConflict[]): string {
  if (conflicts.length === 0) {
    return "No rule conflicts detected.";
  }

  const lines = [`Detected ${conflicts.length} rule conflict(s):`];
  for (const c of conflicts) {
    lines.push(
      `[${c.severity.toUpperCase()}] (${(c.similarity * 100).toFixed(0)}% similar | "${c.opposingPair[0]}" vs "${c.opposingPair[1]}")`,
    );
    lines.push(`  A: ${c.ruleA.file}:${c.ruleA.line} -> ${c.ruleA.text}`);
    lines.push(`  B: ${c.ruleB.file}:${c.ruleB.line} -> ${c.ruleB.text}`);
    if (c.recommendation) {
      const keepRule = c.recommendation.keep === "A" ? c.ruleA : c.ruleB;
      const dropRule = c.recommendation.keep === "A" ? c.ruleB : c.ruleA;
      lines.push(`  Keep: ${keepRule.file}:${keepRule.line} (${c.recommendation.reason})`);
      lines.push(`  Fix: Delete ${dropRule.file}:${dropRule.line}, keep ${keepRule.file}:${keepRule.line}.`);
    }
  }
  return lines.join("\n");
}
