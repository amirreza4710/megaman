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

**سرور MCP و CLI محلی برای دانش Markdown، همگام‌سازی قوانین و handoff امن بین ابزارهای کدنویسی**

هسته مرکزی **مگامن** یک بستهٔ متن‌باز npm و هستهٔ local-first برای ابزارهای توسعه است که یک سرور MCP و CLI محلی برای ایندکس و جست‌وجوی Markdown، همگام‌سازی قوانین بین ابزارهای کدنویسی، lint تعارض‌ها و handoff مبتنی بر Git فراهم می‌کند. مگامن می‌تواند به‌عنوان building block در workflowها و orchestrationهای بزرگ‌تر، در کنار کلاینت‌های MCP و ابزارهای میزبانی‌شده، استفاده شود؛ با این حال برای اجرای هستهٔ خود به سرویس خارجی وابسته نیست و داده‌های workspace را ارسال نمی‌کند.

## قابلیت‌های کلیدی نسخه `<!-- MEGAMAN:VERSION -->v0.3.1<!-- /MEGAMAN:VERSION -->` (Local-First Suite)

> حالت پیش‌فرض stdio دارای 11 ابزار است. با فعال‌سازی اختیاری HTTP و احراز هویت، 6 ابزار فقط‌خواندنی در دسترس‌اند. فایل SOUL.md در بسته قرار دارد. Node.js 22+ · CodeGraph SQLite · Node.js 22.13+. پیش از استفاده، نسخهٔ نصب‌شده را بررسی کنید. [npm registry](https://www.npmjs.com/package/@amirreza4710/megaman-mcp) · [MEGAMAN_TRANSPORT=http](docs/REMOTE_MCP.md)
>
> نسخهٔ سورس و بستهٔ منتشرشده ممکن است متفاوت باشند. با npm 0.3.0 همگام‌سازی قوانین را اجرا نکنید؛ پیش از استفاده از وجود اصلاح در نسخهٔ نصب‌شده (0.3.1 یا جدیدتر) مطمئن شوید.
>
> **HTTP (6)** — `get_project_status`, `read_megaman_doc`, `search_knowledge`, `get_related_notes`, `codegraph_lookup`, `codegraph_blast_radius`.

- **RAG محلی + رابط وب Obsidian (`megaman ui`)**: جستجوی برداری محلی، گراف دانش دوبعدی (2D Knowledge Graph)، پشتیبانی کامل RTL/LTR، پورت خودکار با fallback و رابط کاربری سه‌ستونه تیره روی `127.0.0.1` بدون هیچ CDN خارجی، همراه با به‌روزرسانی زنده SSE و محافظت در برابر DNS Rebinding و Path Traversal.
- **CodeGraph اختیاری (`megaman-codegraph-index`)**: پس از نصب بسته، از ریشه workspace اجرا کنید؛ `megaman-codegraph-index --help` فقط راهنماست. به Node.js 22.13+ نیاز دارد. برخلاف `megaman index` که دانش Markdown را ایندکس می‌کند، این فرمان یک گراف محلی و ناقص از ماژول‌های کد می‌سازد؛ پس از تغییر کد دوباره ایندکس کنید. Alias و بخش‌هایی از JSX/TSX پشتیبانی نمی‌شوند. سپس `codegraph_lookup` و `codegraph_blast_radius` را برای پرس‌وجوی محدود به کار ببرید.
- **تحویل کانتکست مبتنی بر گیت (`Git Handoff`)**: ایجاد و بازیابی آنی وضعیت جلسه در بین ایجنت‌ها و شاخه‌ها (`create_handoff` / `resume_latest_handoff`).
- **همگام‌سازی چند-IDE (`Multi-IDE Sync`)**: هم‌ترازی خودکار قوانین بین Cursor، Windsurf، Claude Code، Copilot و Antigravity (`megaman sync`).
- **Approval شفاف برای sync**: ابزار تغییردهندهٔ `sync_megaman_branch` در manifest با `requires_approval: true` مشخص شده و باید پیش از فراخوانی توسط میزبان از کاربر تأیید شود.
- **لینتر تعارض قوانین (`Conflict Linter`)**: کشف انحراف و تضاد بین فایل‌های قوانین (`check_rule_drift`، `audit_rule_conflicts` و `megaman lint`).
- **۱۱ ابزار MCP و CLI یکپارچه (`megaman-mcp` و `megaman`)**: مجموعه کامل ابزارهای MCP (`read_megaman_doc`، `sync_megaman_branch`، `get_project_status`، `search_knowledge`، `get_related_notes`، `create_handoff`، `resume_latest_handoff`، `check_rule_drift`، `audit_rule_conflicts`, `codegraph_lookup`, `codegraph_blast_radius`) همگام با `mcp-manifest.json` و دستورات `index`، `ui`، `sync`، `doctor`، `lint` و `handoff`.

## ساختار ستون‌های اصلی (Core Pillars)

| فایل | نقش و مسئولیت |
|---|---|
| [`BOOT.md`](BOOT.md) | درگاه ورود یکپارچه (Universal Bootloader)، قوانین بوت فوری و معماری همگام‌سازی |
| [`MEGA_RECORDS.md`](MEGA_RECORDS.md) | هسته فلسفی، مثلث الهام (`Arcane` / `One Piece` / `Megaman`) و زنجیره تفکر ۵ مرحله‌ای |
| [`AGENT_STYLE.md`](AGENT_STYLE.md) | خدمه ۳ نفره ماهواره‌ای (`Megabit`، `Megabyte`، `Megarecords`)، مسیریابی ۳ حالته و سیاست اقتصاد توکن |
| [`VISUAL_MATRIX.md`](VISUAL_MATRIX.md) | ماتریس هویت بصری ۸ مؤلفه‌ای و پالت رنگی دوجهانی (`Zaun / Piltover`) |
| [`ISLAND_TEMPLATE.md`](ISLAND_TEMPLATE.md) | قانون ایزولاسیون جزیره‌ای (Island Isolation) و بوم معماری ۶ لایه |
| [`HANDOVER_SYSTEM_TRANSFER.md`](HANDOVER_SYSTEM_TRANSFER.md) | وضعیت زنده پروژه‌ها، چک‌پوینت‌ها و نقشه راه |
| [`SOUL.md`](SOUL.md) | قانون رفتاری دوزبانهٔ رسمی و بسته‌بندی‌شده با Layer 1 تغییرناپذیر؛ فقط Layer 2 از طریق `SOUL.local.json` محلی و اعتبارسنجی‌شده قابل تنظیم است |
| [`sync-megaman.ps1`](sync-megaman.ps1) | اسکریپت همگام‌سازی محلی و ابری |

## هویت مگامن و قلاب‌های آشنایی

هستهٔ مگامن از نوستالژی **Variable Weapon System** الهام می‌گیرد: برای هر مرحله ابزار مناسب را انتخاب می‌کنیم، اما هستهٔ اخلاقی و اختیار انسان ثابت می‌ماند. نام‌های ماهواره‌ای نیز یک مقیاس ساده دارند: `Megabit` واحد تصمیم و نقد، `Megabyte` واحد اجرای قابل‌تحویل، و `Megarecords` حافظهٔ انباشتهٔ پروژه‌هاست.

برای تازه‌واردها، سه قلاب spoiler-free کافی است: `Arcane` پل میان مسئلهٔ واقعی و فناوری، `One Piece` الگوی خدمهٔ مکمل و جزیره‌های مستقل، و `Naruto` یادآور تمرین و رشد مسئولانه.

### ستون‌های SOUL و override محلی

`SOUL.md` قانون رفتاری عمومی و **بسته‌بندی‌شده** است: Layer 1 اخلاقی و امنیتی تغییرناپذیر است و Layer 2 پروفایل عمومی آغازین را نگه می‌دارد. روند تغییر Layer 2 همیشه **Observe → Propose → Confirm** است. اگر تنظیم محلی لازم دارید، فقط `SOUL.local.json` را در workspace بسازید؛ این فایل optional، Git-ignored و با schema سخت‌گیرانهٔ Zod اعتبارسنجی می‌شود. `SOUL.local.md` فرمت runtime نیست و عمداً پشتیبانی نمی‌شود، چون متن آزاد نمی‌تواند مرز Layer 2 را enforce کند. فایل local هرگز Layer 1، approval، امنیت یا قرارداد `AGENTS.md` را override نمی‌کند.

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

### ریشهٔ فضای کاری (Workspace root)

سرور محلی stdio از پوشهٔ کاری فرایند هنگام اجرا استفاده می‌کند، نه به‌صورت خودکار از ریشهٔ Git یا پوشهٔ بازشده در IDE. در تنظیمات مورد پشتیبانی میزبان، پوشهٔ شروع سرور را روی ریشهٔ پروژهٔ موردنظر قرار دهید. پیش از خواندن اسناد پروژه، جست‌وجو، ایندکس یا همگام‌سازی، ابزار فقط‌خواندنی `get_project_status` را اجرا و مقدار `cwd` را بررسی کنید. اگر مسیر متفاوت بود، تنظیم میزبان را اصلاح و سرور را دوباره راه‌اندازی کنید؛ باز بودن یک پروژه در IDE به‌تنهایی این مسیر را تضمین نمی‌کند. فرمان‌های CLI را نیز از همان ریشه اجرا کنید.

بررسی محلی stdio با `get_project_status` سورس پروژه را تغییر نمی‌دهد، اما نام ابزار را در گزارش محلی `.megaman/activity.jsonl` ثبت می‌کند. اگر این فایل تولیدشده نادیده گرفته نشده باشد، ممکن است در `git status --short` دیده شود. این ثبت محلی است، نه تله‌متری خارجی؛ سیاست ignore فایل‌های تولیدشده را بدون پنهان کردن سورس یا یادداشت‌های کاربر بررسی کنید.

### نصب قابل‌راستی‌آزمایی (Verified install)

برای نشست‌ها و پروژه‌هایی که زنجیرهٔ تأمین اهمیت دارد، پیش از اجرای MCP در پوشه‌ای **خالی و خصوصی، جدا از workspace پروژه**، دستورات زیر را یکی‌یکی اجرا کنید. نسخهٔ 0.3.1 نمونهٔ یک نسخهٔ منتشرشده است؛ پیش از استفاده، نسخهٔ مشخص را بازبینی کنید و در صورت خطای نصب، امضا، ممیزی یا اختلاف نسخه، پیش از اجرای MCP متوقف شوید.

```bash
npm init -y
npm pkg set private=true --json
npm install --ignore-scripts --save-exact --audit=false --fund=false --registry=https://registry.npmjs.org @amirreza4710/megaman-mcp@0.3.1
npm audit signatures --registry=https://registry.npmjs.org
npm audit --omit=dev --registry=https://registry.npmjs.org
node -p "require('./node_modules/@amirreza4710/megaman-mcp/package.json').version"
```

[راهنمای رسمی npm برای بررسی منشأ انتشار](https://docs.npmjs.com/viewing-package-provenance/). نتیجهٔ سبز ممیزی تضمین نبودن همهٔ آسیب‌پذیری‌ها نیست. پین نسخهٔ اصلی به‌تنهایی نسخه‌های وابستگی را ثابت نمی‌کند؛ `package-lock.json` همین پوشه را حفظ کنید و نصب مجدد را با `npm ci --ignore-scripts --registry=https://registry.npmjs.org` و بررسی دوبارهٔ امضا و ممیزی انجام دهید. به‌روزرسانی نسخه را جداگانه بازبینی کنید، نه خودکار.

در تنظیمات stdio میزبان، فرمان `node` و مسیر مطلق فایل `node_modules/@amirreza4710/megaman-mcp/dist/index.js` در همان پوشهٔ نصب را وارد کنید؛ cwd باید ریشهٔ پروژه باشد. پس از شروع، `get_project_status` را بررسی کنید. نمونه‌های سریع npx در ادامه نسخهٔ شناور را اجرا می‌کنند و جایگزین این مسیر نصبِ بازبینی‌شده نیستند. بستهٔ منتشرشده ممکن است با main یکسان نباشد.

**هوک اختیاری Git:** فرمان `--install-pre-commit-hook` در حال حاضر دستور شناور `npx -y @amirreza4710/megaman-mcp doctor --pre-commit` را می‌سازد و به بستهٔ همین نصب ممیزی‌شده مقید نیست؛ ممکن است نسخهٔ دیگری حل یا دانلود شود. برای مسیر ممیزی‌شده، از نصب‌کنندهٔ خودکار هوک استفاده نکنید. در صورت نیاز، جریان هوک موجود را بدون بازنویسی بررسی کنید و با مسیر مطلق Node مورد اعتماد و فایل `node_modules/@amirreza4710/megaman-mcp/dist/cli.js` همین نصب تأییدشده، آرگومان‌های `doctor --pre-commit` را از ریشهٔ پروژه اجرا کنید. خروجی غیرصفر باید مانع commit بماند و سایر نگهبان‌های موجود حفظ شوند. اجرای CLI محلی همچنان ممکن است اعلان به‌روزرسانی را بررسی کند؛ این راه تضمین اجرای آفلاین نیست.

### Method 1 — Let Your AI Install It (Easiest, 15 seconds)
Copy this prompt and paste it into **Cursor**, **Claude**, **Antigravity**, or **ChatGPT**:
```text
وجود Node.js 22+ را بررسی و npx -y @amirreza4710/megaman-mcp را تنظیم کن. فهرست 11 ابزار stdio را بررسی کن. ابتدا با read_megaman_doc فایل SOUL.md همراه بسته را بخوان. فقط اگر پروژه BOOT.md دارد آن را هم بخوان. با npm 0.3.0 همگام‌سازی قوانین را اجرا نکن. پیش از همگام‌سازی بررسی کن نسخهٔ نصب‌شده 0.3.1 یا جدیدتر است.
```

### Method 2 — One-line install
```bash
npx -y @amirreza4710/megaman-mcp
```
*(If your local npm registry mirror hasn't synced yet, use `npx -y --registry=https://registry.npmjs.org @amirreza4710/megaman-mcp`.)*

### قرارداد Approval برای `sync_megaman_branch`

این ابزار عملیات تغییردهندهٔ `git pull` انجام می‌دهد و در `mcp-manifest.json` با `requires_approval: true` مشخص شده است. میزبان MCP باید برای هر فراخوانی، branch و اثر دقیق عملیات را به کاربر نشان دهد و فقط پس از تأیید صریح همان فراخوانی، tool call را ارسال کند. تأیید قبلی، ضمنی یا دائمی معتبر نیست؛ در صورت رد یا نبود تأیید، نباید فراخوانی انجام شود. Megaman approval را خودکار اعطا نمی‌کند و پس از دریافت فراخوانی نیز branch را whitelist و بدون shell interpolation اعتبارسنجی می‌کند.

`search_knowledge` نیز در صورت تشخیص prompt injection با خطای ساخت‌یافته متوقف می‌شود.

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

### VS Code (Copilot)

برای راه‌اندازی جدید Copilot، در نشست موردنظر `Chat: Open Customizations` → MCP Servers → Add Server را باز کنید. فرمان `npx` با آرگومان‌های `-y` و `@amirreza4710/megaman-mcp` را برای stdio وارد و مقصد مناسب، مثلاً `Copilot Global`، انتخاب کنید. پس از نصب Node.js 22+ روی میزبان اجرا، ابتدا ابزار فقط‌خواندنی `get_project_status` را بررسی کنید. [راهنمای رسمی تنظیمات VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).

فقط برای نگهداری تنظیمات قدیمی editor-managed در `.vscode/mcp.json` (Local harness)، قالب `servers` زیر را استفاده کنید؛ این قالب را در تنظیمات native Copilot یا Claude/Cursor وارد نکنید.

```json
{
  "servers": {
    "megaman": { "type": "stdio", "command": "npx", "args": ["-y", "@amirreza4710/megaman-mcp"] }
  }
}
```

### Install from source
```bash
git clone https://github.com/amirreza4710/megaman.git
cd megaman && npm install && npm run build
```
Then configure: `"command": "node"`, `"args": ["/path/to/megaman/dist/index.js"]`

### ChatGPT / Remote MCP (experimental)

حالت قدیمی `--http` چهار ابزار خواندنی دارد. برای دسترسی به شش ابزار فقط‌خواندنی با احراز هویت، `MEGAMAN_TRANSPORT=http` را بدون این پرچم تنظیم کنید. جزئیات راه‌اندازی و محدودیت‌ها در [راهنمای اتصال](docs/REMOTE_MCP.md) آمده است.

## Auto-Handoff & Git Hooks (`doctor --pre-exit` / `--pre-commit`)

- **Create a checkpoint**: `megaman handoff create --summary "<summary>"` (or via MCP `create_handoff` with optional `nextSteps`, `relatedDocs`, `failingTests`, and `openTodos`).
- **Resume safely**: `resume_latest_handoff` collects live git state (`collectGitState`) and flags `STALE` if the checkpoint is >= 1 day old or if the branch/`headSha` has moved, while keeping the brief within 1200 UTF-16 code units including changed-files count, failing tests, and open todos. Actual token counts vary by language and tokenizer. If a brief exceeds the cap, populated sections share the remaining space and clipped text is marked; full checkpoint data stays unchanged.
- **Pre-exit & pre-commit guards**:
  - `megaman doctor --pre-exit` exits `1` if Git reports changes (including untracked files) and no handoff exists in the last 24h, reminding you to run `megaman handoff create --summary "<summary>"`.
  - `megaman doctor --pre-commit` is the same guard, meant to run from a git hook: it exits `1` (blocking the commit) under the same conditions.
  - After indexing, `git status --short` may show untracked generated local state such as `.megaman/vectors/index.json`. Review your project’s ignore policy for generated runtime artifacts before indexing; do not hide untracked source or user-authored notes.
  - `megaman doctor --install-pre-commit-hook` installs that guard as `.git/hooks/pre-commit` for you (it runs the published package via `npx -y @amirreza4710/megaman-mcp doctor --pre-commit`, so the guard works once megaman 0.2.4+ is published). It never overwrites an existing hook: if one exists, it stops and tells you the line to add manually. Running it twice is a no-op. The generated command is not pinned; for audited installs, use the verified local command described in the installation section instead.

## Sellable Checklist

**1. Interrupted Session Recovery (Pre-Exit & Pre-Commit Guard):** When a developer or agent ends a session or attempts a commit with uncommitted changes and no handoff in the last 24 hours, `megaman doctor --pre-exit` or `megaman doctor --pre-commit` exits with status `1` and instructs them to run `megaman handoff create --summary "<summary>"`, preventing silent context loss across sessions.

**2. Stale-Aware Cross-Branch Resume:** When resuming work via `resume_latest_handoff`, Megaman compares the checkpoint's recorded `branch`, `headSha`, and `createdAt` against live `collectGitState(cwd)`, surfacing an explicit `STALE` warning along with changed-files count, `failingTests`, and `openTodos` within a strict 1200 UTF-16 code unit budget, not a fixed token count.

**3. Fresh Incremental Knowledge Index:** When workspace Markdown notes or rules are updated on disk, incremental `indexWorkspace` re-indexes modified files without requiring a full rebuild, ensuring `search_knowledge` and `get_related_notes` immediately reflect the latest project state.
