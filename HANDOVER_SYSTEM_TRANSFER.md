# HANDOVER_SYSTEM_TRANSFER.md — انتقال کانتکست به سیستم بعدی
**معمار سیستم و ارکستراتور کلان:** امیررضا احمدی‌نژاد («مهندس جان» / Megaman)  
**تاریخ و ساعت ثبت سند:** ۲۹ نوامبر ۲۰۲۶ — ساعت ۰۱:۱۸  
**وضعیت سیستمی:** ثبت رسمی **استاندارد سه‌لایه مهندسی کانتکست هارنس‌های بیرونی (`3-Layer Context Engineering Standard`: `Static Cached Prefix` + `Append-Only Session Log` + `Anti-Bloat`)** در اسناد هسته مگامن (`BOOT.md`، `AGENT_STYLE.md`)، قوانین سراسری (`GEMINI.md`، `.codex/AGENTS.md`، `.config/opencode/AGENTS.md`) و پلاگین `megaman`؛ همگام‌سازی محلی و ابری در پوشه **«مگامن»** گوگل درایو انجام شد

---

## ۱. خلاصه آخرین وضعیت مخازن (Repositories Exact State)

### الف) هسته مرکزی مگامن (`mega-records-core` و هارنس‌های سراسری):
* **مسیر محلی:** `C:\Users\amirr\.gemini\antigravity\scratch\mega-records-core`
* **پوشه گوگل درایو:** **«مگامن»** (`1bSd7ff5eGXZjje4kBRrEVpDGYiXHWiEz`)
* **دستاورد اخیر (۲۹ نوامبر ۲۰۲۶):**
  - افزودن **لایه ۴: استاندارد سه‌لایه مهندسی کانتکست برای هارنس‌های بیرونی (`Claude Code`, `DeepSeek Harness`, `OpenAI Codex`, `OpenCode`, `Cursor`)** به `BOOT.md` همراه با قالب استاندارد `Role & Context` (با جداسازی استک جزیره‌ها و بهینه‌سازی `Prompt Cache Hit` + `Append-Only Session Log`).
  - هم‌راستاسازی `AGENT_STYLE.md` (درج `بند مکمل ۴` و `قانون ۶`)، افزودن رکن ۸ به `~/.gemini/GEMINI.md`، `~/.codex/AGENTS.md`، `~/.config/opencode/AGENTS.md`، پلاگین `megaman` (`MEGAMAN.md` و `server.mjs`) و همگام‌سازی ابری به Google Drive.

### ب) مخزن جزیره فروشیار (`forooshyar`):
* **آدرس مخزن:** `https://github.com/amirreza4710/forooshyar`
* **شاخه فعال:** `pr-85-phase-a1` / `main` (تغییرات ثبت‌نشده در انتظار دستور `git commit` مهندس جان)
* **وضعیت دقیق پس از آخرین مأموریت و وقفه سهمیه `Teamwork Run` (`7c63aae2...`):**
  - **موج ۱ و ۲ (`A2.5` + `A3`) و `ADR-012`:** در جلسه قبل پیاده‌سازی و با ۲۵۰ تست سبز تایید شده بودند؛ در اجرای `Teamwork Run` بعدی:
    - **`M5` (تصمیم‌سازی تحویل و وصول `E`/`F`):** با حکم `APPROVE` و ۱۰ پرسش باز در `M5_DECISION_PACKAGE.md` آماده تصمیم‌گیری مهندس جان است.
    - **`M1` (ایمن‌سازی ویزیت‌ها `A` + تبدیل `users.test.ts` به PG واقعی):** تغییرات توسط ورکر/حسابرس راند ۳ (`CLEAN`) گزارش شدند (نیازمند تکمیل ثبت بازبین پس از بازگشت سهمیه).
    - **`M4` (گردش‌کار `agent-microtask-gate.yml`):** ویرایش راند ۳ انجام شد ولی هنوز بازبینی نهایی نشده است.
    - **`M2` (`B`: هم‌زمانی سقف اعتبار سفارش)، `M3` (`C`: اهداف فروش) و `M6` (تست سرتاسری و همگام‌سازی نهایی مخزن `forooshyar`):** ناتمام به‌علت محدودیت سهمیه `429` و در صف تکمیل.
* **دستاورد‌های مستقر و تست‌شده قبلی:**
  1. **Wave 1 (`Phase A2.5`) & Wave 2 (`Phase A3`) Backend + `ADR-012`:**
     - ارتقای اسکیمای Drizzle (`unitsPerPack`, `costPrice`, `minStock`, `zone`, `latitude`, `longitude`, `assignedZone`, `subtotal`, `discount`, `paymentMethod`, `notes`) و ایجاد جداول جدید `collectionsTable` و `deliveriesTable` با اعمال روی دیتابیس پستگرس کانتینری Kiri.
     - پیاده‌سازی روت‌های `orders.ts` (تخفیف، اشانتیون `isBonus`، بازگشت خودکار موجودی در لغو/حذف از طریق `lib/inventory.ts`، مسدودسازی چک برگشتی، تطبیق اجباری مشتری سفارش و ویزیت، ایزولاسیون ویزیتور)، `visits.ts` (ایزولاسیون خواندن و ویرایش در تراکنش اتمیک)، `customers.ts` (فیلتر منطقه و قفل نقش مدیر/مالی برای `creditLimit` و `balance`) و `dashboard.ts` (سود ناخالص، سفارش در انتظار، کسری موجودی، چک برگشتی با cache invalidation).
     - پیاده‌سازی ماژول‌های جدید `collections.ts` (وصولی نقد/کارت/چک صیادی + همگام‌سازی دفتر کل `syncCustomerBalance`), `deliveries.ts` (لیست بارگیری کارتن/عدد + تسویه اتمیک مرجوعی جزئی با `restock` انتخابی), `commissions.ts` (پورسانت پلکانی ۲٪/۳٪ صرفاً روی وصولی تسویه‌شده) و `alerts.ts` (۴ دسته هشدار عملیاتی زنده).
     - تنظیم `orval.config.ts` روی `query.version: 5`، همگام‌سازی کامل `demo-mock.ts` و عبور کامل از تمامی گیت‌ها (**۲۵۰ تست سبز در ۴۱ فایل:** ۱۸۰ در `api-server`، ۳۵ در `nadraan`، ۲۱ در `api-zod`، ۱۴ در `api-client-react` و `0` خطای تایپ‌چک).
  2. **A2-TASK-07 (Sales Targets Infrastructure TAR-F01..F02):**
     - طراحی و اعمال اسکیمای جدول `targetsTable` با سهمیه‌های ریالی و مقداری، بازه‌های زمانی و فیلدهای وضعیت.
     - تعریف قراردادهای OpenAPI، ولیدیشن Zod و هوک‌های کلاینت React Query.
     - پیاده‌سازی روت‌های Express با محاسبه ایمن دستاورد زنده بر پایه سفارش‌های ثبت‌شده در دوره هدف، ایمنی تقسیم بر صفر، کنترل دسترسی سطوح سازمانی (RBAC) و لاگ ممیزی.
     - ۷ تست یکپارچه‌سازی اختصاصی در `targets.test.ts` (۱۰۰٪ سبز).
  2. **TASK-004-PRE (Merit-Based Model Selector Contract):**
     - طراحی اسکیماهای Zod (`DiscoveredModelSchema`, `HydraModelSelectionRequestSchema`, `HydraModelDispatchPlanSchema`, `MeritFeedbackEventSchema`) در `@workspace/api-zod`.
     - تابع خالص `selectHydraModels` با فرمول شایستگی `(0.6 * prior + 0.4 * empirical) - lambda * costIndex`.
     - انتخاب پویا برای Orchestrator (میانگین وزنی ۷۰٪ معماری و ۳۰٪ کانتکست).
     - الزام ریویوی میان‌خانواده‌ای برای L2/L3 با fallback خودکار و گاردریل Zod superRefine.
     - نگاشت به نقش‌های سنا با قفل `HYDRA_MAX_DEBATE_ROUNDS = 2` و ۲۱ تست واحد پاس‌شده.
  3. **Phase A2 Visits Core & Orders-Credit Link (A2-TASK-01..03, 06):**
     - ایجاد جدول `visitsTable` با مختصات GPS، کد دترمینستیک و کلید خارجی `order.visitId` در Drizzle ORM.
     - افزودن قراردادهای OpenAPI در `openapi.yaml` و تولید کلاینت React Query.
     - روت‌های ۵ گانه Express با لاگ ممیزی (`audit_logs`) و ۵ تست یکپارچه‌سازی پاس‌شده.
     - اعتبارسنجی سقف اعتبار مشتری (`creditLimit` / `ORD-F02`) و پیوند خودکار سفارش به ویزیت (`ORD-F01`) با ۱۲ تست پاس‌شده در `orders.test.ts`.
  4. **Phase A1 Hardening & Codex P2 Findings Resolution:**
     - صدور اتمیک توکن و ردیف لاگ ممیزی هنگام لاگین در تراکنش واحد Drizzle (`db.transaction`).
     - تدقیق معیار پذیرش `SET-F02` در `A1-Acceptance-Criteria.md` به واحد پول تومان و ثبت قالب‌های داینامیک تاریخ به عنوان کاندیدای پس از کمینه محصول (`POST_MVP_CANDIDATE`).
  5. **سلامت فنی، کانتینر Kiri و تست‌ها:**
     - موتور کانتینری Kiri فعال و پایگاه‌داده PostgreSQL به صورت کانتینری اجرا شده است.
     - تایپ‌چک سراسری با ۰ خطا در هر ۸ پکیج مونو‌ریپو.
     - ۲۰۱ تست واحد و یکپارچه‌سازی سبز (۱۷۰ در `api-server`، ۳۱ در `lib/`).

### ب) هسته مگامن (`mega-records-core`):
* **مسیر محلی:** `C:\Users\amirr\.gemini\antigravity\scratch\mega-records-core`
* **پوشه گوگل درایو:** **«مگامن»** (`1bSd7ff5eGXZjje4kBRrEVpDGYiXHWiEz`)
* **سند ورودی مرکزی:** `BOOT.md`
* **اسناد ۶ گانه همگام‌شده:** `BOOT.md`, `MEGA_RECORDS.md`, `AGENT_STYLE.md`, `VISUAL_MATRIX.md`, `ISLAND_TEMPLATE.md`, `HANDOVER_SYSTEM_TRANSFER.md`

---

## ۲. دستورالعمل آماده برای راه‌اندازی در سیستم بعدی (Next Machine Quick-Start)

در صورتی که روی کامپیوتر یا سیستم جدیدی کار را ادامه می‌دهید، این دستورات را به ترتیب در ترمینال اجرا کنید:

```powershell
# ۱. دریافت آخرین نسخه مخزن فروشیار با تمامی دستاوردهای ادغام‌شده
git clone https://github.com/amirreza4710/forooshyar.git
cd forooshyar
git checkout main
git pull origin main

# ۲. نصب وابستگی‌ها و اطمینان از سلامت محیط
pnpm install
pnpm run typecheck
pnpm run test:libs
pnpm run build
```

---

## ۳. نقشه راه و تسک‌های بعدی در صف اجرا (Next Roadmap Tasks)

با توجه به فریز شدن رسمی فاز A1، سیستم آماده انتخاب یکی از دو مسیر زیر است:

### مسیر اول: ورود به فاز A2 (هسته فروش و عملیات میدانی - Sales & Field Core)
* **فیچرها:**
  - `VIS-F01..F03`: سیستم ویزیت میدانی مویرگی، چک‌این ویزیتور در لوکیشن مشتری، ثبت فرم ویزیت و یادداشت‌های میدانی.
  - `ORD-F01..F03`: ایجاد سفارش در حین ویزیت، پیوند مستقیم شناسه ویزیت به سفارش، و اعتبارسنجی سقف اعتبار مشتری.
  - `TAR-F01..F02`: ثبت تارگت‌های مقداری و ریالی ویزیتورها و محاسبه بلادرنگ درصد تحقق هدف.

### مسیر دوم: پیاده‌سازی ران‌تایم پروتکل هیدرا (TASK-004: Hydra ACP Dispatcher & Senate Engine)
* **فیچرها:**
  - پیاده‌سازی سرویس ارکستراسیون در بک‌اند بر مبنای قراردادهای `@workspace/api-zod/hydra-acp`.
  - اجرای مناظره ۲ رانده سنا میان نقش‌های Strategist، Architect و Auditor.
  - صدور خودکار رسید اجرایی (`HydraExecutionReceipt`) برای مصوبات بیزینس (تخفیف‌های خاص، افزایش اعتبار، لغو سفارش).
