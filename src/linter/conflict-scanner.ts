// src/linter/conflict-scanner.ts
import { closeSync, constants, fstatSync, openSync, opendirSync, readSync } from "node:fs";
import path from "node:path";
import { ALL_ADAPTERS } from "../sync/adapters/index.js";
import { findClaudeRegion } from "../sync/adapters/claude.js";
import { computeSha256, normalizeLineEndings } from "../sync/hash.js";
import type { RuleAdapter } from "../sync/types.js";
import { SecurityError } from "../security/errors.js";
import { assertSafeWorkspacePath } from "../security/pathValidator.js";
import { isSecretFile } from "../security/secretBlocker.js";

export const CONFLICT_SCAN_LIMITS = Object.freeze({
  maxFileBytes: 1024 * 1024,
  maxTotalBytes: 20 * 1024 * 1024,
  maxFiles: 10_000,
  maxEntries: 50_000,
  maxDepth: 64,
  maxDirectives: 5_000,
  maxDirectiveChars: 4_096,
  maxPairs: 250_000,
  maxMatches: 10_000,
});
const limitError = () => new SecurityError("E_RESOURCE_LIMIT", "Rule conflict scan exceeds resource budget");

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
    if (rawLine.length > CONFLICT_SCAN_LIMITS.maxDirectiveChars) throw limitError();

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

// Recognize only explicit simple English rules about the same generated artifact.
// Compound or ambiguous wording keeps its original conflict diagnostic.
function isComplementaryGeneratedUse(pos: IndexedDirective, neg: IndexedDirective): boolean {
  if (pos.groupIndex > 1 || neg.groupIndex > 1) return false;
  const usage = /^(?:[-*]\s+)?(?:\*\*[a-z0-9-]+:\*\*\s+)?(?:always|must) use generated ([a-z0-9]+(?:[ -][a-z0-9]+)*?)(?: from `?@?[a-z0-9][a-z0-9/_@.-]*`?)?\.?$/i.exec(pos.text);
  const direct = /^(?:[-*]\s+)?(?:never|must not) hand-edit generated ([a-z0-9]+(?:[ -][a-z0-9]+)*)\.?$/i.exec(neg.text);
  const table = /^\|\s*generated [a-z0-9 -]+\s*\|\s*`?[a-z0-9][a-z0-9/_.-]*`?\s*\|\s*generated ([a-z0-9]+(?:[ -][a-z0-9]+)*);\s*(?:never|must not) hand-edit\s*\|$/i.exec(neg.text);
  const artifact = usage?.[1]?.toLowerCase();
  const other = (direct ?? table)?.[1]?.toLowerCase();
  if (!artifact || artifact !== other) return false;
  // Do not infer equivalence when the subject itself contains qualifying
  // language or another directive.
  return !/\b(?:and|or|but|then|while|by|after|before|except|unless|if|must|always|never|edit|editing|hand-edit|modify|modifying|change|changing|overwrite|write|update|updating|use|using)\b/.test(artifact);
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

  if (documents.length > CONFLICT_SCAN_LIMITS.maxFiles) throw limitError();
  let totalBytes = 0;
  for (const doc of documents) {
    const bytes = Buffer.byteLength(doc.content, "utf8");
    totalBytes += bytes;
    if (bytes > CONFLICT_SCAN_LIMITS.maxFileBytes || totalBytes > CONFLICT_SCAN_LIMITS.maxTotalBytes) throw limitError();
    const directives = extractIndexedDirectives(doc.file, doc.content, nextOrder);
    nextOrder += directives.length;
    if (nextOrder > CONFLICT_SCAN_LIMITS.maxDirectives) throw limitError();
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

  let pairBudget = 0;
  for (const { positive, negative } of groups.values()) {
    pairBudget += positive.length * negative.length;
    if (pairBudget > CONFLICT_SCAN_LIMITS.maxPairs) throw limitError();
  }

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
        if (isComplementaryGeneratedUse(pos, neg)) continue;

        const [a, b] = pos.order < neg.order ? [pos, neg] : [neg, pos];
        if (matchedPairs.length >= CONFLICT_SCAN_LIMITS.maxMatches) throw limitError();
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

const ADAPTER_BY_PATH = new Map<string, RuleAdapter>(
  ALL_ADAPTERS.map((adapter) => [adapter.relativePath, adapter]),
);

// The obsolete local Markdown format is private and never a rule source.
function isLegacyLocalSoulNote(relPath: string): boolean {
  return path.posix.basename(relPath.split(path.sep).join("/")).toLowerCase() === "soul.local.md";
}

function isRuleFile(relPosixPath: string): boolean {
  if (isLegacyLocalSoulNote(relPosixPath)) return false;
  if (ADAPTER_BY_PATH.has(relPosixPath)) return true;
  const base = path.posix.basename(relPosixPath);
  if (relPosixPath.endsWith(".md") || relPosixPath.endsWith(".mdc")) return true;
  if (base === ".cursorrules") return true;
  if (relPosixPath.startsWith(".cursor/rules/")) return true;
  return false;
}

function matchesCanonicalRender(
  adapter: RuleAdapter,
  candidate: string,
  canonicalContent: string,
  canonicalHash: string,
): boolean {
  const normalized = normalizeLineEndings(candidate);
  return (
    candidate === adapter.render(canonicalContent, canonicalHash) ||
    normalized === adapter.render(canonicalContent, canonicalHash) ||
    normalized === adapter.render(normalizeLineEndings(canonicalContent).trimEnd(), canonicalHash)
  );
}

// Strip only verified adapter renders that match the workspace's BOOT.md so
// handwritten or ambiguous adapter content remains visible with original line numbers.
function stripVerifiedAdapterContent(
  relPosixPath: string,
  content: string,
  canonicalContent: string,
  canonicalHash: string,
): string | null {
  const adapter = ADAPTER_BY_PATH.get(relPosixPath);
  if (!adapter) return content;

  if (adapter.id === "claude") {
    const region = findClaudeRegion(content);
    if (region.kind !== "managed") return content;
    const managed = content.slice(region.start, region.end);
    if (!matchesCanonicalRender(adapter, managed, canonicalContent, canonicalHash)) {
      return content;
    }
    const blankLines = "\n".repeat((managed.match(/\n/g) ?? []).length);
    return content.slice(0, region.start) + blankLines + content.slice(region.end);
  }

  return matchesCanonicalRender(adapter, content, canonicalContent, canonicalHash) ? null : content;
}

function collectRuleFiles(workspaceDir: string): string[] {
  const results: string[] = [];
  let count = 0;
  function walk(dir: string, depth: number): void {
    if (depth > CONFLICT_SCAN_LIMITS.maxDepth) throw limitError();
    const handle = opendirSync(dir);
    try {
      for (let entry = handle.readSync(); entry; entry = handle.readSync()) {
        if (++count > CONFLICT_SCAN_LIMITS.maxEntries) throw limitError();
        if (isSecretFile(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory() && !IGNORED_DIRS.has(entry.name)) walk(full, depth + 1);
        else if (entry.isFile()) {
          const rel = path.relative(workspaceDir, full).split(path.sep).join("/");
          if (isRuleFile(rel)) {
            if (results.length >= CONFLICT_SCAN_LIMITS.maxFiles) throw limitError();
            results.push(rel);
          }
        }
      }
    } finally { handle.closeSync(); }
  }
  walk(workspaceDir, 0);
  return results.sort();
}

function readRuleFile(workspaceDir: string, relativePath: string, remaining: number): { content: string; mtime: number } | null {
  if (isLegacyLocalSoulNote(relativePath)) return null;
  const checked = assertSafeWorkspacePath(workspaceDir, relativePath);
  if (!checked.exists || path.relative(checked.canonicalRoot, checked.resolvedPath).split(path.sep).some(isSecretFile)) return null;
  const fd = openSync(checked.resolvedPath, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new SecurityError("E_PATH_FORBIDDEN", "Expected regular rule file");
    const max = Math.min(remaining, CONFLICT_SCAN_LIMITS.maxFileBytes);
    if (stat.size > max) throw limitError();
    const buffer = Buffer.allocUnsafe(stat.size + 1);
    let n = 0;
    while (n < buffer.length) {
      const bytes = readSync(fd, buffer, n, buffer.length - n, null);
      if (!bytes) break;
      n += bytes;
    }
    if (n > stat.size) throw limitError();
    const content = buffer.subarray(0, n).toString("utf8");
    if (Buffer.byteLength(content, "utf8") > max) throw limitError();
    return { content, mtime: stat.mtimeMs };
  } finally { closeSync(fd); }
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

  if (targetFiles.length > CONFLICT_SCAN_LIMITS.maxFiles) throw limitError();
  let totalBytes = 0;
  for (const relPath of targetFiles) {
    const data = readRuleFile(workspaceDir, relPath, CONFLICT_SCAN_LIMITS.maxTotalBytes - totalBytes);
    if (!data) continue;
    totalBytes += Buffer.byteLength(data.content, "utf8");
    documents.push({ file: relPath, content: data.content });
    if (fileMtimes[relPath] === undefined) fileMtimes[relPath] = data.mtime;
  }

  const bootDoc = documents.find((doc) => doc.file.split(path.sep).join("/") === "BOOT.md");
  if (!bootDoc) {
    return scanRuleConflicts(documents, { ...options, fileMtimes });
  }

  const canonicalContent = bootDoc.content;
  const canonicalHash = computeSha256(canonicalContent);
  const filteredDocuments: Array<{ file: string; content: string }> = [];
  for (const doc of documents) {
    const relPosix = doc.file.split(path.sep).join("/");
    const stripped = stripVerifiedAdapterContent(relPosix, doc.content, canonicalContent, canonicalHash);
    if (stripped !== null) {
      filteredDocuments.push({ file: doc.file, content: stripped });
    }
  }

  return scanRuleConflicts(filteredDocuments, { ...options, fileMtimes });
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
