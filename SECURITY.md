# SECURITY.md
> سیاست امنیتی و رویه گزارش آسیب‌پذیری پروژه **Megaman MCP** (`@amirreza4710/megaman-mcp`)
> نسخه: `0.2.5` | مالک: `amirreza4710`
> تاریخ بازبینی: `2026-12-04` | بازبینی بعدی: `2027-03-04`
> مرتبط: [`THREAT_MODEL.md`](./THREAT_MODEL.md) · [`SECURITY_ABUSE_CASES.md`](./SECURITY_ABUSE_CASES.md)

---

## 🛡️ تعهد امنیتی و تضمین Local-First

پروژه **Megaman MCP** بر پایه معماری **۱۰۰٪ محلی و بدون تله‌متری (Local-First, Zero-Telemetry)** طراحی شده است:
- هیچ‌یک از اسناد، ایندکس‌های RAG، یا داده‌های نشست شما به سرورهای خارجی ارسال نمی‌شود.
- رابط وب محلی (`megaman ui`) منحصراً روی `127.0.0.1` اجرا می‌شود و از هیچ CDN یا اسکریپت خارجی استفاده نمی‌کند.
- خطاهای MCP با JSON ساخت‌یافته شامل `error.code`، `error.message` و `error.retryable` برگردانده می‌شوند؛ جزئیات داخلی خطاهای ناشناخته افشا نمی‌شود.

### Approval برای `sync_megaman_branch`

ابزار `sync_megaman_branch` یک عملیات تغییردهندهٔ Git است و در `mcp-manifest.json` با `requires_approval: true` علامت‌گذاری شده است. کلاینت یا orchestrator میزبان باید پیش از هر فراخوانی، تأیید صریح کاربر را بگیرد و سپس همان فراخوانی را اجرا کند؛ Megaman این approval را جعل یا دور نمی‌زند. نام branch همچنان در سرور whitelist و بدون shell interpolation اعتبارسنجی می‌شود.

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
