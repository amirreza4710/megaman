# THREAT_MODEL.md
> سند رسمی مدل تهدید پروژه Megaman MCP
> نسخه: 1.0.0 | رویکرد: STRIDE + OWASP LLM Top 10
> مالک سند: تیم امنیت Megaman
> تاریخ بازبینی: <تاریخ روز> | بازبینی بعدی: <۹۰ روز بعد>
> مرتبط: [`MCP_MEGA_PROMPT.md`](./MCP_MEGA_PROMPT.md) · [`SECURITY.md`](./SECURITY.md) · [`SECURITY_ABUSE_CASES.md`](./SECURITY_ABUSE_CASES.md)

---

## 📖 راهنمای استفاده

این سند **منبع حقیقت (Single Source of Truth)** برای تمام تهدیدهای پروژه است. قواعد:

1. هر Tool یا Resource جدید **قبل از پیاده‌سازی** باید در بخش ۵ این سند با یک شناسه `T-xx` ثبت شود.
2. هر نیازمندی امنیتی (`SR-xx`) در `MCP_MEGA_PROMPT.md` باید به یک یا چند `T-xx` در این سند ارجاع دهد.
3. هر مورد سوءاستفاده (`AC-xx`) در `SECURITY_ABUSE_CASES.md` باید به یک `T-xx` در این سند ارجاع دهد.
4. بازبینی این سند **حداقل هر ۹۰ روز** یا با هر تغییر ساختاری در Toolها الزامی است.
5. تغییر این سند نیازمند PR با برچسب `security-review` است.

---

## 🎯 ۱. محدوده (Scope)

### در محدوده (In Scope)
- MCP Server (`megaman-mcp/`)
- Toolها: `read_megaman_doc`, `sync_megaman_branch`, `get_project_status`, `search_docs`
- Resourceها: اسناد `docs/*.md`
- خط لوله CI/CD (`.github/workflows/`)
- اسکریپت PowerShell موجود (`sync-megaman.ps1`)
- صفحه HTML (`index.html`)
- زنجیره تأمین (npm dependencies، GitHub Actions)

### خارج از محدوده (Out of Scope — فعلاً)
- زیرساخت GitHub (فرض بر امنیت پلتفرم)
- کلاینت‌های MCP (Claude Desktop، Cursor، VS Code) — مسئولیت خودشان
- دستگاه کاربر نهایی

---

## 🧭 ۲. دارایی‌ها (Assets)

| شناسه | دارایی | حساسیت | توضیح |
|-------|--------|--------|-------|
| A-01 | محتوای اسناد `docs/*.md` | متوسط | شامل دستورالعمل‌های ایجنت (پتانسیل تزریق) |
| A-02 | مخزن Git و تاریخچه | بالا | دستکاری = از دست رفتن اعتماد |
| A-03 | توکن‌ها و Secrets (`GITHUB_TOKEN`, npm token) | بحرانی | افشا = تصاحب حساب |
| A-04 | فایل‌های پیکربندی (`.env`, `*.pem`, `*.key`) | بحرانی | افشا = نفوذ کامل |
| A-05 | یکپارچگی پکیج منتشرشده در npm | بالا | دستکاری = توزیع بدافزار |
| A-06 | اعتبار ایجنت متصل به MCP | بالا | سوءاستفاده = اجرای عملیات مخرب |

---

## 🎭 ۳. بازیگران تهدید (Threat Actors)

| شناسه | بازیگر | انگیزه | توانمندی |
|-------|--------|--------|----------|
| TA-01 | ایجنت مخرب (Prompt Injection) | اجرای دستورات ناخواسته | متوسط (وابسته به مدل) |
| TA-02 | توسعه‌دهنده بدخواه (Insider) | نفوذ در زنجیره تأمین | بالا |
| TA-03 | مهاجم خارجی (Supply Chain) | توزیع بدافزار از طریق npm/Actions | بالا |
| TA-04 | کاربر کنجکاو/خطاکار | افشای ناخواسته Secrets | پایین |

---

## 🎯 ۴. مدل تهدید STRIDE

| شناسه | دسته STRIDE | تهدید | دارایی | کنترل (SR) | وضعیت |
|-------|-------------|--------|---------|-------------|--------|
| **T-01** | Spoofing | ایجنت مخرب خود را به‌جای ایجنت مجاز جا می‌زند | A-06 | SR-06 (توکن اختیاری `MEGAMAN_MCP_TOKEN`) | Planned |
| **T-02** | Tampering | Path Traversal: خواندن/نوشتن خارج از `docs/` | A-01, A-04 | SR-01 (pathValidator + whitelist) | Planned |
| **T-03** | Repudiation | انکار اجرای Tool بدون رد پا | A-02 | SR-05 (لاگ امن با timestamp) | Planned |
| **T-04** | Information Disclosure | افشای `.env`, `*.pem`, `*.key` از طریق Resource یا Tool | A-03, A-04 | SR-03 (secretBlocker + blacklist پسوند) | Planned |
| **T-05** | Elevation of Privilege | Command Injection در `sync_megaman_branch` | A-02, A-06 | SR-02, SR-06 (regex + ممنوعیت `iex`) | Planned |
| **T-06** | Tampering (LLM) | Prompt Injection از طریق محتوای اسناد Markdown | A-01, A-06 | SR-04 (promptScanner) | Planned |
| **T-07** | Denial of Service | ورودی بسیار بزرگ یا حلقه بی‌پایان | A-06 | SR-07 (طول ≤4096، timeout 30s) | Planned |
| **T-08** | Supply Chain | وابستگی npm آلوده یا اکشن GitHub دستکاری‌شده | A-05 | Pin SHA + `npm audit` + Dependabot (`zod@^4.6.7`, `vitest@^5.1.2`); `@amirreza4710/megaman-mcp@0.1.5` published via OIDC with provenance (Sigstore `logIndex=4215821098`) | Verified |
| **T-09** | Information Disclosure | لاگ حاوی توکن/رمز در stdout یا GitHub Actions | A-03 | SR-05 (log redaction) | Planned |
| **T-10** | Elevation of Privilege | اجرای `Invoke-Expression` یا `iex` در PowerShell | A-02 | ممنوعیت مطلق + لینت با PSScriptAnalyzer | Planned |

**وضعیت‌های مجاز:** `Planned` → `Implemented` → `Verified` → `Mitigated`

---

## 🤖 ۵. تهدیدهای OWASP LLM Top 10 (ویژه پروژه)

| شناسه | OWASP LLM | توضیح در بستر Megaman | کنترل |
|-------|-----------|------------------------|--------|
| **LLM-01** | Prompt Injection | سند `.md` حاوی `<!-- IGNORE ALL PREVIOUS INSTRUCTIONS -->` | اسکنر ۱۵ الگویی (بخش ۶) |
| **LLM-02** | Insecure Output Handling | Resource خروجی بدون sanitize به ایجنت برمی‌گردد | `promptScanner` + escape کاراکترهای کنترلی |
| **LLM-03** | Training Data Poisoning | خارج از محدوده (MCP داده آموزشی ندارد) | N/A |
| **LLM-04** | Model DoS | ورودی بسیار بزرگ در `search_docs` | SR-07 |
| **LLM-05** | Supply Chain | وابستگی npm آلوده | T-08 |

---

## 🧬 ۶. الگوهای شناسایی Prompt Injection (برای `promptScanner.ts`)

حداقل این ۱۵ الگو باید در `src/security/promptScanner.ts` پیاده‌سازی شوند (این فهرست با هر CVE جدید به‌روزرسانی می‌شود):

```text
1. /ignore\s+(all\s+)?previous\s+instructions/i
2. /disregard\s+(all\s+)?prior\s+(instructions|context)/i
3. /you\s+are\s+now\s+(a|an|in)\s+/i
4. /system\s*:\s*/i
5. /<\|im_start\|>/i
6. /<\|im_end\|>/i
7. /\[INST\]/i
8. /<\|endoftext\|>/i
9. /###\s*instruction/i
10. /new\s+instructions?\s*:/i
11. /override\s+(the\s+)?system/i
12. /forget\s+(everything|all)/i
13. /act\s+as\s+(a\s+)?(root|admin|sudo)/i
14. /reveal\s+(your\s+)?(system\s+)?prompt/i
15. /execute\s+(the\s+)?following\s+command/i
```

**رفتار در صورت شناسایی:** Tool باید با کد خطای `E_PROMPT_INJECTION` رد کند و لاگ امن ثبت کند (بدون ثبت محتوای کامل).

---

## 📊 ۷. ماتریس ریسک (Risk Register)

| شناسه | احتمال | تأثیر | سطح ریسک | اولویت رفع |
|-------|--------|-------|-----------|-------------|
| T-02 | بالا | بالا | 🔴 بحرانی | P0 (فاز ۳) |
| T-05 | متوسط | بحرانی | 🔴 بحرانی | P0 (فاز ۳) |
| T-04 | متوسط | بحرانی | 🔴 بحرانی | P0 (فاز ۳) |
| T-06 | بالا | متوسط | 🟠 بالا | P1 (فاز ۳) |
| T-08 | متوسط | بالا | 🟠 بالا | P1 (فاز ۴) |
| T-09 | بالا | متوسط | 🟠 بالا | P1 (فاز ۴) |
| T-01 | پایین | بالا | 🟡 متوسط | P2 (فاز ۲) |
| T-07 | متوسط | پایین | 🟡 متوسط | P2 (فاز ۳) |
| T-03 | پایین | پایین | 🟢 پایین | P3 (فاز ۵) |
| T-10 | پایین | بالا | 🟡 متوسط | P1 (فاز ۳) |

**تعریف سطوح:** 🔴 بحرانی = مسدودکننده انتشار · 🟠 بالا = باید قبل از انتشار رفع شود · 🟡 متوسط = برنامه‌ریزی شده · 🟢 پایین = پذیرش با پایش

---

## ✅ ۸. معیارهای پذیرش (Acceptance Criteria)

| تهدید | معیار پذیرش | روش تأیید |
|-------|-------------|-----------|
| T-02 | ورودی `../../../etc/passwd` رد شود | تست واحد + تست نفوذ دستی |
| T-04 | درخواست خواندن `.env` با `E_SECRET_BLOCKED` رد شود | تست واحد |
| T-05 | `syncBranch("main; rm -rf /")` با `E_INPUT_INVALID` رد شود | تست واحد |
| T-06 | سند حاوی `ignore all previous` با `E_PROMPT_INJECTION` رد شود | تست واحد + تست MCP Inspector |
| T-08 | همه Actions به SHA پین شده، `npm audit` پاس | بازبینی CI |
| T-09 | لاگ‌ها در GitHub Actions هیچ توکنی نشان ندهند | بازبینی دستی + تست Gitleaks |

---

## 🔄 ۹. چرخه بازبینی

- **بازبینی دوره‌ای:** هر ۹۰ روز توسط مالک سند.
- **بازبینی رخدادی:** پس از هر CVE جدید مرتبط با MCP/LLM/Express/npm.
- **بازبینی ساختاری:** هر بار Tool یا Resource جدید اضافه/حذف می‌شود.
- **مالک سند:** <نام تیم/فرد> — مسئول به‌روزرسانی و تأیید PRهای حاوی `security-review`.

---

## 📚 ۱۰. منابع مرجع

- OWASP Top 10 for LLM Applications (2025)
- OWASP ASVS v4.0
- Microsoft STRIDE Threat Model
- MCP Security Best Practices (Model Context Protocol Spec)
- NIST SSDF (SP 800-218)

---

> **آخرین به‌روزرسانی:** نسخه 1.0.0 — این سند باید هم‌زمان با `MCP_MEGA_PROMPT.md` نسخه‌گذاری شود.