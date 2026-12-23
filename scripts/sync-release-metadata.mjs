#!/usr/bin/env node
/**
 * Single-Source-of-Truth Release Metadata Auto-Sync Engine
 * Reads package.json, mcp-manifest.json, and CHANGELOG.md, then deterministically
 * synchronizes version/tool metadata across manifests, SVG banners, security docs,
 * READMEs, docs/release-manifest.json, and docs/index.html.
 *
 * Usage:
 *   node scripts/sync-release-metadata.mjs          # sync all files
 *   node scripts/sync-release-metadata.mjs --check  # dry-run diff, exit 1 on drift
 */

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CHECK_MODE = process.argv.includes("--check");

const CLI_COMMANDS = ["index", "ui", "sync", "doctor", "lint", "handoff"];

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function writeOrCheck(relPath, nextContent, drifted) {
  const absPath = path.join(ROOT, relPath);
  let prevContent = "";
  try {
    prevContent = fs.readFileSync(absPath, "utf8");
  } catch (err) {
    if (err?.code !== "ENOENT") throw err;
  }
  if (prevContent.replace(/\r\n/g, "\n") !== nextContent.replace(/\r\n/g, "\n")) {
    drifted.push(relPath);
    if (!CHECK_MODE) {
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, nextContent, "utf8");
    }
  }
}

function parseChangelog(md) {
  const releases = [];
  const lines = md.split(/\r?\n/);
  let current = null;
  let currentCategory = null;

  for (const line of lines) {
    const releaseMatch = line.match(/^##\s+\[(\d+\.\d+\.\d+)\]\s*-\s*(\d{4}-\d{2}-\d{2})/);
    if (releaseMatch) {
      current = { version: releaseMatch[1], date: releaseMatch[2], sections: {} };
      releases.push(current);
      currentCategory = null;
      continue;
    }
    if (/^##\s+\[Unreleased\]/i.test(line)) {
      current = null;
      currentCategory = null;
      continue;
    }
    if (!current) continue;

    const catMatch = line.match(/^###\s+(Added|Changed|Fixed|Security)\b/i);
    if (catMatch) {
      currentCategory = catMatch[1].charAt(0).toUpperCase() + catMatch[1].slice(1).toLowerCase();
      if (!current.sections[currentCategory]) current.sections[currentCategory] = [];
      continue;
    }

    const bulletMatch = line.match(/^\s*-\s+(.+)$/);
    if (bulletMatch && currentCategory) {
      current.sections[currentCategory].push(bulletMatch[1].trim());
    }
  }
  return releases;
}

function syncJsonVersion(relPath, version, drifted, extraUpdater) {
  const raw = readText(relPath);
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const parsed = JSON.parse(raw);
  parsed.version = version;
  if (extraUpdater) extraUpdater(parsed);
  const formatted = JSON.stringify(parsed, null, 2) + eol;
  writeOrCheck(relPath, formatted, drifted);
  return parsed;
}

function main() {
  const pkg = JSON.parse(readText("package.json"));
  const version = pkg.version;
  const vTag = `v${version}`;
  const drifted = [];

  // 1. server.json & mcp-manifest.json
  syncJsonVersion("server.json", version, drifted, (obj) => {
    if (Array.isArray(obj.packages)) {
      for (const p of obj.packages) {
        if (p && typeof p === "object" && "version" in p) p.version = version;
      }
    }
  });
  const mcpManifest = syncJsonVersion("mcp-manifest.json", version, drifted);
  const tools = Array.isArray(mcpManifest.tools) ? mcpManifest.tools : [];
  const toolCount = tools.length;

  // 2. assets/*.svg
  const assetsDir = path.join(ROOT, "assets");
  if (fs.existsSync(assetsDir)) {
    for (const entry of fs.readdirSync(assetsDir)) {
      if (entry.endsWith(".svg")) {
        const rel = `assets/${entry}`;
        const svg = readText(rel);
        const updated = svg.replace(/(amirreza4710\.github\.io\/megaman\s*·\s*)v\d+\.\d+\.\d+/g, `$1${vTag}`);
        writeOrCheck(rel, updated, drifted);
      }
    }
  }

  // 3. THREAT_MODEL.md, SECURITY.md, SECURITY_ABUSE_CASES.md
  for (const secFile of ["THREAT_MODEL.md", "SECURITY.md", "SECURITY_ABUSE_CASES.md"]) {
    if (fs.existsSync(path.join(ROOT, secFile))) {
      const content = readText(secFile);
      const updated = content.replace(/(>\s*نسخه:\s*`)v?\d+\.\d+\.\d+(`)/g, `$1${version}$2`);
      writeOrCheck(secFile, updated, drifted);
    }
  }

  // 4. README.md, README.en.md, README.ar.md (marker-based)
  for (const readme of ["README.md", "README.en.md", "README.ar.md"]) {
    if (fs.existsSync(path.join(ROOT, readme))) {
      let content = readText(readme);
      content = content.replace(
        /(<!--\s*MEGAMAN:VERSION\s*-->)[\s\S]*?(<!--\s*\/MEGAMAN:VERSION\s*-->)/g,
        `$1${vTag}$2`
      );
      content = content.replace(
        /(<!--\s*MEGAMAN:TOOLS_COUNT\s*-->)[\s\S]*?(<!--\s*\/MEGAMAN:TOOLS_COUNT\s*-->)/g,
        `$1${toolCount}$2`
      );
      writeOrCheck(readme, content, drifted);
    }
  }

  // 5. docs/release-manifest.json
  const changelogMd = readText("CHANGELOG.md");
  const releases = parseChangelog(changelogMd);
  const releaseManifest = {
    version,
    generatedFrom: ["package.json", "mcp-manifest.json", "CHANGELOG.md"],
    toolCount,
    tools: tools.map((t) => ({ name: t.name, requires_approval: Boolean(t.requires_approval) })),
    cliCommands: CLI_COMMANDS,
    releases,
  };
  const manifestText = JSON.stringify(releaseManifest, null, 2) + "\n";
  writeOrCheck("docs/release-manifest.json", manifestText, drifted);

  // 6. docs/index.html fallback version badges
  if (fs.existsSync(path.join(ROOT, "docs/index.html"))) {
    let html = readText("docs/index.html");
    html = html
      .replace(/(<span class="brand-tag"[^>]*>)v\d+\.\d+\.\d+(<\/span>)/g, `$1${vTag}$2`)
      .replace(/(npm\s*\()v\d+\.\d+\.\d+(\))/g, `$1${vTag}$2`)
      .replace(/(نسخه\s+)v\d+\.\d+\.\d+/g, `$1${vTag}`)
      .replace(/(الإصدار\s+)v\d+\.\d+\.\d+/g, `$1${vTag}`);
    // Pages runs this same step. Hash the expected manifest even in --check mode.
    for (const asset of ["landing.css", "landing.js", "content-levels.js", "release-translations.js", "release-ui.js", "release-manifest.json"]) {
      const text = asset === "release-manifest.json" ? manifestText : readText(`docs/${asset}`);
      const revision = createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex").slice(0, 16);
      const url = `./${asset}`;
      const pattern = new RegExp(`"${url.replaceAll(".", "[.]")}(?:[?]v=[a-f0-9]+)?"`, "g");
      if (html.match(pattern)?.length !== 1) throw new Error(`Expected one landing reference to ${asset}`);
      html = html.replace(pattern, `"${url}?v=${revision}"`);
    }
    writeOrCheck("docs/index.html", html, drifted);
  }

  if (CHECK_MODE) {
    if (drifted.length > 0) {
      console.error(`Out-of-sync files (${drifted.length}):\n` + drifted.map((f) => `  - ${f}`).join("\n"));
      process.exit(1);
    }
    console.log(`All release metadata is 100% synchronized (${vTag}, ${toolCount} tools).`);
    process.exit(0);
  }

  if (drifted.length > 0) {
    console.log(`Synced ${drifted.length} file(s) to ${vTag}:\n` + drifted.map((f) => `  - ${f}`).join("\n"));
  } else {
    console.log(`Already in sync (${vTag}).`);
  }
}

main();
