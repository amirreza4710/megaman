import path from "node:path";

export type NoteType = "rule" | "module" | "decision" | "session" | "doc";
export type NotePriority = "critical" | "normal" | "low";
export type NoteStatus = "active" | "deprecated" | "draft";

export interface NoteFrontmatter {
  id: string;
  title: string;
  type: NoteType;
  priority: NotePriority;
  status: NoteStatus;
  tags: string[];
  applies_to: string[];
  updated: string;
}

export interface ExtractedLink {
  raw: string;
  target: string;
  heading?: string;
  alias?: string;
  kind: "wikilink" | "markdown";
}

export interface ParsedNote {
  filePath: string;
  frontmatter: NoteFrontmatter;
  body: string;
  links: ExtractedLink[];
}

function inferTypeFromPath(filePath: string): NoteType {
  const norm = filePath.replace(/\\/g, "/").toLowerCase();
  if (norm.includes("/rules/")) return "rule";
  if (norm.includes("/modules/")) return "module";
  if (norm.includes("/decisions/")) return "decision";
  if (norm.includes("/sessions/")) return "session";
  return "doc";
}

function parseArrayValue(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) {
    return trimmed ? [trimmed.replace(/^["']|["']$/g, "")] : [];
  }
  return trimmed
    .slice(1, -1)
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
}

export function parseMarkdownNote(filePath: string, content: string): ParsedNote {
  const slug = path.basename(filePath, path.extname(filePath));
  const defaults: NoteFrontmatter = {
    id: slug,
    title: slug,
    type: inferTypeFromPath(filePath),
    priority: "normal",
    status: "active",
    tags: [],
    applies_to: [],
    updated: "",
  };

  let body = content;
  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (fmMatch) {
    const yamlBlock = fmMatch[1];
    body = fmMatch[2];
    for (const line of yamlBlock.split(/\r?\n/)) {
      const kv = line.match(/^([a-zA-Z0-9_]+)\s*:\s*(.*)$/);
      if (!kv) continue;
      const [, key, valRaw] = kv;
      const val = valRaw.trim().replace(/^["']|["']$/g, "");
      if (key === "id" && val) defaults.id = val;
      else if (key === "title" && val) defaults.title = val;
      else if (key === "type" && (val === "rule" || val === "module" || val === "decision" || val === "session" || val === "doc")) {
        defaults.type = val;
      } else if (key === "priority" && (val === "critical" || val === "normal" || val === "low")) {
        defaults.priority = val;
      } else if (key === "status" && (val === "active" || val === "deprecated" || val === "draft")) {
        defaults.status = val;
      } else if (key === "tags") defaults.tags = parseArrayValue(valRaw);
      else if (key === "applies_to") defaults.applies_to = parseArrayValue(valRaw);
      else if (key === "updated") defaults.updated = val;
    }
  } else {
    const h1 = body.match(/^#\s+(.+)$/m);
    if (h1) defaults.title = h1[1].trim();
  }

  const links: ExtractedLink[] = [];
  const wikiRe = /\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g;
  for (const m of body.matchAll(wikiRe)) {
    links.push({
      raw: m[0],
      target: m[1].trim(),
      heading: m[2]?.trim(),
      alias: m[3]?.trim(),
      kind: "wikilink",
    });
  }

  const mdLinkRe = /(?<!!)\[([^\]]+)\]\(([^)]+\.md(?:#[^)]+)?)\)/g;
  for (const m of body.matchAll(mdLinkRe)) {
    const [targetFile, heading] = m[2].split("#");
    if (/^https?:\/\//i.test(targetFile)) continue;
    links.push({
      raw: m[0],
      target: path.basename(targetFile.trim(), ".md"),
      heading: heading?.trim(),
      alias: m[1].trim(),
      kind: "markdown",
    });
  }

  return { filePath, frontmatter: defaults, body, links };
}
