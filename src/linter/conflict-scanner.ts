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

interface CompiledPolarityPattern {
  polarity: "positive" | "negative";
  keyword: string;
  groupIndex: number;
  pattern: RegExp;
}

function compilePhrasePattern(phrase: string): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`);
}

const COMPILED_POLARITY_PATTERNS: ReadonlyArray<CompiledPolarityPattern> =
  OPPOSING_PAIRS.flatMap(([positives, negatives], groupIndex) => [
    // Check negative phrases first so "must not" matches before "must"
    ...negatives.map((keyword) => ({
      polarity: "negative" as const,
      keyword,
      groupIndex,
      pattern: compilePhrasePattern(keyword),
    })),
    ...positives.map((keyword) => ({
      polarity: "positive" as const,
      keyword,
      groupIndex,
      pattern: compilePhrasePattern(keyword),
    })),
  ]);

function matchPolarity(
  normalized: string,
): { polarity: "positive" | "negative"; keyword: string; groupIndex: number } | null {
  for (const compiled of COMPILED_POLARITY_PATTERNS) {
    if (compiled.pattern.test(normalized)) {
      return {
        polarity: compiled.polarity,
        keyword: compiled.keyword,
        groupIndex: compiled.groupIndex,
      };
    }
  }
  return null;
}

interface IndexedDirective extends DirectiveEntry {
  groupIndex: number;
  order: number;
  subjectTokenSet: Set<string>;
  conceptTokens: string[];
}

function extractIndexedDirectives(
  file: string,
  content: string,
  startOrder: number,
): IndexedDirective[] {
  const lines = content.split(/\r?\n/);
  const entries: IndexedDirective[] = [];
  let order = startOrder;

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

    const subjectTokenSet = new Set(subjectTokens);
    const conceptTokens: string[] = [];
    for (const tok of subjectTokenSet) {
      if (tok.startsWith("__concept_")) {
        conceptTokens.push(tok);
      }
    }

    entries.push({
      file,
      line: idx + 1,
      text: rawLine,
      polarity: match.polarity,
      keyword: match.keyword,
      subjectTokens,
      groupIndex: match.groupIndex,
      order: order++,
      subjectTokenSet,
      conceptTokens,
    });
  }

  return entries;
}

export function extractDirectives(file: string, content: string): DirectiveEntry[] {
  return extractIndexedDirectives(file, content, 0).map(
    ({ file: f, line, text, polarity, keyword, subjectTokens }) => ({
      file: f,
      line,
      text,
      polarity,
      keyword,
      subjectTokens,
    }),
  );
}

function jaccardSimilaritySets(
  setA: ReadonlySet<string>,
  setB: ReadonlySet<string>,
): number {
  if (setA.size === 0 || setB.size === 0) return 0;

  const [smaller, larger] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  let intersection = 0;
  for (const tok of smaller) {
    if (larger.has(tok)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function jaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  return jaccardSimilaritySets(new Set(tokensA), new Set(tokensB));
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

function sharesConceptTokenIndexed(a: IndexedDirective, b: IndexedDirective): boolean {
  if (a.conceptTokens.length === 0 || b.conceptTokens.length === 0) return false;
  for (const tok of a.conceptTokens) {
    if (b.subjectTokenSet.has(tok)) return true;
  }
  return false;
}

export function scanRuleConflicts(
  documents: Array<{ file: string; content: string }>,
  options: ScanOptions = {},
): RuleConflict[] {
  const threshold = options.similarityThreshold ?? 0.45;
  const groups = new Map<
    number,
    { positive: IndexedDirective[]; negative: IndexedDirective[] }
  >();
  let nextOrder = 0;

  for (const doc of documents) {
    const directives = extractIndexedDirectives(doc.file, doc.content, nextOrder);
    nextOrder += directives.length;
    for (const d of directives) {
      let bucket = groups.get(d.groupIndex);
      if (!bucket) {
        bucket = { positive: [], negative: [] };
        groups.set(d.groupIndex, bucket);
      }
      if (d.polarity === "positive") {
        bucket.positive.push(d);
      } else {
        bucket.negative.push(d);
      }
    }
  }

  const matchedPairs: Array<{
    a: IndexedDirective;
    b: IndexedDirective;
    similarity: number;
  }> = [];

  for (const { positive, negative } of groups.values()) {
    if (positive.length === 0 || negative.length === 0) continue;

    for (const pos of positive) {
      for (const neg of negative) {
        const similarity = jaccardSimilaritySets(pos.subjectTokenSet, neg.subjectTokenSet);
        // Concept matches use their own 0.3 floor and do NOT depend on
        // whether the caller passed similarityThreshold explicitly: the same
        // threshold value must behave the same passed or not. (Previously the
        // gate `similarityThreshold === undefined` silently disabled concept
        // matching for any explicit threshold, so an MCP caller passing 0.45
        // lost paraphrase pairs that the default path found.)
        const conceptMatch =
          similarity >= 0.3 && sharesConceptTokenIndexed(pos, neg);

        if (similarity < threshold && !conceptMatch) continue;

        const [a, b] = pos.order < neg.order ? [pos, neg] : [neg, pos];
        matchedPairs.push({ a, b, similarity });
      }
    }
  }

  // Restore original nested-loop discovery order so conflict IDs and
  // equal-similarity tie-breaking remain identical.
  matchedPairs.sort((x, y) =>
    x.a.order !== y.a.order ? x.a.order - y.a.order : x.b.order - y.b.order,
  );

  const conflicts: RuleConflict[] = matchedPairs.map(({ a, b, similarity }, idx) => ({
    id: `conflict-${idx + 1}`,
    severity: similarity >= 0.7 ? "high" : "medium",
    similarity: Number(similarity.toFixed(3)),
    opposingPair: [a.keyword, b.keyword],
    ruleA: { file: a.file, line: a.line, text: a.text, keyword: a.keyword },
    ruleB: { file: b.file, line: b.line, text: b.text, keyword: b.keyword },
    recommendation: buildRecommendation(a.file, b.file, options.fileMtimes),
  }));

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
