# SECURITY.md
> سیاست امنیتی و رویه گزارش آسیب‌پذیری پروژه **Megaman MCP** (`@amirreza4710/megaman-mcp`)
> نسخه: `0.3.0` | مالک: `amirreza4710`
> تاریخ بازبینی: `2026-12-04` | بازبینی بعدی: `2027-03-04`
> مرتبط: [`THREAT_MODEL.md`](./THREAT_MODEL.md) · [`SECURITY_ABUSE_CASES.md`](./SECURITY_ABUSE_CASES.md)

---

## 🛡️ تعهد امنیتی و تضمین Local-First

پروژه **Megaman MCP** بر پایه معماری **۱۰۰٪ محلی و بدون تله‌متری (Local-First, Zero-Telemetry)** طراحی شده است:
- هیچ‌یک از اسناد، ایندکس‌های RAG، یا داده‌های نشست شما به سرورهای خارجی ارسال نمی‌شود.
- رابط وب محلی (`megaman ui`) منحصراً روی `127.0.0.1` اجرا می‌شود و از هیچ CDN یا اسکریپت خارجی استفاده نمی‌کند.
- خطاهای MCP با JSON ساخت‌یافته شامل `error.code`، `error.message` و `error.retryable` برگردانده می‌شوند؛ جزئیات داخلی خطاهای ناشناخته افشا نمی‌شود.

### تصمیم Prompt Injection: `fail-closed`

برای محتوای model-facing در `read_megaman_doc` و `search_knowledge`، سیاست رسمی **fail-closed** است، نه warning-only. با تشخیص الگو، محتوا به مدل برگردانده نمی‌شود و خطای ساخت‌یافته `E_PROMPT_INJECTION` تولید می‌شود. warning به‌تنهایی کافی نیست، چون chunk مشکوک همچنان می‌تواند وارد context مدل شود؛ بررسی scanner نیز دفاع تکمیلی است و جایگزین بررسی منبع سند نیست.

### Approval برای `sync_megaman_branch`

ابزار `sync_megaman_branch` یک عملیات تغییردهندهٔ Git است و در `mcp-manifest.json` با `requires_approval: true` علامت‌گذاری شده است. قرارداد اجرایی آن چنین است:

1. میزبان مقدار `requires_approval` را بخواند و قبل از هر فراخوانی، اقدام دقیق (اجرای `git pull` روی branch مشخص) را به کاربر نشان دهد.
2. فقط پس از تأیید صریح همان invocation، همان `branchName` را به ابزار ارسال کند؛ approval دائمی یا ضمنی معتبر نیست.
3. در صورت رد یا نبود تأیید، میزبان نباید tool call ارسال کند. Megaman approval را جعل، استنباط یا دور نمی‌زند و فیلد `approved` را به‌عنوان جایگزین پروتکل نمی‌پذیرد.

نام branch همچنان در سرور whitelist و بدون shell interpolation اعتبارسنجی می‌شود؛ بنابراین approval میزبان جایگزین کنترل‌های امنیتی سرور نیست.

---

## 📢 ۱. نسخه‌های پشتیبانی‌شده (Supported Versions)

| نسخه | پشتیبانی امنیتی | توضیح |
|------|------------------|-------|
| `0.2.x` | ✅ فعال | نسخه جاری پایدار؛ دریافت وصله‌های امنیتی |
| `< 0.2.0` | ❌ پایان‌یافته | ارتقا به `0.2.1` یا بالاتر توصیه می‌شود |

---

## 🚨 ۲. گزارش آسیب‌پذیری (Vulnerability Disclosure)

لطفاً آسیب‌پذیری‌های امنیتی را **به‌صورت خصوصی** از طریق **GitHub Security Advisory** در مخزن رسمی گزارش دهید:

🔗 [`https://github.com/amirreza4710/megaman/security/advisories/new`](https://github.com/amirreza4710/megaman/security/advisories/new)

### زمان‌بندی پاسخ‌گویی (SLA)
- **تأیید دریافت گزارش:** حداکثر تا ۴۸ ساعت
- **ارزیابی اولیه و تعیین شدت:** حداکثر تا ۵ روز کاری
- **انتشار وصله امنیتی:** متناسب با شدت آسیب‌پذیری و هماهنگی با گزارش‌دهنده پیش از افشای عمومی

### موارد مورد نیاز در گزارش
- نسخه تحت تأثیر (مثلاً `@amirreza4710/megaman-mcp@0.2.1`)
- شناسه تهدید مرتبط در `THREAT_MODEL.md` (در صورت وجود)
- گام‌های بازتولید (PoC) و تأثیر احتمالی

---

## 🔐 ۳. تأیید اصالت پکیج npm (OIDC Provenance Verification)

تمام نسخه‌های منتشرشده `@amirreza4710/megaman-mcp` از طریق **GitHub Actions** با **npm OIDC Provenance** امضا می‌شوند. برای تأیید اصالت پکیج نصب‌شده می‌توانید دستور زیر را اجرا کنید:

```bash
npm audit signatures
```
