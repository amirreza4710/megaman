# HANDOVER_SYSTEM_TRANSFER.md — انتقال کانتکست به سیستم بعدی

> Tag [v0.3.0](https://github.com/amirreza4710/megaman/tree/v0.3.0) points to `4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`. [npm 0.3.0](https://www.npmjs.com/package/@amirreza4710/megaman-mcp/v/0.3.0) includes SOUL.md, 11 default stdio tools and 6 opt-in authenticated read-only HTTP tools. [GitHub Release](https://github.com/amirreza4710/megaman/releases/tag/v0.3.0) is published; the npm and GitHub tarballs match byte-for-byte, SBOM and SHA256SUMS verified. [Release workflow](https://github.com/amirreza4710/megaman/actions/runs/51383003589) passed after the first registry propagation timeout. Published Linux tarball smoke passed; Windows candidate preflight passed (published Windows smoke is separate). Gerdoo production deployment remains unverified.

## Earlier checkpoints (historical; pre-0.3.0 evidence and roadmap)

> Final closure candidate prior to v0.3.0; review remaining bounded local risks in `docs/RELEASE_RISK_DISPOSITION_v0.3.0.md`. No tag/package publication until exact owner decision and all gates.

> Next candidate after merged PR #50: WebUI Markdown byte, file, traversal limits with pre-write scan preflight and badge rendering context separation. Independent review and cross-platform gates pending; no package release.

> **Pending security candidate (2026-12-23):** per-file RAG persisted JSON size bounds based on merged PR #49, main `3c1269295bb9708935015491fb697af1a878f7c1`. Limit local vector/WebUI chunks to 64 MiB, WebUI manifest/graph to 8 MiB each; detect growth and pre-check writes before replacing snapshots. Not a total heap limit or WebUI authenticity guarantee. Pending independent review and Windows CI. No release implied.

> **Pending security candidate (2026-12-23):** local RAG source-derived verification, based on merged PR #48, main `2c3df26ec651cc8d2deab10d5bae16f40ba5f82d`. Re-derive loaded chunks, metadata and vectors despite matching cached hash; drop unreadable sources before query. Lower-level raw loader alone is still structural; disk JSON resource bounds and WebUI index separate. Pending independent review and Windows CI. No release or deployment implied.

> **Pending security candidate (2026-12-23):** local VectorStore cache consistency, based on main after merged PR #47 (`bde7318c848b1a47341dbd10882e10f0c2ffb3cb`). Strictly reconcile file metadata and chunk ownership at load; corrupt cache is discarded and rebuilt from workspace Markdown. Not cache authentication; persisted JSON byte limits and the separate WebUI index are not addressed. Pending Stitch and Windows CI. No release or deployment implied.

> **Pending security candidate (2026-12-23):** WebUI SSE resource bounds, based on merged PR #46, `main` at `0f50153125f706e1738fe2b9950cc9c84e29a8c0` (tree `da1fc9a7526919007a80fa38fb2785610e785820`); related HTTP rate isolation is already merged in PR #45. WebUI now proposes 16 active streams, 429 overflow, backpressure disconnect and shutdown cleanup. Pending independent review and native Windows CI; no release or deployment implied.
- **معمار سیستم و ارکستراتور کلان:** `<نام معمار>` («مهندس جان» / Megaman)
- **تاریخ و ساعت ثبت سند:** `2026-12-23` (بازبینی‌شده بر پایهٔ `main` @ `9c1aac3b`)
- **وضعیت سیستمی:** `main @ 9c1aac3b9c74b361e4ecfe7ae89463d5529f386f (tree d703bd69) — PR #38/#39/#40 merged; CI/Security/Pages green; source main package config v0.2.6 (11 stdio / 6 HTTP tools) vs published npm registry v0.2.6 (gitHead 1929484f, 9 tools, no SOUL/CodeGraph/HTTP); Remote HTTP/SSE production deployment not independently verified`

---

## ۱. خلاصه آخرین وضعیت مخازن (Repositories Exact State)

### الف) هسته مرکزی مگامن (`amirreza4710/megaman`):
* **مسیر محلی:** `<مسیر محلی هسته مرکزی>`
* **پوشه گوگل درایو:** **«مگامن»** (`<Google Drive Folder ID>`)
* **تفکیک دقیق وضعیت تحویل (Delivery State):**
  - **کد مرج‌شده و پیکربندی بستهٔ محلی روی `main`:** کمیت `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f` (درخت `d703bd6973a7116efc4c63c30cdcb5caa69c57ec` پس از مرج PR #40). پیکربندی بسته محلی `main` روی `v0.2.6` با **۱۱ ابزار stdio** و **۶ ابزار HTTP احراز هویت‌شده** است و تغییرات ویژگی/امنیتی منتشرنشده را در بر می‌گیرد. ورک‌فلوهای پسامرجم شامل CI (`51217505802`: Ubuntu + Windows)، Security (`51217505662`: CodeQL، `npm audit`، Gitleaks) و GitHub Pages (`51217505683`: build + deploy) همگی سبز هستند.
  - **بسته منتشرشده در رجیستری npm (`@amirreza4710/megaman-mcp@0.2.6`):** نسخهٔ منتشرشده در رجیستری npm دارای `gitHead 1929484fe2ff2390deb7eb4095993af3a01d6807` و **۹ ابزار** است و شامل `SOUL.md` بسته‌بندی‌شده، CodeGraph یا HTTP احراز هویت‌شده **نیست**. تمام کمیت‌های پس از `1929484f` روی `main` هنوز روی npm منتشر نشده‌اند.
  - **استقرار واقعی (Deployment):** سایت استاتیک مستندات در GitHub Pages از `main` مستقر شده است (`51217505683`). برای سرویس ریموت Phase 2A HTTP/SSE و Gerdoo، کد و پیکربندی (`Dockerfile`، `gerdoo.json`، `docs/REMOTE_MCP.md`) روی `main` مرج شده‌اند اما **استقرار پروداکشن به‌طور مستقل راستی‌آزمایی نشده است** (`production deployment not independently verified`)؛ شواهد خصوصی synthetic staging به‌صورت جداگانه نگهداری می‌شوند و فراتر از شواهد موجود در مخزن، ادعایی درباره وجود یا نبود آن‌ها مطرح نمی‌شود.
* **دستاوردهای مرج‌شده روی `main` و شواهد تاریخی تست (از `1929484f` تا `9c1aac3b`):**
  - معماری رفتاری دو لایه در `SOUL.md` به‌عنوان **آرتیفکت بستهٔ محلی `main` فقط** (نه در tarball منتشرشده `v0.2.6` در رجیستری npm)، Loader امن، personalization محلی محدود به `SOUL.local.json` (`SOUL.local.md` پشتیبانی نمی‌شود)، تست‌های ایزوله‌سازی و کارت دموی سه‌زبانه؛ قراردادهای `requires_approval: true` و `BOOT.md` حفظ شده‌اند (`c88cd20`، `eaa3e0a`، `c9310ec`، `62f707d` — شواهد تاریخی: ۳۱ فایل تست با ۱ skipped و ۱۶۵ تست با ۲ skipped).
  - `MEGAMAN_CLI_FLAVOR=1` فقط footerهای تک‌خطی human-readable در handoff create، doctor pre-commit/pre-exit و متن approval ابزار sync را فعال می‌کند؛ JSON، schema، exit code و `requires_approval: true` تغییری نکرده‌اند.
  - استاندارد سه‌لایه مهندسی کانتکست برای هارنس‌های بیرونی (`Claude Code`, `DeepSeek Harness`, `OpenAI Codex`, `OpenCode`, `Cursor`) در `BOOT.md` و هم‌راستاسازی `AGENT_STYLE.md`.
  - سخت‌سازی مهار workspace و جلوگیری از symlink escape در `TelemetryEventBus`، rule sync، `read_megaman_doc`، فایل API در WebUI و RAG stores (`2cf5701` تا `f1cd417`).
  - زنجیره سخت‌سازی `sync_megaman_branch` (PR #27 تا #30 و پروفایل محافظه‌کارانه `a9cee96`): preflight کلیدهای محلی Git (۱۸۰ pass / ۲ known elevation-path skips)، fail-closed شدن AC-19/AC-20 روی اسکریپت ریشه (۱۸۲ pass / ۰ skips)، ایزوله‌سازی config سراسری/محیطی با فایل خالی خصوصی به‌جای مسیر null-device ویندوز که در اجرای اول CI ویندوز در ۱۰ تست sync با `E_INTERNAL` شکست خورده بود (۱۸۵ pass / ۰ skips در ۳۴ فایل)، و محدودسازی به مخزن استاندارد، شاخه هم‌نام، origin معتبر و fast-forward-only.
  - CodeGraph Phase 1 MVP (`8d8c3a0` تا `976b783`): افزودن ابزارهای فقط‌خواندنی `codegraph_lookup` و `codegraph_blast_radius` (مجموع ۱۱ ابزار stdio در `main`؛ غیرموجود در npm `v0.2.6`).
  - Phase 2A HTTP/SSE فقط‌خواندنی (۶ ابزار) و ایزوله‌سازی مرز workspace + آماده‌سازی ایمپورت دستی synthetic در Gerdoo (`7bd7088`، `4659ed0` تا `67d25ac`) — مرج‌شده در کد؛ استقرار پروداکشن به‌طور مستقل راستی‌آزمایی نشده است.
  - **PR #38 (`MM-STITCH-PILOT-01`، `38a8458` و `dc1caaa`):** مهار canonical مسیر در `saveCheckpoint` (`src/handoff/checkpoint-store.ts`) با اعتبارسنجی `.megaman` و `.megaman/sessions`، باز کردن انحصاری (`O_WRONLY | O_CREAT | O_EXCL` + `O_NOFOLLOW ?? 0`) و پاک‌سازی در `finally` (۴۳ فایل / ۲۶۵ تست pass، ۰ skips).
  - **PR #39 (`427753b`) و PR #40 (`9c1aac3`):** غیرفعال‌سازی گزینه‌های اجرایی Git و اعمال پروفایل محافظه‌کارانه فقط‌خواندنی در `src/handoff/git-collector.ts` همراه با preflight کانفیگ محلی و حذف بازرسی submodule (۴۴ فایل / ۲۷۱ تست pass، ۰ skips).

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

## ۳. نقشه راه پیشنهادی و صف تسک‌ها (`P0-01` تا `P1-03` + مسیر مستقل Phase 2A)

این جدول هفت شناسهٔ تثبیت‌شدهٔ نقشه راه (`P0-01` تا `P0-04` و `P1-01` تا `P1-03`) را با معنای دقیق آن‌ها حفظ می‌کند و اعتبارسنجی Gerdoo را به‌عنوان یک مسیر مستقل Phase 2A جدا نگه می‌دارد (بدون تغییر معنای شناسه‌های قبلی و بدون ساخت شماره Issue فرضی):

| ID | عنوان تسک | وضعیت | وابستگی‌ها | معیار پذیرش (Acceptance Criteria) |
|---|---|---|---|---|
| **P0-01** | خط پایه تاریخی Windows / راستی‌آزمایی‌نشده بودن runtime فعلی Windows (بدون تغییر Windows) | **Baseline Recorded / Unverified** | — | حفظ رکورد تاریخی baseline ویندوز و ثبت صریح اینکه runtime فعلی ویندوز بیرون از CI به‌طور مستقل راستی‌آزمایی نشده است؛ بدون ایجاد تغییر کدی در مسیر ویندوز در این گام. |
| **P0-02** | مشاهده دقیق CI / Security / Pages روی `main` | **Observed (`9c1aac3b`)** | — | ثبت دقیق شواهد سبز بودن CI (`51217505802` روی Ubuntu + Windows)، Security (`51217505662`) و GitHub Pages (`51217505683`) روی کمیت دقیق `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f`. |
| **P0-03** | هم‌ترازی اسناد (`MM-STITCH-P0-03-RECONCILE`) | **In Progress** (Draft PR #41) | `P0-02` | تغییر صرفاً در ۴ فایل `.md` مجاز (`PROJECT_STATUS.md`، `PROJECT_STATE.md`، `HANDOVER_SYSTEM_TRANSFER.md`، `CHANGELOG.md`)؛ تفکیک دقیق npm registry `v0.2.6` (۹ ابزار) از پیکربندی محلی `main` `v0.2.6` (۱۱ ابزار stdio / ۶ ابزار HTTP)؛ حفظ شواهد تاریخی، ریسک‌ها و ۷ شناسه نقشه راه؛ عبور `npm run build`، `npm test`، `npm run sync:meta:check` و `git diff --check`. |
| **P0-04** | تعیین تکلیف امنیتی مرز اعتماد Git و ریسک‌های باقی‌مانده | **Open / Partial Evidence Merged** | `P0-02`, `P0-03` | ثبت تصمیم امنیتی مالک/بازبین با استناد به شواهد مرج‌شده PR #38، PR #39 و PR #40 همراه با تعیین تکلیف موارد باز شامل مهار خواندن checkpoint (`checkpoint read containment`)، محدودسازی نرخ پیش از احراز هویت HTTP (`pre-auth HTTP rate limiting`)، سازگاری پروفایل محافظه‌کارانه Git و raceهای باقی‌مانده (parent TOCTOU و تغییر هم‌زمان config). |
| **P1-01** | آمادگی runtime و بازیابی Windows | **Deferred** | `P0-01`, `P0-04` | اجرای راستی‌آزمایی واقعی runtime و بازیابی روی میزبان Windows و ثبت شواهد سازگاری پس از رفع اولویت‌های P0 (در حال حاضر به تعویق افتاده است). |
| **P1-02** | آمادگی انتشار بسته، تعیین محدوده کاندید `0.3.0`، smoke test کاندید Windows و سخت‌سازی ورک‌فلو انتشار | **Proposed** | `P0-03`, `P0-04`, `P1-01` | تعیین محدوده رسمی کاندید `0.3.0` با تایید مالک، بررسی ۱ advisory با شدت low، عبور smoke test کاندید روی Windows و Ubuntu، سخت‌سازی ورک‌فلو انتشار و همگام‌سازی `CHANGELOG.md` و `sync:meta` پیش از هرگونه انتشار روی npm. |
| **P1-03** | بازیابی و حذف تکرار پایدار شواهد فقط‌خواندنی (Durable read-only evidence recovery/deduplication) | **Proposed** | `P0-03`, `P0-04` | مکانیک synthetic نمایش داده شده است اما daemon عملیاتی هنوز پیاده‌سازی نشده؛ طراحی و پیاده‌سازی تاییدشده daemon عملیاتی بازیابی/deduplication شواهد فقط‌خواندنی با تست‌های پایداری و بدون نقض مرزهای امنیتی. |
| **Phase 2A Deployment / Gerdoo Validation** *(مسیر مستقل، جدا از `P0-01`..`P1-03`)* | اعتبارسنجی استقرار Phase 2A HTTP/SSE در Gerdoo | **Proposed (Separate Track)** | `P0-03`, `P0-04` | اعتبارسنجی مستقل استقرار Phase 2A HTTP/SSE طبق `docs/REMOTE_MCP.md` با مجوز صریح مالک، تزریق `MEGAMAN_AUTH_TOKEN` به‌صورت secret میزبان، تایید `/healthz`، smoke test ۶ ابزار فقط‌خواندنی و پایداری volume مجزای SQLite (استقرار پروداکشن در حال حاضر به‌طور مستقل راستی‌آزمایی نشده است). |

### مسیرهای باز درخواستی مالک (Open Owner Tracks — بدون ادعای انتشار تاییدنشده)
- **Landing UX:** درخواست باز مالک برای بهبود تجربه کاربری صفحه فرود (`docs/`).
- **Prospective `0.3.0`:** درخواست باز مالک برای بررسی و برنامه‌ریزی نسخه احتمالی `0.3.0` (در چارچوب `P1-02`؛ هیچ انتشار یا تگ جدیدی انجام نشده است).

---

## ۴. ریسک‌های باقی‌مانده، محدودیت‌های سازگاری و گاردریل‌های عملیاتی (Remaining Risks & Guardrails)

- **دفاع لایه‌ای، نه سندباکس سیستم‌عامل:** `O_NOFOLLOW` در POSIX فقط مولفه پایانی مسیر را محافظت می‌کند (و در Windows در دسترس نیست، fallback به `0`)؛ جایگزینی هم‌زمان پوشه والد توسط یک پردازش محلی (**parent TOCTOU race**) خارج از این گارد باقی می‌ماند.
- **مرزهای Git sync و `git-collector` و ریسک‌های سازگاری:** پروفایل محافظه‌کارانه به‌عمد تنظیمات محلی غیراستاندارد، انتخاب‌گرهای ارث‌برده‌شده مخزن/SSH، **worktreeهای لینک‌شده**، **global credential helpers**، **URL rewrites**، **فیلترهای LFS و checkout**، **تنظیمات line endings** و **`safe.directory`** را رد و **بازرسی submodule** را حذف می‌کند؛ همچنین direct source pull ممکن است remote-tracking refها را به‌روزرسانی نکند. برای این موارد باید از Git دستی بازبینی‌شده استفاده کرد. اصالت origin/SSH، قفل روی commit/tip دقیق تاییدشده، اعتماد به فایل‌های اجرایی/سیستم‌فایل میزبان و تغییر هم‌زمان فایل config خارج از این گارد است. (پیشینه سازگاری Windows: پیاده‌سازی اولیه null-device در PR #30 باعث شکست ۱۰ تست sync روی CI ویندوز با `E_INTERNAL` شد و با فایل خالی خصوصی جایگزین گردید.)
- **موارد باز امنیتی تحت `P0-04`:** مهار خواندن checkpoint (`checkpoint read containment`)، محدودسازی نرخ پیش از احراز هویت HTTP (`pre-auth HTTP rate limiting`) و raceهای باقی‌مانده همچنان نیازمند تعیین تکلیف امنیتی هستند.
- **مرزهای HTTP/SSE و Gerdoo:** مدل تک‌فضای‌کاری است (multi-tenant نیست و همه دارندگان توکن به یک workspace دسترسی دارند). حالت `--http` قدیمی احراز هویت اپلیکیشنی ندارد؛ حالت Phase 2A نیازمند `MEGAMAN_AUTH_TOKEN`، TLS در لبه و volume مجزای SQLite است. اسکنرهای secret و prompt-injection هیوریستیک هستند و جایگزین بازبینی دستی نیستند. استقرار پروداکشن به‌طور مستقل راستی‌آزمایی نشده است.
- **قانون عملیاتی بدون استثنا:** هیچ merge، release، publish، deploy یا اجرای واقعی `sync_megaman_branch` بدون مجوز صریح مالک مخزن انجام نشود.
