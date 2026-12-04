// src/linter/conflict-scanner.ts
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export interface DirectiveEntry {
  file: string;
  line: number;
  text: string;
  polarity: "positive" | "negative";
  keyword: string;
  subjectTokens: string[];
}

export interface RuleConflict {
  id: string;
  severity: "high" | "medium";
  similarity: number;
  opposingPair: [string, string];
  ruleA: { file: string; line: number; text: string; keyword: string };
  ruleB: { file: string; line: number; text: string; keyword: string };
}

export interface ScanOptions {
  similarityThreshold?: number;
  files?: string[];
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
];

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of",
  "with", "by", "from", "is", "are", "be", "should", "shall", "will", "can",
  "do", "not", "don't", "it", "this", "that", "all", "any", "every", "when",
  "if", "then", "than", "as", "into", "onto", "your", "our", "their",
]);

const ALL_POLARITY_WORDS = new Set(
  OPPOSING_PAIRS.flatMap(([pos, neg]) => [...pos, ...neg]).flatMap((phrase) =>
    phrase.split(/\s+/),
  ),
);

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~#>\[\]()]/g, " ")
    .replace(/[^a-z0-9\s'-]/g, " ")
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
        !ALL_POLARITY_WORDS.has(tok),
    );
}

function matchPolarity(
  normalized: string,
): { polarity: "positive" | "negative"; keyword: string; groupIndex: number } | null {
  for (let i = 0; i < OPPOSING_PAIRS.length; i++) {
    const [positives, negatives] = OPPOSING_PAIRS[i];
    // Check negative phrases first so "must not" matches before "must"
    for (const neg of negatives) {
      const pattern = new RegExp(`\\b${neg.replace(/\s+/g, "\\s+")}\\b`);
      if (pattern.test(normalized)) {
        return { polarity: "negative", keyword: neg, groupIndex: i };
      }
    }
    for (const pos of positives) {
      const pattern = new RegExp(`\\b${pos.replace(/\s+/g, "\\s+")}\\b`);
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
    if (subjectTokens.length < 2) continue;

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
      if (similarity < threshold) continue;

      conflicts.push({
        id: `conflict-${conflicts.length + 1}`,
        severity: similarity >= 0.7 ? "high" : "medium",
        similarity: Number(similarity.toFixed(3)),
        opposingPair: [a.keyword, b.keyword],
        ruleA: { file: a.file, line: a.line, text: a.text, keyword: a.keyword },
        ruleB: { file: b.file, line: b.line, text: b.text, keyword: b.keyword },
      });
    }
  }

  return conflicts.sort((x, y) => y.similarity - x.similarity);
}

export function scanWorkspaceConflicts(
  workspaceDir: string = process.cwd(),
  options: ScanOptions = {},
): RuleConflict[] {
  const targetFiles =
    options.files && options.files.length > 0
      ? options.files
      : readdirSync(workspaceDir)
          .filter((name) => name.endsWith(".md"))
          .sort();

  const documents: Array<{ file: string; content: string }> = [];
  for (const relPath of targetFiles) {
    const fullPath = path.resolve(workspaceDir, relPath);
    if (!existsSync(fullPath)) continue;
    documents.push({
      file: relPath,
      content: readFileSync(fullPath, "utf8"),
    });
  }

  return scanRuleConflicts(documents, options);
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
  }
  return lines.join("\n");
}
