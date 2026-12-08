<p align="center">
  <img src="assets/banner.svg" alt="هسته مرکزی مگامن — یک مغز مشترک برای همه ابزارهای هوش مصنوعی" width="100%" />
</p>

<p align="center">
  <strong>🇮🇷 فارسی</strong> &nbsp;|&nbsp;
  <a href="README.ar.md">🇸🇦 العربية</a> &nbsp;|&nbsp;
  <a href="README.en.md">🇬🇧 English</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@amirreza4710/megaman-mcp"><img src="https://img.shields.io/npm/v/@amirreza4710/megaman-mcp" alt="npm version" /></a>
  <a href="https://github.com/amirreza4710/megaman/actions/workflows/security.yml"><img src="https://github.com/amirreza4710/megaman/actions/workflows/security.yml/badge.svg" alt="Security CI" /></a>
  <img src="https://img.shields.io/badge/provenance-OIDC-blue" alt="OIDC Provenance" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" /></a>
</p>

<div dir="rtl">

# هسته مرکزی مگامن (Megaman Central Core)

**درگاه ورود مستقل از پلتفرم (Agent-Agnostic Master Bootloader)، همگام‌سازی چند-هارنسی (Multi-Harness Sync) و مهندسی کانتکست سه‌لایه (3-Layer Context Engineering)**

هسته مرکزی **مگامن** یک چارچوب متن‌باز (Open-Source Framework) برای ارکستراسیون چندایجنتی (Multi-Agent Orchestration)، همگام‌سازی یکپارچه بین ابزارها و هارنس‌های مختلف هوش مصنوعی (`Google Antigravity`، `OpenAI Codex`، `OpenCode`، `Claude Code`، `Cursor` و `ChatGPT`) و مدیریت هوشمند کانتکست و بهینه‌سازی مصرف توکن (Token Economy) است.

## قابلیت‌های کلیدی نسخه `<!-- MEGAMAN:VERSION -->v0.2.4<!-- /MEGAMAN:VERSION -->` (Local-First Suite)

- **RAG محلی + رابط وب Obsidian (`megaman ui`)**: جستجوی برداری محلی، گراف دانش دوبعدی (2D Knowledge Graph)، پشتیبانی کامل RTL/LTR، پورت خودکار با fallback و رابط کاربری سه‌ستونه تیره روی `127.0.0.1` بدون هیچ CDN خارجی، همراه با به‌روزرسانی زنده SSE و محافظت در برابر DNS Rebinding و Path Traversal.
- **تحویل کانتکست مبتنی بر گیت (`Git Handoff`)**: ایجاد و بازیابی آنی وضعیت جلسه در بین ایجنت‌ها و شاخه‌ها (`create_handoff` / `resume_latest_handoff`).
- **همگام‌سازی چند-IDE (`Multi-IDE Sync`)**: هم‌ترازی خودکار قوانین بین Cursor، Windsurf، Claude Code، Copilot و Antigravity (`megaman sync`).
- **لینتر تعارض قوانین (`Conflict Linter`)**: کشف انحراف و تضاد بین فایل‌های قوانین (`check_rule_drift`، `audit_rule_conflicts` و `megaman lint`).
- **۹ ابزار MCP و CLI یکپارچه (`megaman-mcp` و `megaman`)**: مجموعه کامل ابزارهای MCP (`read_megaman_doc`، `sync_megaman_branch`، `get_project_status`، `search_knowledge`، `get_related_notes`، `create_handoff`، `resume_latest_handoff`، `check_rule_drift`، `audit_rule_conflicts`) همگام با `mcp-manifest.json` و دستورات `index`، `ui`، `sync`، `doctor`، `lint` و `handoff`.

## ساختار ستون‌های اصلی (Core Pillars)

| فایل | نقش و مسئولیت |
|---|---|
| [`BOOT.md`](BOOT.md) | درگاه ورود یکپارچه (Universal Bootloader)، قوانین بوت فوری و معماری همگام‌سازی |
| [`MEGA_RECORDS.md`](MEGA_RECORDS.md) | هسته فلسفی، مثلث الهام (`Arcane` / `One Piece` / `Megaman`) و زنجیره تفکر ۵ مرحله‌ای |
| [`AGENT_STYLE.md`](AGENT_STYLE.md) | خدمه ۳ نفره ماهواره‌ای (`Megabit`، `Megabyte`، `Megarecords`)، مسیریابی ۳ حالته و سیاست اقتصاد توکن |
| [`VISUAL_MATRIX.md`](VISUAL_MATRIX.md) | ماتریس هویت بصری ۸ مؤلفه‌ای و پالت رنگی دوجهانی (`Zaun / Piltover`) |
| [`ISLAND_TEMPLATE.md`](ISLAND_TEMPLATE.md) | قانون ایزولاسیون جزیره‌ای (Island Isolation) و بوم معماری ۶ لایه |
| [`HANDOVER_SYSTEM_TRANSFER.md`](HANDOVER_SYSTEM_TRANSFER.md) | وضعیت زنده پروژه‌ها، چک‌پوینت‌ها و نقشه راه |
| [`sync-megaman.ps1`](sync-megaman.ps1) | اسکریپت همگام‌سازی محلی و ابری |

## لایسنس (License)

این پروژه تحت لایسنس متن‌باز [MIT](LICENSE) منتشر شده است.

</div>


---

## Install as MCP Server

![npm](https://img.shields.io/npm/v/@amirreza4710/megaman-mcp) ![provenance](https://img.shields.io/badge/provenance-OIDC-blue)

> Releases are signed with npm provenance via OIDC.
> 🌐 **Interactive Guide & 10s Live Demo:** [https://amirreza4710.github.io/megaman/](https://amirreza4710.github.io/megaman/)

### Prerequisites
- Node.js 22+

### Method 1 — Let Your AI Install It (Easiest, 15 seconds)
Copy this prompt and paste it into **Cursor**, **Claude**, **Antigravity**, or **ChatGPT**:
```text
Install and configure the @amirreza4710/megaman-mcp MCP server (command: npx -y @amirreza4710/megaman-mcp) for this project, verify Node.js 22+ is available, and read BOOT.md to confirm it works.
```

### Method 2 — One-line install
```bash
npx -y @amirreza4710/megaman-mcp
```
*(If your local npm registry mirror hasn't synced yet, use `npx -y --registry=https://registry.npmjs.org @amirreza4710/megaman-mcp`.)*

### Claude Desktop
Edit `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "megaman": { "command": "npx", "args": ["-y", "@amirreza4710/megaman-mcp"] }
  }
}
```

### Cursor
Edit `~/.cursor/mcp.json` (or `.cursor/mcp.json` in project) with the same JSON block.

### VS Code (Copilot Agent Mode)
Command Palette → `MCP: Add Server` → paste the JSON block above.

### Install from source
```bash
git clone https://github.com/amirreza4710/megaman.git
cd megaman && npm install && npm run build
```
Then configure: `"command": "node"`, `"args": ["/path/to/megaman/dist/index.js"]`


## Auto-Handoff & Git Hooks (`doctor --pre-exit` / `--pre-commit`)

- **Create a checkpoint**: `megaman handoff create --summary "<summary>"` (or via MCP `create_handoff` with optional `nextSteps`, `relatedDocs`, `failingTests`, and `openTodos`).
- **Resume safely**: `resume_latest_handoff` collects live git state (`collectGitState`) and flags `STALE` if the checkpoint is >= 1 day old or if the branch/`headSha` has moved, while keeping the brief under 1200 characters including changed-files count, failing tests, and open todos.
- **Pre-exit & pre-commit guards**:
  - `megaman doctor --pre-exit` exits `1` if tracked files changed and no handoff exists in the last 24h, reminding you to run `megaman handoff create --summary "<summary>"`.
  - `megaman doctor --pre-commit` is the same guard, meant to run from a git hook: it exits `1` (blocking the commit) when tracked files changed and no handoff exists in the last 24h.
  - `megaman doctor --install-pre-commit-hook` installs that guard as `.git/hooks/pre-commit` for you (it runs the published package via `npx -y @amirreza4710/megaman-mcp doctor --pre-commit`, so the guard works once megaman 0.2.4+ is published). It never overwrites an existing hook: if one exists, it stops and tells you the line to add manually. Running it twice is a no-op.

## Sellable Checklist

**1. Interrupted Session Recovery (Pre-Exit & Pre-Commit Guard):** When a developer or agent ends a session or attempts a commit with uncommitted changes and no handoff in the last 24 hours, `megaman doctor --pre-exit` or `megaman doctor --pre-commit` exits with status `1` and instructs them to run `megaman handoff create --summary "<summary>"`, preventing silent context loss across sessions.

**2. Stale-Aware Cross-Branch Resume:** When resuming work via `resume_latest_handoff`, Megaman compares the checkpoint's recorded `branch`, `headSha`, and `createdAt` against live `collectGitState(cwd)`, surfacing an explicit `STALE` warning along with changed-files count, `failingTests`, and `openTodos` within a strict 1200-character (~300-token) budget.

**3. Fresh Incremental Knowledge Index:** When workspace Markdown notes or rules are updated on disk, incremental `indexWorkspace` re-indexes modified files without requiring a full rebuild, ensuring `search_knowledge` and `get_related_notes` immediately reflect the latest project state.
