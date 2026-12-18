# checklist اقدامات بعدی پس از `v0.2.5`

این checklist برای ادامهٔ کار در صبح تنظیم شده است. موارد انجام‌شده از وضعیت واقعی repository و آخرین gateهای ثبت‌شده استخراج شده‌اند.

## وضعیت فعلی

- **شاخه:** `main`
- **آخرین commit مستنداتی:** `12669cc`
- **نسخهٔ جاری metadata:** `0.2.5`
- **tag موجود:** `v0.2.5`
- **working tree در آخرین بررسی:** پاک و همگام با `origin/main`
- **آخرین gate محلی:** build موفق، `118` تست موفق، `2` تست skip، metadata check موفق، audit با `0 vulnerabilities`
- **آخرین CI cross-platform ثبت‌شده:** Ubuntu و Windows برای commit `97cf14b` موفق

## کارهای انجام‌شده

- [x] ایجاد release notes نسخهٔ `v0.2.5`
- [x] ایجاد template عمومی release notes
- [x] تطبیق بخش‌های `Added` و `Fixed` با `CHANGELOG.md`
- [x] تطبیق تعداد ابزارها، approvalها و CLI commandها با `docs/release-manifest.json`
- [x] مستندسازی معیارهای پذیرش پس از انتشار
- [x] ثبت release notes و template در repository

## کارهای باقی‌مانده با اولویت بالا

### ۱. بررسی workflowهای GitHub برای آخرین commit

**هدف:** اطمینان از اینکه commit مستندات جدید باعث خطای CI نشده است.

```powershell
git pull origin main
gh run list --repo amirreza4710/megaman --branch main --limit 10
```

**معیار پذیرش:** آخرین workflowهای مرتبط با `main` در وضعیت `completed` و `success` باشند.

**اقدام در صورت شکست:** لینک run و اولین خطای واقعی را ثبت کنید؛ بدون بازنویسی گسترده، فقط همان failure را اصلاح کنید.

### ۲. تأیید artifact نسخه روی npm

**هدف:** تطبیق package منتشرشده با metadata پروژه.

```powershell
npm view @amirreza4710/megaman-mcp@0.2.5 version
npm view @amirreza4710/megaman-mcp@0.2.5 dist.tarball
npm view @amirreza4710/megaman-mcp@0.2.5 dist.integrity
npx -y @amirreza4710/megaman-mcp@0.2.5 --help
```

**معیار پذیرش:** نسخهٔ خروجی `0.2.5` باشد، tarball و integrity مقدار داشته باشند و CLI بدون خطا اجرا شود.

### ۳. اجرای regression حساس روی Windows

**هدف:** حفظ قراردادهای cross-platform بعد از انتشار.

```powershell
npm ci
npm run build
npm test -- --run tests/release/npm-tarball.test.ts tests/webui/frontmatter-crlf.test.ts tests/webui/webui-server.test.ts tests/cli/update-checker.test.ts tests/sync/ruleSync.test.ts
npm run sync:meta:check
npm audit --audit-level=high
git diff --check
```

**معیار پذیرش:** همهٔ تست‌های انتخابی سبز، metadata synchronized و audit بدون آسیب‌پذیری سطح بالا باشد.

### ۴. بازبینی محتوا برای نسخهٔ بعدی

**هدف:** جدا نگه‌داشتن تغییرات بعد از tag `v0.2.5` از تاریخچهٔ همان release.

- [ ] تغییرات portable tarball extraction را برای نسخهٔ بعدی ثبت کنید.
- [ ] matrix `ubuntu-24.04` و `windows-latest` را در notes نسخهٔ بعدی نگه دارید.
- [ ] اصلاح drain کردن درخواست بزرگ WebUI و جلوگیری از `ECONNRESET` را ثبت کنید.
- [ ] مستند [docs/CROSS_PLATFORM.md](CROSS_PLATFORM.md) را به‌عنوان مرجع فنی نگه دارید.

**معیار پذیرش:** `CHANGELOG.md` نسخهٔ `0.2.5` بدون تغییر تاریخی باقی بماند و موارد بعدی زیر `Unreleased` یا نسخهٔ بعدی قرار بگیرند.

## کارهای ممنوع تا زمان تصمیم release بعدی

- [ ] tag جدید بدون تغییر نسخه ایجاد نشود.
- [ ] `npm publish` دستی با token انجام نشود؛ workflow OIDC مرجع انتشار است.
- [ ] approval ابزار `sync_megaman_branch` حذف یا ضعیف نشود.
- [ ] تست Windows به‌دلیل permission یا symlink به‌صورت بی‌صدا حذف نشود.
- [ ] metadata با ویرایش دستی و خارج از `npm run sync:meta` تغییر نکند.

## ترتیب پیشنهادی صبح

1. وضعیت GitHub Actions را بررسی کنید.
2. artifact نسخهٔ `0.2.5` را با `npm view` و `npx` تأیید کنید.
3. regression منتخب را روی Windows اجرا کنید.
4. هر failure را با لینک run، command و خطای دقیق ثبت کنید.
5. فقط پس از سبز بودن gateها دربارهٔ نسخهٔ بعدی تصمیم بگیرید.

## یادداشت دربارهٔ اتوپایلوت

این کارها در حال حاضر finite هستند و برای ادامهٔ خودکار هنگام خواب، زمان یا شرط مشخصی ارائه نشده است. بنابراین automation زمان‌دار یا trigger جدید ایجاد نشده است. اجرای unattended برای یک نوبت مشخص باید با یک ScheduleTask دارای زمان، محدودهٔ repository و خروجی مورد انتظار تعریف شود؛ اجرای فعلی به‌جای آن، artifactهای مستنداتی و checklist آماده تحویل داده است.
