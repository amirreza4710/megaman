# دستورالعمل Auto-pilot نسخهٔ بعدی

این playbook مسیر رسمی build و انتشار نسخهٔ بعدی `@amirreza4710/megaman-mcp` است. هدف آن این است که کنترل‌های فنی و امنیتی خودکار اجرا شوند، اما tag و انتشار بدون تصمیم صریح صاحب repository انجام نشود.

## مدل اجرا

| رویداد | اقدام خودکار | انتشار package |
|---|---|---:|
| Pull request به `main` | build، test و بررسی metadata و security | خیر |
| push به `main` | build، test، security و Deploy Pages | خیر |
| push یک tag پایدار مانند `v0.2.6` | preflight، build، test، audit، tarball check، npm publish با OIDC و smoke test پس از انتشار | بله |
| tag دارای suffix مانند `v0.2.6-rc.1` | workflow انتشار پایدار اجرا نمی‌شود | خیر |
| اجرای دستی workflow روی branch | job انتشار به‌دلیل tag gate اجرا نمی‌شود | خیر |

انتشار فقط زمانی انجام می‌شود که `GITHUB_REF` یک tag با الگوی `vX.Y.Z` باشد، tag با `package.json` برابر باشد و بخش همان نسخه در `CHANGELOG.md` وجود داشته باشد.

## آماده‌سازی نسخهٔ بعدی

### ۱. ثبت تغییرات

در `CHANGELOG.md`، بخش `Unreleased` را به بخش نسخهٔ جدید تبدیل کنید:

```markdown
## [Unreleased]

## [0.2.6] - YYYY-MM-DD

### Added
- توضیح قابلیت جدید با نام command یا identifier دقیق.

### Fixed
- توضیح اصلاح و اثر آن بر کاربر.
```

از [RELEASE_NOTES_TEMPLATE.md](RELEASE_NOTES_TEMPLATE.md) برای ساخت سند release notes استفاده کنید. نام فایل پیشنهادی `docs/RELEASE_NOTES_v0.2.6.md` است.

### ۲. تغییر version با npm

در PowerShell:

```powershell
npm version patch --no-git-tag-version
npm run sync:meta
npm run sync:meta:check
```

برای تغییر minor یا major، به‌جای `patch` از `minor` یا `major` استفاده کنید. دستور `npm version` در این پروژه metadata وابسته را مستقیم تغییر نمی‌دهد؛ اجرای `npm run sync:meta` الزامی است.

### ۳. اجرای gate محلی

Linux و Windows PowerShell:

```text
npm ci
npm run build
npm test -- --run
npm run sync:meta:check
npm audit --audit-level=high
git diff --check
```

روی Windows، regressionهای حساس را جداگانه هم اجرا کنید:

```powershell
npm test -- --run tests/cli/help.test.ts tests/release/npm-tarball.test.ts tests/webui/frontmatter-crlf.test.ts tests/webui/webui-server.test.ts tests/sync/ruleSync.test.ts
```

### ۴. بازبینی انسانی پیش از tag

- [ ] `package.json`، `server.json`، `mcp-manifest.json` و `docs/release-manifest.json` نسخهٔ یکسان دارند.
- [ ] بخش نسخه در `CHANGELOG.md` وجود دارد.
- [ ] `docs/RELEASE_NOTES_v<VERSION>.md` با metadata تطبیق دارد.
- [ ] تغییرات امنیتی و approval contract بازبینی شده‌اند.
- [ ] `npm run build`، `npm test`، `npm run sync:meta:check` و `npm audit` سبز هستند.
- [ ] working tree فقط تغییرات موردنظر را دارد.
- [ ] commit روی `main` یا branch release قرار دارد و CI آن سبز است.

## فعال‌کردن Auto-pilot انتشار

پس از merge شدن commit نسخهٔ جدید و سبز شدن CI، tag را ایجاد و push کنید:

```powershell
git tag -a v0.2.6 -m "Release v0.2.6"
git push origin v0.2.6
```

پس از push tag، این workflowها خودکار فعال می‌شوند:

1. `Publish to npm`
2. `Release`
3. `Sync Release Metadata & Site Manifest`

`Publish to npm` به‌ترتیب زیر عمل می‌کند:

1. تطبیق tag با `package.json`.
2. بررسی وجود بخش نسخه در `CHANGELOG.md`.
3. توقف امن اگر نسخه از قبل روی npm منتشر شده باشد.
4. اجرای `npm ci`.
5. اجرای `npm run sync:meta:check`.
6. اجرای build، test و `npm audit --audit-level=high`.
7. ساخت و بازرسی tarball و بررسی `dist/cli.js`، `dist/index.js` و manifestها.
8. انتشار با npm Trusted Publishing و OIDC.
9. انتظار برای قابل‌مشاهده شدن نسخه روی registry.
10. دریافت tarball منتشرشده و اجرای مستقیم `dist/cli.js --help`.

## بررسی پس از انتشار

```powershell
npm view @amirreza4710/megaman-mcp@0.2.6 version
npm view @amirreza4710/megaman-mcp@0.2.6 dist.tarball
npm view @amirreza4710/megaman-mcp@0.2.6 dist.integrity
npm pack @amirreza4710/megaman-mcp@0.2.6
```

برای smoke test مستقل tarball:

```powershell
npm ci
Remove-Item -Recurse -Force .\release-check -ErrorAction SilentlyContinue
New-Item -ItemType Directory .\release-check | Out-Null
$tarball = (npm pack @amirreza4710/megaman-mcp@0.2.6 --json | ConvertFrom-Json)[0].filename
node --input-type=module -e 'import { extract } from "tar"; await extract({ file: process.argv[1], cwd: "release-check" });' $tarball
node .\release-check\package\dist\cli.js --help
```

این روش به `tar.exe` یا GNU tar وابسته نیست و در Linux و Windows PowerShell از packageٔ `tar` نصب‌شده با `npm ci` استفاده می‌کند. اگر shell خروجی `npm pack` را تغییر دهد، مقدار `$tarball` باید فقط نام فایل tarball باشد، نه مسیر یا متن اضافی.

## تست واقعی npx و npm exec روی Linux و Windows

برای جلوگیری از وابستگی به رفتار sandbox، workflow مستقل `Published Package Bin Smoke` روی هر دو runner واقعی GitHub اجرا می‌شود. این workflow فقط verification است و هیچ publish یا retry انجام نمی‌دهد.

اجرای دستی از GitHub CLI:

```powershell
gh workflow run published-package-smoke.yml --ref main -f version=0.2.6
gh run watch
```

این workflow موارد زیر را روی `ubuntu-24.04` و `windows-latest` بررسی می‌کند:

```text
npm view @amirreza4710/megaman-mcp@<VERSION> version
npm install --ignore-scripts --no-save @amirreza4710/megaman-mcp@<VERSION>
npx --no-install megaman --help
npm exec --no -- megaman --help
```

اسکریپت workflow package را در یک temp project ایزوله نصب می‌کند، سپس از `spawnSync` با `shell: false` و `npm.cmd`/`npx.cmd` روی Windows استفاده می‌کند تا ورودی version به shell تزریق نشود. version فقط stable SemVer پذیرفته می‌شود.

نتیجهٔ بررسی `v0.2.6`: metadata و binهای package سالم‌اند؛ اجرای مستقیم و نصب در temp project موفق است و `npx --no-install` و `npm exec --no` نیز پس از نصب محلی موفق اجرا می‌شوند. فرم ephemeral با `--package` در sandbox و runnerهای GitHub bin را resolve نکرد؛ این invocation عمداً در gate رسمی استفاده نمی‌شود.

## تصمیم‌گیری برای نسخهٔ بعدی

پیش از شروع version بعدی:

- [ ] نتیجهٔ `Published Package Bin Smoke` برای `ubuntu-24.04` و `windows-latest` بررسی شود.
- [ ] تصمیم گرفته شود که failure کاذب verification در `Publish to npm` به‌دلیل propagation با retry محدود و امن اصلاح شود یا نه؛ publish تکراری همان version مجاز نیست.
- [ ] نتیجهٔ smoke test به تست رسمی CI یا release checklist منتقل شود.
- [ ] scope نسخهٔ بعدی و محتوای `Unreleased` مشخص شود.
- [ ] برای version بعدی release notes، metadata sync و tag gate از همین playbook استفاده شود.

معیار پذیرش نهایی:

- نسخهٔ npm برابر نسخهٔ tag باشد.
- tarball و integrity مقدار داشته باشند.
- `dist/cli.js --help` بدون خطا اجرا شود.
- GitHub Release شامل tarball و SBOM باشد.
- workflowهای `CI`، `Security`، `Publish` و `Release` موفق باشند.

## مرزهای ایمنی

- bump نسخه به‌صورت خودکار انجام نمی‌شود.
- tag به‌صورت خودکار ساخته نمی‌شود.
- push به `main` هرگز npm publish نمی‌کند.
- tag اشتباه یا بدون بخش changelog فوراً fail می‌شود.
- نسخهٔ prerelease به مسیر انتشار پایدار وارد نمی‌شود.
- OIDC جایگزین token بلندمدت npm است.
- approval ابزار `sync_megaman_branch` و کنترل‌های امنیتی پروژه تغییر نمی‌کنند.

## عیب‌یابی سریع

| مشکل | اقدام |
|---|---|
| tag با package version برابر نیست | `package.json` و tag را اصلاح کنید؛ tag اشتباه را بدون بازنویسی تاریخچه حذف و دوباره بسازید. |
| بخش changelog پیدا نمی‌شود | بخش `## [VERSION] - DATE` را اضافه و `npm run sync:meta` را اجرا کنید. |
| نسخه از قبل روی npm است | workflow عمداً publish را skip می‌کند؛ از نسخهٔ جدید استفاده کنید. |
| smoke test پس از publish شکست خورد | registry propagation و محتویات tarball را بررسی کنید؛ publish مجدد همان version انجام ندهید. |
| metadata drift دارد | `npm run sync:meta`، سپس `npm run sync:meta:check` را اجرا کنید. |
