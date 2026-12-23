# HANDOVER_SYSTEM_TRANSFER.md — انتقال کانتکست به سیستم بعدی
**معمار سیستم و ارکستراتور کلان:** `<نام معمار>` («مهندس جان» / Megaman)  
**تاریخ و ساعت ثبت سند:** `<تاریخ>`  
**وضعیت سیستمی:** `v0.2.6 baseline — Immutable SOUL narrative/demo audit complete; build and tests passing`

---

## ۱. خلاصه آخرین وضعیت مخازن (Repositories Exact State)

### الف) هسته مرکزی مگامن (`mega-records-core` و هارنس‌های سراسری):
* **مسیر محلی:** `<مسیر محلی هسته مرکزی>`
* **پوشه گوگل درایو:** **«مگامن»** (`<Google Drive Folder ID>`)
* **دستاورد اخیر:**
  - معماری رفتاری دو لایه در `SOUL.md` با منبع رسمی immutable در بسته، Loader امن، personalization محلی محدود به `SOUL.local.json`، تست‌های گارد و کارت دموی سه‌زبانه اضافه شد؛ قراردادهای approval و canonical `BOOT.md` حفظ شدند.
  - audit روایت و demo تکمیل شد: `SOUL.local.md` به‌صراحت unsupported است؛ Variable Weapon System، مقیاس Megabit → Megabyte → Megarecords، قلاب‌های spoiler-free مثلث فرهنگی، token-budget فعال‌زبان و چهار کارت responsive سه‌زبانه به اسناد و landing page اضافه شدند.
  - `MEGAMAN_CLI_FLAVOR=1` فقط footerهای تک‌خطی human-readable در handoff create، doctor pre-commit/pre-exit و متن approval ابزار sync را فعال می‌کند؛ JSON، schema، exit code و `requires_approval: true` تغییری نکرده‌اند.
  - استاندارد سه‌لایه مهندسی کانتکست برای هارنس‌های بیرونی (`Claude Code`, `DeepSeek Harness`, `OpenAI Codex`, `OpenCode`, `Cursor`) در `BOOT.md` همراه با قالب استاندارد `Role & Context` (با جداسازی استک جزیره‌ها و بهینه‌سازی `Prompt Cache Hit` + `Append-Only Session Log`).
  - هم‌راستاسازی `AGENT_STYLE.md` و پیکربندی هارنس‌های سراسری.

### ب) جزیره نمونه (`<project name>`):
* **آدرس مخزن:** `<repo url>`
* **شاخه فعال:** `<branch>`
* **وضعیت:** `<status>` — وضعیت زنده هر جزیره فقط در `BOOT.md` و `HANDOVER_SYSTEM_TRANSFER.md` همان پروژه نگهداری می‌شود، نه در مخزن عمومی مگامن.

### ج) هسته مگامن (`mega-records-core`):
* **مسیر محلی:** `<مسیر محلی هسته مرکزی>`
* **پوشه گوگل درایو:** **«مگامن»** (`<Google Drive Folder ID>`)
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
npm install
npm run build
npm test
```

---

## ۳. نقشه راه و تسک‌های بعدی در صف اجرا (Next Roadmap Tasks)

### مسیر اول: `<نام مسیر یا فاز اول>`
* **اهداف:**
  - `<هدف ۱>`: `<توضیح کوتاه با placeholder>`
  - `<هدف ۲>`: `<توضیح کوتاه با placeholder>`

### مسیر دوم: `<نام مسیر یا فاز دوم>`
* **اهداف:**
  - `<هدف ۱>`: `<توضیح کوتاه با placeholder>`
  - `<هدف ۲>`: `<توضیح کوتاه با placeholder>`

## PR 27 follow-up (local candidate)

Status: validated benign filter gap on merged main; candidate blocks local configuration before pull.
Open gap: review compatibility and full trust boundary, including global settings, SSH and concurrent config changes; no push or merge.
Next: review the local candidate before opening a PR; cloud build, full suite (180 pass / 2 known skips), and metadata passed. Windows CI still required.

## AC-19/AC-20 local handoff — 2026-12-21

Status: candidate on base `25f7f01`; all 182 cloud Linux tests passed, with no skips.
Open gap: independent CI for this local test-only candidate, including Windows.
Next: review separately from Autopilot and any further Git sync trust-boundary work; no push or merge until approved.

## P0-04 local security handoff — 2026-12-21

Status: two benign fixture regressions reproduced inherited global and config-env
filters on merged #29; targeted mitigation passes both and prior sync tests.
Open gap: review the intentional global-config compatibility trade-off, verify
Windows CI rerun (initial null-device implementation failed on Windows; regular empty config file replaces it), check actual host auth/LFS/checkout profile before adoption, and disposition origin/SSH and concurrent mutation trust boundaries. The added two-workspace test verifies the global file, parent env, manual Git config and unrelated workspace are unchanged.
Next: review the isolated candidate; no push, merge, real sync or release without
explicit approval. The separate roadmap documentation candidate is not included
in this branch.


**Phase 2A (local review)** — [Authenticated HTTP/SSE](docs/REMOTE_MCP.md) exposes four snapshot tools and two read-only graph queries. Default stdio retains all 11 tools. No deployment.

**HTTP workspace isolation (local review)** — The authenticated service pins the graph root at startup and rejects document directories outside it. Keep the SQLite volume separate. See [deployment guidance](docs/REMOTE_MCP.md).


## P0-04 conservative profile (isolated candidate)

Status: repository/SSH overrides, unsupported origins and destination-branch mismatches are rejected; approved synthetic local fast-forward remains available.
Open gap: independent Windows/Code Scanning, target-host compatibility, exact origin/tip approval binding and concurrent mutation.
Next: review the diff and evidence independently before push/merge; never run or retry real sync without explicit approval.

**Gerdoo import** — Build the private synthetic staging image from the root Dockerfile. AC-07 generates test credentials at runtime. See [manual setup](docs/REMOTE_MCP.md).

## Checkpoint-store save containment (MM-STITCH-PILOT-01 — Draft PR)

- Status: Draft PR candidate on base `67d25ac8efc3a7b3acadd76782f337a25a65131d`; `saveCheckpoint` in `src/handoff/checkpoint-store.ts` now validates `.megaman` and `.megaman/sessions` before creation and again before exclusive write, rejecting links, junctions, dangling links, and collisions with `E_PATH_FORBIDDEN`, and closing file handles / cleaning up partial files in `finally`.
- Verification: local Linux passed 3 handoff test files (23 tests, 0 skips), full suite (43 files / 265 tests, 0 skips), build, metadata sync check, `npm audit --audit-level=high`, and `git diff --check`.
- Open gap / residual risk: concurrent parent-directory replacement remains a residual TOCTOU race (`O_NOFOLLOW` only guards the final component on POSIX and is not a sandbox); independent Windows/Ubuntu CI and CodeQL code-scanning checks must pass before marking the Draft PR ready for review.
- Next: review the Draft PR after Windows/Ubuntu CI and CodeQL checks are green; do not merge, release, or run real sync without explicit approval.

## PR #39 independent review (local candidate, 2026-12-23)

Status: exact main 427753b; independent synthetic local and inherited clean
filter markers reproduced. A scoped candidate blocks these paths and tests
ordinary handoff/doctor behavior.
Open gap: independent review and Windows CI, compatibility of conservative
profile for nonstandard repos and concurrent config mutation.
Next: full suite 271/271, focused 29/29, build and metadata passed; preserve
patch and obtain independent/owner security review before any external change;
no live sync, publish, or deployment.
