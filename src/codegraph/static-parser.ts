import { constants } from "node:fs";
import { lstat, readdir, realpath, open } from "node:fs/promises";
import path from "node:path";
import { isSecretFile, assertNotSecret } from "../security/secretBlocker.js";
import { SecurityError } from "../security/errors.js";
import type { GraphEdge, GraphNode } from "./types.js";

const MAX_FILES = 10_000;
const MAX_FILE_BYTES = 512 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const MAX_ENTRIES = 50_000;
const IGNORED_DIRS = new Set(["node_modules", ".git", "dist", ".megaman", "coverage"]);
const SENSITIVE_FILES = new Set(["SOUL.local.json"]);
const SOURCE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", ".cts", ".cjs"];

export interface ParsedGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  fileCount: number;
}

interface SourceFile {
  relativePath: string;
  absolutePath: string;
  content: string;
}

function isSourceFile(name: string): boolean {
  return SOURCE_EXTENSIONS.includes(path.extname(name).toLowerCase());
}

function isIgnoredSegment(segment: string): boolean {
  return IGNORED_DIRS.has(segment.toLowerCase()) || SENSITIVE_FILES.has(segment) || segment.toLowerCase() === "soul.local.json";
}

function assertRelativePath(relativePath: string): void {
  const normalized = relativePath.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || normalized.split("/").some((part) => part === ".." || isIgnoredSegment(part))) {
    throw new SecurityError("E_PATH_FORBIDDEN", "Code graph path is not allowed");
  }
  assertNotSecret(path.basename(normalized));
}

async function collectSourceFiles(rootDir: string): Promise<SourceFile[]> {
  const root = await realpath(rootDir);
  let totalBytes = 0;
  let entriesSeen = 0;
  const files: SourceFile[] = [];

  async function walk(currentDir: string): Promise<void> {
    const entries = await readdir(currentDir, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (++entriesSeen > MAX_ENTRIES) throw new SecurityError("E_RESOURCE_LIMIT", "Too many workspace entries");
      if (isIgnoredSegment(entry.name) || isSecretFile(entry.name) || /credentials|\.bak$|\.secret$/i.test(entry.name)) continue;
      const absolutePath = path.join(currentDir, entry.name);
      const relativePath = path.relative(root, absolutePath);
      assertRelativePath(relativePath);
      // Directory entries only decide which operation to attempt. They are not
      // a pre-open authorization check for a source file.
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (await realpath(absolutePath) !== absolutePath) continue;
        await walk(absolutePath);
        continue;
      }
      if (!entry.isFile() || !isSourceFile(entry.name)) continue;
      if (files.length >= MAX_FILES) {
        throw new SecurityError("E_RESOURCE_LIMIT", "Code graph exceeds the file limit");
      }
      // POSIX: refuse a final-component symlink atomically and never wait on
      // a FIFO substituted for a file. Windows lacks these POSIX flags.
      const flags = constants.O_RDONLY | (process.platform === "win32" ? 0 : constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const handle = await open(absolutePath, flags);
      try {
        // Validate the opened object, then cross-check its current pathname.
        // No source bytes are read until these checks have succeeded.
        const opened = await handle.stat({ bigint: true });
        if (!opened.isFile() || opened.nlink !== 1n || opened.ino === 0n) {
          throw new SecurityError("E_PATH_FORBIDDEN", "Source is not a regular unlinked file");
        }
        const named = await lstat(absolutePath, { bigint: true });
        if (!named.isFile() || named.isSymbolicLink() || named.nlink !== 1n ||
            named.dev !== opened.dev || named.ino !== opened.ino ||
            await realpath(absolutePath) !== absolutePath) {
          throw new SecurityError("E_PATH_FORBIDDEN", "Source changed during scan");
        }
        if (opened.size > BigInt(MAX_FILE_BYTES)) {
          throw new SecurityError("E_RESOURCE_LIMIT", "Code graph source file exceeds the size limit");
        }
        const bytes = Buffer.alloc(MAX_FILE_BYTES + 1);
        let size = 0;
        while (size < bytes.length) {
          const {bytesRead} = await handle.read(bytes, size, bytes.length - size, null);
          if (!bytesRead) break;
          size += bytesRead;
        }
        totalBytes += size;
        if (size > MAX_FILE_BYTES || totalBytes > MAX_TOTAL_BYTES) throw new SecurityError("E_RESOURCE_LIMIT", "Source scan exceeds byte budget");
        files.push({ relativePath: relativePath.replace(/\\/g, "/"), absolutePath, content: bytes.subarray(0, size).toString("utf8") });
      } finally { await handle.close(); }
    }
  }

  await walk(root);
  return files;
}

function moduleId(relativePath: string): string {
  return `module:${relativePath}`;
}

function symbolId(relativePath: string, name: string): string {
  return `symbol:${relativePath}#${name}`;
}

type Token = { value: string; kind: "word" | "string" | "punct" };
// A deliberately conservative scanner, not a full JS/TS AST parser.
// Skip template interpolation/JSX-like ambiguous constructs rather than invent edges.
// Only a complete single-line regex used as a call argument is recognized.
// Keep its contents opaque; leave ambiguous slash syntax on the old path.
function regexArgumentEnd(content: string, start: number): number | undefined {
  let inClass = false;
  for (let i = start + 1; i < content.length; i++) {
    const ch = content[i];
    if (/[\r\n\u2028\u2029]/.test(ch)) return undefined;
    if (ch === "\\") {
      if (i + 1 >= content.length || /[\r\n\u2028\u2029]/.test(content[i+1])) return undefined;
      i++;
      continue;
    }
    if (ch === "[") {
      if (inClass) return undefined; // nested character classes are out of scope
      inClass = true;
    } else if (ch === "]" && inClass) {
      inClass = false;
    } else if (ch === "/" && !inClass) {
      let end = i + 1;
      const flags = new Set<string>();
      while (end < content.length && /[A-Za-z]/.test(content[end])) {
        const flag = content[end++];
        if (!"dgimsuy".includes(flag) || flags.has(flag)) return undefined;
        flags.add(flag);
      }
      let after = end;
      while (content[after] === " " || content[after] === "\t") after++;
      return content[after] === "," || content[after] === ")" ? end : undefined;
    }
  }
  return undefined;
}

function tokens(content: string, jsxPrefix = false): Token[] {
  const result: Token[] = [];
  let i = 0;
  while (i < content.length) {
    const c = content[i], n = content[i+1];
    if (/\s/.test(c)) { i++; continue; }
    if (jsxPrefix && c === "<") return result;
    if (c === "/" && n === "/") { while (i < content.length && content[i] !== "\n") i++; continue; }
    if (c === "/" && n === "*") {
      const end = content.indexOf("*/", i+2);
      if (end < 0) return jsxPrefix ? result : [];
      i = end+2; continue;
    }
    if (c === "'" || c === '"' || c === "`") {
      let value = "", escaped = false, closed = false;
      i++;
      while (i < content.length) {
        const ch = content[i++];
        if (ch === c) { closed = true; break; }
        if (ch === "\\") { escaped = true; i++; continue; }
        if (c === "`" && ch === "$" && content[i] === "{") return result; // no nested template grammar in MVP
        value += ch;
      }
      if (!closed) return jsxPrefix ? result : [];
      result.push({kind: c === "`" || escaped ? "punct" : "string", value: c === "`" || escaped ? "<literal>" : value});
      continue;
    }
    if (c === "/") {
      const previous = result[result.length - 1];
      if (!jsxPrefix && previous?.kind === "punct" && ["(", ","].includes(previous.value)) {
        const end = regexArgumentEnd(content, i);
        if (end !== undefined) {
          result.push({kind:"punct",value:"<literal>"});
          i = end;
          continue;
        }
      }
      // Ambiguous division/regexp: skip the rest of the line, never interpret regexp text.
      while (i < content.length && content[i] !== "\n") i++;
      result.push({kind:"punct",value:";"}); continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      const start=i++;
      while (i<content.length && /[A-Za-z0-9_$]/.test(content[i])) i++;
      result.push({kind:"word",value:content.slice(start,i)}); continue;
    }
    result.push({kind:"punct",value:c}); i++;
  }
  return result;
}
function analyze(content: string) {
  const names = new Set<string>(), specs = new Set<string>();
  const ts = tokens(content);
  const word = (i: number, v: string) => ts[i]?.kind === "word" && ts[i].value === v;
  const punct = (i: number, v: string) => ts[i]?.kind === "punct" && ts[i].value === v;
  let nesting = 0;
  for (let i=0; i<ts.length; i++) {
    const t=ts[i];
    if (t.kind === "punct") {
      if (["{","(","["].includes(t.value)) nesting++;
      if (["}",")","]"].includes(t.value)) nesting=Math.max(0,nesting-1);
    }
    if (nesting !== 0 || !(word(i,"import") || word(i,"export"))) continue;
    if (punct(i-1,".")) continue;
    const exp=word(i,"export");
    if (exp) {
      const pos=word(i+1,"async") ? i+2 : i+1;
      if (ts[pos]?.kind === "word" && ["const","let","var","function","class","interface","type","enum"].includes(ts[pos].value) && ts[pos+1]?.kind === "word") names.add(ts[pos+1].value);
      const typeOffset = word(i+1,"type") && (punct(i+2,"{") || punct(i+2,"*")) ? 1 : 0;
      if (punct(i+1+typeOffset,"{")) {
        let k=i+2+typeOffset;
        while(k<ts.length && !punct(k,"}")) {
          if (ts[k]?.kind === "word" && (k===i+2+typeOffset || punct(k-1,","))) {
            // An inline TypeScript type modifier is contextual. Only consume it
            // for a complete specifier; `type` and `type as Alias` are names.
            const delimiter = (n: number) => punct(n, ",") || punct(n, "}");
            const inlineType = typeOffset === 0 && word(k, "type") && ts[k+1]?.kind === "word" &&
              (delimiter(k+2) || (word(k+2, "as") && ts[k+3]?.kind === "word" && delimiter(k+4)));
            const pos = inlineType ? k+1 : k;
            const named=word(pos+1,"as") && ts[pos+2]?.kind === "word" ? ts[pos+2].value : ts[pos].value;
            names.add(named);
          }
          k++;
        }
      }
      if (!punct(i+1+typeOffset,"{") && !punct(i+1+typeOffset,"*")) continue;
    } else if (punct(i+1,"(") || punct(i+1,".")) continue;
    if (!exp && ts[i+1]?.kind === "string") {
      if (ts[i+1].value.startsWith(".")) specs.add(ts[i+1].value);
      continue;
    }
    for(let k=i+1;k<ts.length && k<i+512;k++) {
      if (punct(k,";") || word(k,"import") || word(k,"export") || punct(k,"=")) break;
      if (word(k,"from") && ts[k+1]?.kind === "string") {
        if(ts[k+1].value.startsWith(".")) specs.add(ts[k+1].value);
        break;
      }
    }
  }
  return {names:[...names].sort(), specs:[...specs].sort()};
}

// JSX/TSX is deliberately limited to complete, semicolon-terminated static
// imports and re-exports in the declaration prefix. Stop at an angle bracket outside strings
// and comments, and at the first unsupported statement; never interpret JSX
// text or guess aliases. A partial token cannot complete a declaration.
function leadingJsxModuleSpecs(content: string): string[] {
  const ts = tokens(content, true);
  const specs = new Set<string>();
  const word = (i: number, value: string) => ts[i]?.kind === "word" && ts[i].value === value;
  const punct = (i: number, value: string) => ts[i]?.kind === "punct" && ts[i].value === value;
  const identifier = (i: number) => ts[i]?.kind === "word";
  const namedEnd = (start: number): number | null => {
    let j = start + 1;
    while (!punct(j, "}")) {
      if (!identifier(j)) return null;
      if (word(j, "type") && identifier(j + 1) && !word(j + 1, "as")) j++;
      j++;
      if (word(j, "as") && identifier(j + 1)) j += 2;
      if (!punct(j, ",")) break;
      j++;
    }
    return punct(j, "}") ? j + 1 : null;
  };
  let i = 0;
  // An optional directive prologue can precede the declaration block.
  while (ts[i]?.kind === "string" && punct(i + 1, ";")) i += 2;
  while (word(i, "import") || word(i, "export")) {
    let j = i + 1;
    if (word(i, "export")) {
      if (word(j, "type") && (punct(j + 1, "{") || punct(j + 1, "*"))) j++;
      if (punct(j, "*")) {
        j++;
        if (word(j, "as") && identifier(j + 1)) j += 2;
      } else if (punct(j, "{")) {
        const end = namedEnd(j);
        if (end === null) break;
        j = end;
      } else break;
      // Local exports and declarations are not part of the supported prefix.
      if (!word(j, "from")) break;
      j++;
    } else if (ts[j]?.kind !== "string") {
      if (word(j, "type") && !word(j + 1, "from")) j++;
      let needsBinding = true;
      if (identifier(j)) {
        j++;
        needsBinding = punct(j, ",");
        if (needsBinding) j++;
      }
      if (needsBinding) {
        if (punct(j, "*") && word(j + 1, "as") && identifier(j + 2)) {
          j += 3;
        } else if (punct(j, "{")) {
          const end = namedEnd(j);
          if (end === null) break;
          j = end;
        } else break;
      }
      if (!word(j, "from")) break;
      j++;
    }
    if (ts[j]?.kind !== "string" || !punct(j + 1, ";")) break;
    if (ts[j].value.startsWith(".")) specs.add(ts[j].value);
    i = j + 2;
  }
  return [...specs].sort();
}

function resolveRelativeImport(sourcePath: string, specifier: string, known: Set<string>): string | null {
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(sourcePath), specifier));
  if (base === ".." || base.startsWith("../") || path.posix.isAbsolute(base)) return null;
  if (known.has(base)) return base;
  const runtimeExtension = path.posix.extname(base).toLowerCase();
  const counterparts: Record<string, string[]> = {".js":[".ts",".tsx"], ".jsx":[".tsx"], ".mjs":[".mts"], ".cjs":[".cts"]};
  let candidates: string[];
  if (runtimeExtension) {
    const sourceBase = base.slice(0, -runtimeExtension.length);
    candidates = (counterparts[runtimeExtension] ?? []).map(ext => sourceBase + ext);
  } else {
    candidates = [...SOURCE_EXTENSIONS.map(ext => base + ext), ...SOURCE_EXTENSIONS.map(ext => base + "/index" + ext)];
  }
  const matches = candidates.filter(candidate => known.has(candidate));
  return matches.length === 1 ? matches[0] : null;
}

export async function parseStaticGraph(rootDir: string): Promise<ParsedGraph> {
  const files = await collectSourceFiles(rootDir);
  const known = new Set(files.map((file) => file.relativePath));
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  for (const file of files) {
    const module = moduleId(file.relativePath);
    nodes.push({ nodeId: module, kind: "module", name: file.relativePath, filePath: file.relativePath, moduleId: module });
    const {names, specs} = /\.[jt]sx$/i.test(file.relativePath) ? {names: [], specs: leadingJsxModuleSpecs(file.content)} : analyze(file.content);
    for (const name of names) {
      nodes.push({ nodeId: symbolId(file.relativePath, name), kind: "symbol", name, filePath: file.relativePath, moduleId: module });
    }
    for (const specifier of specs) {
      const target = resolveRelativeImport(file.relativePath, specifier, known);
      if (target) edges.push({ fromNodeId: module, toNodeId: moduleId(target), kind: "imports" });
    }
  }

  const uniqueEdges = new Map(edges.map((edge) => [`${edge.fromNodeId}\0${edge.toNodeId}\0${edge.kind}`, edge]));
  if (nodes.length > 100_000 || uniqueEdges.size > 100_000) throw new SecurityError("E_RESOURCE_LIMIT", "Graph exceeds node/edge limits");
  return { nodes, edges: [...uniqueEdges.values()].sort((a, b) => a.fromNodeId.localeCompare(b.fromNodeId) || a.toNodeId.localeCompare(b.toNodeId)), fileCount: files.length };
}

export const CODEGRAPH_LIMITS = Object.freeze({ MAX_FILES, MAX_FILE_BYTES });
