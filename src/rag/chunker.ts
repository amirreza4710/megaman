import { createHash } from "node:crypto";
import type { ParsedNote } from "./markdown-parser.js";

export interface ChunkConfig {
  maxTokens: number;
  minTokens: number;
  overlapTokens: number;
}

export interface StructuredChunk {
  chunkId: string;
  filePath: string;
  noteId: string;
  type: string;
  priority: string;
  status: string;
  tags: string[];
  headingPath: string;
  content: string;
  embeddingText: string;
  tokenCount: number;
  links: string[];
}

export const DEFAULT_CHUNK_CONFIG: ChunkConfig = {
  maxTokens: 320,
  minTokens: 45,
  overlapTokens: 48,
};

/** Fast multilingual token estimator accounting for Persian/Arabic (~2.5 chars/token) & English (~4 chars/token). */
export function estimateMultilingualTokens(text: string): number {
  if (!text) return 0;
  const persianArabic = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const other = text.length - persianArabic;
  return Math.ceil(persianArabic / 2.2 + other / 3.8);
}

function makeChunkId(filePath: string, headingPath: string, index: number): string {
  return createHash("sha256")
    .update(`${filePath}::${headingPath}::${index}`)
    .digest("hex")
    .slice(0, 24);
}

/** Split markdown into atomic blocks (fenced code blocks & tables are never split). */
function splitAtomicBlocks(text: string): string[] {
  const lines = text.split(/\r?\n/);
  const blocks: string[] = [];
  let buf: string[] = [];
  let inFence = false;
  let inTable = false;

  const flush = () => {
    const joined = buf.join("\n").trim();
    if (joined) blocks.push(joined);
    buf = [];
  };

  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      if (!inFence) {
        flush();
        inFence = true;
        buf.push(line);
      } else {
        buf.push(line);
        inFence = false;
        flush();
      }
      continue;
    }
    if (inFence) {
      buf.push(line);
      continue;
    }
    const isTableLine = /^\s*\|.*\|\s*$/.test(line);
    if (isTableLine) {
      if (!inTable) {
        flush();
        inTable = true;
      }
      buf.push(line);
      continue;
    }
    if (inTable) {
      inTable = false;
      flush();
    }
    if (line.trim() === "") {
      flush();
    } else {
      buf.push(line);
    }
  }
  flush();
  return blocks;
}

export function chunkParsedNote(note: ParsedNote, cfg: ChunkConfig = DEFAULT_CHUNK_CONFIG): StructuredChunk[] {
  const lines = note.body.split(/\r?\n/);
  const sections: { headingPath: string; content: string }[] = [];
  const stack: { level: number; title: string }[] = [];
  let currentLines: string[] = [];
  let inFence = false;

  const pushSection = () => {
    const text = currentLines.join("\n").trim();
    if (text) {
      const headingPath = stack.map((s) => s.title).join(" > ") || note.frontmatter.title;
      sections.push({ headingPath, content: text });
    }
    currentLines = [];
  };

  for (const line of lines) {
    if (/^```/.test(line.trim())) inFence = !inFence;
    const hm = !inFence ? line.match(/^(#{1,3})\s+(.+)$/) : null;
    if (hm) {
      pushSection();
      const level = hm[1].length;
      const title = hm[2].trim();
      while (stack.length > 0 && stack[stack.length - 1].level >= level) stack.pop();
      stack.push({ level, title });
    } else {
      currentLines.push(line);
    }
  }
  pushSection();

  // Merge tiny sections (< minTokens) with previous section
  const merged: { headingPath: string; content: string }[] = [];
  for (const sec of sections) {
    if (merged.length > 0 && estimateMultilingualTokens(sec.content) < cfg.minTokens) {
      merged[merged.length - 1].content += `\n\n${sec.content}`;
    } else {
      merged.push({ ...sec });
    }
  }

  const chunks: StructuredChunk[] = [];
  for (const sec of merged) {
    const blocks = splitAtomicBlocks(sec.content);
    let acc: string[] = [];
    let accTokens = 0;
    let idx = 0;

    const emit = (bodyText: string) => {
      const breadcrumb = `passage: [${note.frontmatter.type} | ${note.frontmatter.priority}] ${note.frontmatter.id} > ${sec.headingPath}`;
      const chunkLinks = Array.from(bodyText.matchAll(/\[\[([^\]|#]+)/g)).map((m) => m[1].trim());
      chunks.push({
        chunkId: makeChunkId(note.filePath, sec.headingPath, idx++),
        filePath: note.filePath,
        noteId: note.frontmatter.id,
        type: note.frontmatter.type,
        priority: note.frontmatter.priority,
        status: note.frontmatter.status,
        tags: note.frontmatter.tags,
        headingPath: sec.headingPath,
        content: bodyText,
        embeddingText: `${breadcrumb}\n${bodyText}`,
        tokenCount: estimateMultilingualTokens(bodyText),
        links: chunkLinks,
      });
    };

    for (const blk of blocks) {
      const bt = estimateMultilingualTokens(blk);
      if (accTokens > 0 && accTokens + bt > cfg.maxTokens) {
        emit(acc.join("\n\n"));
        const overlapText = acc[acc.length - 1];
        if (estimateMultilingualTokens(overlapText) <= cfg.overlapTokens) {
          acc = [overlapText, blk];
          accTokens = estimateMultilingualTokens(overlapText) + bt;
        } else {
          acc = [blk];
          accTokens = bt;
        }
      } else {
        acc.push(blk);
        accTokens += bt;
      }
    }
    if (acc.length > 0) emit(acc.join("\n\n"));
  }

  return chunks;
}

// Backward-compatible exports for vectorStore.ts
export function hashContent(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export function extractWikilinks(text: string): string[] {
  return Array.from(text.matchAll(/\[\[([^\]|#]+)/g)).map((m) => m[1].trim());
}

export function extractTags(text: string): string[] {
  return Array.from(text.matchAll(/(?:^|\s)#([a-zA-Z0-9_-]+)/g)).map((m) => m[1]);
}

export function chunkMarkdown(filePath: string, content: string): Array<{ id: string; filePath: string; heading: string; content: string; wikilinks: string[]; tags: string[]; startLine: number; endLine: number }> {
  // Keep physical offsets even for whitespace-only sections that are not emitted.
  // Preserve the legacy heading boundaries, except inside ordinary fenced code.
  // Keep offsets in the original string, including its original line endings.
  const sections: string[] = [];
  let sectionOffset = 0;
  let fence: { marker: string; length: number } | undefined;
  for (const boundary of content.matchAll(/(?=^#{1,3}\s+)|^ {0,3}(`{3,}|~{3,})([^\r\n\u2028\u2029]*)/gm)) {
    const run = boundary[1];
    if (run) {
      const rest = boundary[2];
      if (fence) {
        if (run[0] === fence.marker && run.length >= fence.length && /^[ \t]*$/.test(rest)) {
          fence = undefined;
        }
      } else if (run[0] !== "`" || !rest.includes("`")) {
        fence = { marker: run[0], length: run.length };
      }
    } else if (!fence && boundary.index > sectionOffset) {
      sections.push(content.slice(sectionOffset, boundary.index));
      sectionOffset = boundary.index;
    }
  }
  sections.push(content.slice(sectionOffset));
  const lineBreaks = (text: string): number => (text.match(/\r\n|\n|\r/g) ?? []).length;
  let nextLine = 1;
  let idx = 0;
  const chunks = [];
  for (const sec of sections) {
    const sectionStart = nextLine;
    nextLine += lineBreaks(sec);
    const trimmed = sec.trim();
    if (!trimmed) continue;
    const firstLine = sec.split(/\r?\n/)[0] ?? "";
    const heading = firstLine.replace(/^#{1,3}\s+/, "").trim() || filePath;
    const startLine = sectionStart + lineBreaks(sec.slice(0, sec.length - sec.trimStart().length));
    chunks.push({
      id: makeChunkId(filePath, heading, idx++),
      filePath,
      heading,
      content: trimmed,
      wikilinks: extractWikilinks(sec),
      tags: extractTags(sec),
      startLine,
      endLine: startLine + lineBreaks(trimmed),
    });
  }
  return chunks;
}
