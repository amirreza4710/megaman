# HANDOVER_SYSTEM_TRANSFER.md — انتقال کانتکست به سیستم بعدی
- **معمار سیستم و ارکستراتور کلان:** `<نام معمار>` («مهندس جان» / Megaman)
- **تاریخ و ساعت ثبت سند:** `2026-12-23` (بازبینی‌شده بر پایهٔ `main` @ `9c1aac3b`)
- **وضعیت سیستمی:** `main @ 9c1aac3b9c74b361e4ecfe7ae89463d5529f386f (tree d703bd69) — PR #38/#39/#40 merged; CI/Security/Pages green; npm published baseline remains v0.2.6; Remote HTTP/SSE not deployed`

---

## ۱. خلاصه آخرین وضعیت مخازن (Repositories Exact State)

### الف) هسته مرکزی مگامن (`amirreza4710/megaman`):
* **مسیر محلی:** `<مسیر محلی هسته مرکزی>`
* **پوشه گوگل درایو:** **«مگامن»** (`<Google Drive Folder ID>`)
* **تفکیک دقیق وضعیت تحویل (Delivery State):**
  - **کد مرج‌شده روی `main`:** کمیت `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f` (درخت `d703bd6973a7116efc4c63c30cdcb5caa69c57ec` پس از مرج PR #40). ورک‌فلوهای پسامرجم شامل CI (`51217505802`: Ubuntu + Windows)، Security (`51217505662`: CodeQL، `npm audit`، Gitleaks) و GitHub Pages (`51217505683`: build + deploy) همگی سبز هستند.
  - **بسته منتشرشده در npm:** نسخهٔ رسمی منتشرشده همچنان `@amirreza4710/megaman-mcp@0.2.6` است (`package.json`، `server.json` و `mcp-manifest.json` روی `0.2.6` با ۱۱ ابزار stdio). تغییرات پس از `v0.2.6` روی `main` مرج شده‌اند ولی هنوز روی npm منتشر نشده‌اند.
  - **استقرار واقعی (Deployment):** سایت استاتیک مستندات در GitHub Pages از `main` مستقر شده است (`51217505683`). سرویس ریموت Phase 2A HTTP/SSE و ایمپورت دستی Gerdoo فقط در کد و مستندات (`Dockerfile`، `gerdoo.json`، `docs/REMOTE_MCP.md`) آماده شده‌اند و **استقرار عملیاتی انجام نشده است**.
* **دستاوردهای مرج‌شده روی `main` (از `v0.2.6` تا `9c1aac3b`):**
  - معماری رفتاری دو لایه در `SOUL.md` با منبع رسمی immutable در بسته، Loader امن، personalization محلی محدود به `SOUL.local.json` (`SOUL.local.md` پشتیبانی نمی‌شود)، تست‌های ایزوله‌سازی و کارت دموی سه‌زبانه؛ قراردادهای `requires_approval: true` و `BOOT.md` حفظ شده‌اند (`c88cd20`، `eaa3e0a`، `c9310ec`، `62f707d`).
  - `MEGAMAN_CLI_FLAVOR=1` فقط footerهای تک‌خطی human-readable در handoff create، doctor pre-commit/pre-exit و متن approval ابزار sync را فعال می‌کند؛ JSON، schema، exit code و `requires_approval: true` تغییری نکرده‌اند.
  - استاندارد سه‌لایه مهندسی کانتکست برای هارنس‌های بیرونی (`Claude Code`, `DeepSeek Harness`, `OpenAI Codex`, `OpenCode`, `Cursor`) در `BOOT.md` و هم‌راستاسازی `AGENT_STYLE.md`.
  - سخت‌سازی مهار workspace و جلوگیری از symlink escape در `TelemetryEventBus`، rule sync، `read_megaman_doc`، فایل API در WebUI و RAG stores (`2cf5701` تا `f1cd417`).
  - زنجیره سخت‌سازی `sync_megaman_branch` (PR #27 تا #30 و پروفایل محافظه‌کارانه `a9cee96`): preflight کلیدهای محلی Git، fail-closed شدن AC-19/AC-20 روی اسکریپت ریشه، ایزوله‌سازی config سراسری/محیطی با فایل خالی خصوصی (سازگار با Windows و POSIX)، و محدودسازی به مخزن استاندارد، شاخه هم‌نام، origin معتبر و fast-forward-only.
  - CodeGraph Phase 1 MVP (`8d8c3a0` تا `976b783`): افزودن ابزارهای فقط‌خواندنی `codegraph_lookup` و `codegraph_blast_radius` (مجموع ۱۱ ابزار stdio).
  - Phase 2A HTTP/SSE فقط‌خواندنی و ایزوله‌سازی مرز workspace + آماده‌سازی ایمپورت دستی synthetic در Gerdoo (`7bd7088`، `4659ed0` تا `67d25ac`) — مرج‌شده در کد، بدون استقرار.
  - **PR #38 (`MM-STITCH-PILOT-01`، `38a8458` و `dc1caaa`):** مهار canonical مسیر در `saveCheckpoint` (`src/handoff/checkpoint-store.ts`) با اعتبارسنجی `.megaman` و `.megaman/sessions`، باز کردن انحصاری (`O_WRONLY | O_CREAT | O_EXCL` + `O_NOFOLLOW ?? 0`) و پاک‌سازی در `finally`.
  - **PR #39 (`427753b`) و PR #40 (`9c1aac3`):** غیرفعال‌سازی گزینه‌های اجرایی Git و اعمال پروفایل محافظه‌کارانه فقط‌خواندنی در `src/handoff/git-collector.ts` همراه با preflight کانفیگ محلی و حذف بازرسی submodule.

### ب) جزیره نمونه (`<project name>`):
* **آدرس مخزن:** `<repo url>`
* **شاخه فعال:** `<branch>`
* **وضعیت:** `<status>` — وضعیت زنده هر جزیره فقط در `BOOT.md` و `HANDOVER_SYSTEM_TRANSFER.md` همان پروژه نگهداری می‌شود، نه در مخزن عمومی مگامن.

### ج) اسناد همگام‌شده هسته مگامن:
* **سند ورودی مرکزی:** `BOOT.md`
* **اسناد ۶ گانه همگام‌شده:** `BOOT.md`, `MEGA_RECORDS.md`, `AGENT_STYLE.md`, `VISUAL_MATRIX.md`, `ISLAND_TEMPLATE.md`, `HANDOVER_SYSTEM_TRANSFER.md`

---

## ۲. دستورالعمل آماده برای راه‌اندازی در سیستم بعدی (Next Machine Quick-Start)

در صورتی که روی کامپیوتر یا سیستم جدیدی کار را ادامه می‌دهید، این دستورات را به ترتیب در ترمینال اجرا کنید:

```powershell
# ۱. دریافت آخرین نسخه مخزن <project name>
git clone <repo url>
cd <project name>
git checkout main
git pull origin main

# ۲. نصب وابستگی‌ها و اطمینان از سلامت محیط
npm ci
npm run build
npm test
npm run sync:meta:check
```

---

## ۳. نقشه راه پیشنهادی و صف تسک‌ها (`P0-01` تا `P1-03`)

این جدول جایگزین placeholderهای قبلی است و وابستگی‌ها را بر اساس وضعیت واقعی `main` (`9c1aac3b`) مشخص می‌کند (بدون ساخت شماره Issue فرضی):

| ID | عنوان تسک | وضعیت | وابستگی‌ها | معیار پذیرش (Acceptance Criteria) |
|---|---|---|---|---|
| **P0-01** | مهار canonical مسیر در `saveCheckpoint` (`MM-STITCH-PILOT-01`، PR #38) | **Completed** (مرج‌شده در `38a8458` / `dc1caaa`) | — | رد symlink/junction/dangling link و collision با `E_PATH_FORBIDDEN` بدون افشای مسیر میزبان؛ باز کردن انحصاری فایل و cleanup در `finally`؛ عبور CI روی Ubuntu و Windows. |
| **P0-02** | سخت‌سازی و پروفایل محافظه‌کارانه فقط‌خواندنی در `git-collector` (PR #39 و PR #40) | **Completed** (مرج‌شده در `427753b` / `9c1aac3`) | — | مسدودسازی `core.fsmonitor`، `diff.external`، `diff.*.textconv` و clean-filterهای محلی/ارث‌برده‌شده؛ محدودسازی env و preflight fail-closed؛ حفظ رفتار عادی handoff/doctor و عبور CI/Security روی `main`. |
| **P0-03** | هم‌ترازی ۴ سند وضعیت/حالت/تحویل/تغییرات با `main` تاییدشده (`MM-STITCH-P0-03-RECONCILE`) | **In Progress** (Draft PR مستندات) | `P0-01`, `P0-02` | تغییر صرفاً در ۴ فایل `.md` مجاز؛ حذف عبارت‌های منسوخ draft/candidate برای PRهای مرج‌شده (#38، #39، #40 و قبلی‌ها)؛ حفظ شواهد تاریخی و ریسک‌های باز؛ تفکیک روشن source merged / npm published / deployment؛ عبور `npm run build`، `npm test`، `npm run sync:meta:check` و `git diff --check`. |
| **P1-01** | تعیین تکلیف امنیتی مرزهای اعتماد باقی‌مانده و بررسی advisory با شدت Low | **Proposed** | `P0-02`, `P0-03` | ثبت تصمیم صریح مالک/بازبین برای مرزهای باقی‌مانده (origin/tip binding، Git دستی برای مخازن غیراستاندارد/LFS/submodule/SSH، و ریسک parent TOCTOU) و ارزیابی ۱ advisory با شدت low در وابستگی غیرمستقیم بدون تضعیف گیت‌های امنیتی. |
| **P1-02** | آماده‌سازی و اعتبارسنجی نسخه بعدی بسته npm (فراتر از `v0.2.6`) | **Proposed** | `P0-03`, `P1-01` | تعیین نسخه هدف (`v0.2.7` یا `v0.3.0`) با تایید مالک، انتقال بخش `[Unreleased]` در `CHANGELOG.md`، همگام‌سازی `sync:meta`، تایید کامل CI/Security و عبور smoke test بسته منتشرشده روی Ubuntu و Windows. |
| **P1-03** | راستی‌آزمایی دستی محیط synthetic staging برای Phase 2A HTTP/SSE در Gerdoo | **Proposed** | `P0-03`, `P1-01` | اجرای دستی ایمپورت خصوصی طبق `docs/REMOTE_MCP.md` با مجوز صریح مالک، تزریق `MEGAMAN_AUTH_TOKEN` به‌صورت secret میزبان، تایید `/healthz`، smoke test ۶ ابزار فقط‌خواندنی و پایداری دیتابیس SQLite پس از restart (بدون باز کردن دسترسی عمومی). |

---

## ۴. ریسک‌های باقی‌مانده و گاردریل‌های عملیاتی (Remaining Risks & Guardrails)

- **دفاع لایه‌ای، نه سندباکس سیستم‌عامل:** `O_NOFOLLOW` در POSIX فقط مولفه پایانی مسیر را محافظت می‌کند (و در Windows در دسترس نیست، fallback به `0`)؛ جایگزینی هم‌زمان پوشه والد توسط یک پردازش محلی (parent TOCTOU race) خارج از این گارد باقی می‌ماند.
- **مرزهای Git sync و `git-collector`:** پروفایل محافظه‌کارانه به‌عمد تنظیمات محلی غیراستاندارد، انتخاب‌گرهای ارث‌برده‌شده مخزن/SSH، worktreeهای لینک‌شده، فیلترهای LFS/checkout و helperهای سراسری را رد و بازرسی submodule را حذف می‌کند؛ برای این موارد باید از Git دستی بازبینی‌شده استفاده کرد. اصالت origin/SSH، قفل روی commit/tip دقیق تاییدشده و تغییر هم‌زمان فایل config خارج از این گارد است.
- **مرزهای HTTP/SSE و Gerdoo:** مدل تک‌فضای‌کاری است (multi-tenant نیست و همه دارندگان توکن به یک workspace دسترسی دارند). حالت `--http` قدیمی احراز هویت اپلیکیشنی ندارد؛ حالت Phase 2A نیازمند `MEGAMAN_AUTH_TOKEN`، TLS در لبه و volume مجزای SQLite است. اسکنرهای secret و prompt-injection هیوریستیک هستند و جایگزین بازبینی دستی نیستند.
- **قانون عملیاتی بدون استثنا:** هیچ merge، release، publish، deploy یا اجرای واقعی `sync_megaman_branch` بدون مجوز صریح مالک مخزن انجام نشود.
