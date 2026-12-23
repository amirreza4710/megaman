# دستورالعمل Auto-pilot نسخهٔ بعدی

این playbook مسیر رسمی build و انتشار نسخهٔ بعدی `@amirreza4710/megaman-mcp` است. هدف آن این است که کنترل‌های فنی و امنیتی خودکار اجرا شوند، اما tag و انتشار بدون تصمیم صریح صاحب repository روی commit دقیق `main` انجام نشود.

## وضعیت نسخهٔ منتشرشده در برابر اسنپ‌شات تاریخی `main`

- **بستهٔ منتشرشده روی npm**: نسخهٔ `0.3.0` از tag `v0.3.0` با commit دقیق `4c3d2bdbe394e594948bc14a4a51e2c3e67469bf` و SHA-256 آرشیو `f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2`.
- **اسنپ‌شات تاریخی `main` در زمان شواهد P1-02**: commit `2f4c07610072a5af23acc137ce53a895a3695a9b` (تکمیل P1-02 با merge شدن PR #59 و سبز شدن ۷/۷ چک پس از merge). تفاوت از tag `v0.3.0` (`4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`) تا `2f4c07610072a5af23acc137ce53a895a3695a9b` شامل workflowها، اسکریپت‌ها، تست‌ها، landing و مستندات است؛ کد runtime در `src/` و وابستگی‌ها تغییری نکرده‌اند و هیچ version bump جدیدی منتشر نشده است.
- **مرزهای ایمنی بدون تغییر**: تأیید صریح صاحب repository روی commit دقیق `main` و نسخهٔ دقیق، به همراه اطمینان از نبودن git tag و نسخهٔ npm، پیش از هر انتشار الزامی است؛ publish تکراری یا sync واقعی انجام نمی‌شود؛ استقرار production گردو (Gerdoo) همچنان تأییدنشده (unverified) باقی مانده است.

## مدل اجرا

| رویداد | اقدام خودکار | انتشار package |
|---|---|---:|
| Pull request به `main` | build، test، بررسی metadata و security و اجرای `Release Candidate Preflight` | خیر |
| push به `main` | build، test، security و Deploy Pages | خیر |
| push یک tag پایدار با الگوی `v<version>` (مانند `vX.Y.Z`) | preflight، build، test، audit، tarball check، npm publish با OIDC و verify پس از انتشار | بله |
| tag دارای suffix مانند `v<version>-rc.1` | workflow انتشار پایدار اجرا نمی‌شود | خیر |
| اجرای دستی workflow روی branch | job انتشار به‌دلیل tag gate اجرا نمی‌شود | خیر |

انتشار فقط زمانی انجام می‌شود که `GITHUB_REF` یک tag با الگوی `vX.Y.Z` باشد، commit تگ‌شده روی `main` قرار داشته باشد، tag با `package.json` برابر باشد و بخش همان نسخه در `CHANGELOG.md` وجود داشته باشد.

## آماده‌سازی نسخهٔ بعدی

### ۱. ثبت تغییرات

در `CHANGELOG.md`، بخش `Unreleased` را به بخش نسخهٔ جدید تبدیل کنید:

```markdown
## [Unreleased]

## [<version>] - YYYY-MM-DD

### Added
- توضیح قابلیت جدید با نام command یا identifier دقیق.

### Fixed
- توضیح اصلاح و اثر آن بر کاربر.
```

از [RELEASE_NOTES_TEMPLATE.md](RELEASE_NOTES_TEMPLATE.md) برای ساخت سند release notes استفاده کنید. نام فایل پیشنهادی `docs/RELEASE_NOTES_v<version>.md` است.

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
- [ ] `docs/RELEASE_NOTES_v<version>.md` با metadata تطبیق دارد.
- [ ] تغییرات امنیتی و approval contract بازبینی شده‌اند.
- [ ] `npm run build`، `npm test`، `npm run sync:meta:check` و `npm audit` سبز هستند.
- [ ] working tree فقط تغییرات موردنظر را دارد.
- [ ] commit دقیق موردنظر روی `main` قرار دارد و CI آن سبز است (قرار داشتن commit فقط روی یک branch release کافی نیست).
- [ ] نبودن هر دو مورد — هم git tag (`v<version>`) و هم نسخهٔ `<version>` روی npm — به‌صورت مستقل بررسی و تأیید شده است.
- [ ] تأیید صریح صاحب repository روی `<exact-main-sha>` و `<version>` دقیق پیش از ساخت tag دریافت شده است.

## فعال‌کردن Auto-pilot انتشار

پیش از ایجاد هر tag جدید، سه شرط هم‌زمان الزامی است: (۱) قرار داشتن commit دقیق روی `main` (commit روی یک branch release به‌تنهایی کافی نیست)، (۲) دریافت تأیید صریح صاحب repository روی `<exact-main-sha>` و `<version>` دقیق، و (۳) اطمینان از نبودن هم git tag (`v<version>`) و هم نسخهٔ `<version>` روی npm. پس از برقراری همهٔ این شروط و سبز شدن CI، tag را روی همان commit دقیق ایجاد و push کنید:

```powershell
# الگوی نسخهٔ آینده با placeholder (از اجرای مستقیم بدون جایگزینی مقادیر تأییدشده خودداری کنید)
git tag -a v<version> <exact-main-sha> -m "Release v<version>"
git push origin v<version>
```

پس از push tag، این workflowها اجرا می‌شوند:

1. `Publish to npm` (ابتدا `Release Candidate Preflight` را از طریق `workflow_call` اجرا می‌کند، سپس پس از تأیید artifact منتشرشده روی npm، workflow `Release` را از طریق `workflow_call` صدا می‌زند)
2. `Verify Release Metadata & Site Manifest` (فقط metadata را بررسی می‌کند و هرگز روی `main` commit نمی‌زند)

`Publish to npm` به‌ترتیب زیر عمل می‌کند:

1. اجرای `Release Candidate Preflight` (`.github/workflows/release-preflight.yml`) از طریق `workflow_call` روی `ubuntu-24.04` و `windows-latest`.
2. بررسی قرار داشتن commit تگ‌شده روی `main`، تطبیق tag با `package.json` و وجود بخش نسخه در `CHANGELOG.md`.
3. بررسی وجود نسخه روی npm (skip guard با رفتار fail-closed در خطای registry یا metadata نامعتبر): اگر نسخه از قبل روی npm منتشر شده باشد، **فقط مرحلهٔ `npm publish` رد (skip) می‌شود**؛ مراحل build، test، audit، بررسی بایت‌به‌بایت tarball، `release:preflight` و ساخت/نهایی‌سازی GitHub Release همچنان ادامه می‌یابند و هیچ publish مجددی انجام نمی‌شود.
4. اجرای `npm ci`، `npm run sync:meta:check`، `npm run build`، `npm test` و `npm audit --audit-level=high`.
5. ساخت tarball دقیق و اجرای `npm run release:preflight -- --archive ...`.
6. انتشار با npm Trusted Publishing و OIDC (فقط در صورتی که در مرحلهٔ ۳ `exists == 'false'` باشد).
7. انتظار با retry محدود و ایمن برای قابل‌مشاهده شدن نسخه و tarball روی registry از طریق `.github/scripts/wait-for-published-package.mjs` (ادغام‌شده در PR #58).
8. مقایسهٔ بایت‌به‌بایت tarball ساخته‌شده با tarball دریافتی از registry و اجرای مجدد `release:preflight` روی آرشیو منتشرشده، و سپس اجرای `Release` (`.github/workflows/release.yml`) برای ساخت GitHub Release، SBOM و `SHA256SUMS.txt`.

## بررسی پس از انتشار

برای یک نسخهٔ آینده، `<version>` را با نسخهٔ منتشرشده جایگزین کنید (نمونهٔ فقط‌خواندنی برای نسخهٔ منتشرشدهٔ فعلی: `npm view @amirreza4710/megaman-mcp@0.3.0 version`):

```powershell
npm view @amirreza4710/megaman-mcp@<version> version
npm view @amirreza4710/megaman-mcp@<version> dist.tarball
npm view @amirreza4710/megaman-mcp@<version> dist.integrity
npm pack @amirreza4710/megaman-mcp@<version>
```

برای smoke test مستقل tarball:

```powershell
npm ci
Remove-Item -Recurse -Force .\release-check -ErrorAction SilentlyContinue
New-Item -ItemType Directory .\release-check | Out-Null
$tarball = (npm pack @amirreza4710/megaman-mcp@<version> --json | ConvertFrom-Json)[0].filename
node --input-type=module -e 'import { extract } from "tar"; await extract({ file: process.argv[1], cwd: "release-check" });' $tarball
node .\release-check\package\dist\cli.js --help
```

این روش به `tar.exe` یا GNU tar وابسته نیست و در Linux و Windows PowerShell از packageٔ `tar` نصب‌شده با `npm ci` استفاده می‌کند. اگر shell خروجی `npm pack` را تغییر دهد، مقدار `$tarball` باید فقط نام فایل tarball باشد، نه مسیر یا متن اضافی.

## تفکیک مسیرهای smoke test و شواهد تأییدشدهٔ `0.3.0`

سه مسیر راستی‌آزمایی جداگانه وجود دارد که نباید با هم خلط شوند:

1. **Release Candidate Preflight** (`.github/workflows/release-preflight.yml`): gate پیش از tag که روی PRهای هدفِ `main` یا اجرای دستی (`workflow_dispatch`) اجرا می‌شود و هنگام `Publish to npm` نیز از طریق `workflow_call` فراخوانی می‌گردد؛ آرشیو محلی را روی `ubuntu-24.04` و `windows-latest` بسته‌بندی و بررسی می‌کند (شامل کشف ابزارها — `11` ابزار stdio و `6` ابزار HTTP — و چند فراخوانی نمونه، نه اجرای هر ۱۷ ابزار).
2. **Published Package Bin Smoke** (`.github/workflows/published-package-smoke.yml`): اجرای دستی (`workflow_dispatch`) فقط برای بررسی bin-only (resolution باینری‌ها با `npx --no-install` و `npm exec --no`) روی `ubuntu-24.04` و `windows-latest`.
3. **Published Package Full Smoke** (`.github/workflows/published-package-full-smoke.yml`): اجرای دستی (`workflow_dispatch`) روی `main` (`refs/heads/main`) با سه‌تایی بازبینی‌شدهٔ `version`، `commit` و `sha256` که توسط `.github/scripts/prepare-published-smoke.mjs` اعتبارسنجی می‌شود و آرشیو منتشرشدهٔ npm را روی `ubuntu-24.04` و `windows-latest` با `release:preflight` می‌آزماید (تأیید کشف `11` ابزار stdio و `6` ابزار HTTP به همراه چند فراخوانی نمونه، نه اجرای هر ۱۷ ابزار؛ بدون publish، بدون sync واقعی و بدون deploy).

اجرای دستی از GitHub CLI (مثال فقط‌خواندنیِ راستی‌آزمایی برای نسخهٔ منتشرشدهٔ `0.3.0`):

```powershell
# Bin-only smoke
gh workflow run published-package-smoke.yml --ref main -f version=0.3.0

# Full published smoke (فقط با سه‌تایی بازبینی‌شده روی main)
gh workflow run published-package-full-smoke.yml --ref main -f version=0.3.0 -f commit=4c3d2bdbe394e594948bc14a4a51e2c3e67469bf -f sha256=f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2
gh run watch
```

`Published Package Bin Smoke` موارد زیر را روی `ubuntu-24.04` و `windows-latest` بررسی می‌کند:

```text
npm view @amirreza4710/megaman-mcp@<version> version --registry=https://registry.npmjs.org
npm install --ignore-scripts --no-audit --no-fund @amirreza4710/megaman-mcp@<version> --registry=https://registry.npmjs.org
npx --no-install megaman --help
npm exec --no -- megaman --help
```

اسکریپت این workflow (`.github/scripts/verify-published-package-bin.mjs`) ابتدا ورودی `PACKAGE_VERSION` را به‌صورت سخت‌گیرانه فقط به SemVer پایدار (`^\d+\.\d+\.\d+$`) محدود می‌کند، بسته را در یک temp project ایزوله نصب می‌کند و دستورها را با آرگومان‌های ثابت از طریق `spawnSync` اجرا می‌نماید؛ روی Linux مقدار `shell` برابر `false` است، اما روی Windows برای اجرای wrapperهای `npm.cmd`/`npx.cmd` مقدار `useWindowsShell` برابر `true` (`shell: true` همراه با `windowsHide: true`) است و ایمنی از طریق اعتبارسنجی دقیق SemVer پایدار و آرگومان‌های ثابت تضمین می‌شود. فرم ephemeral با `--package` در sandbox و runnerهای GitHub bin را resolve نکرد و عمداً در gate رسمی استفاده نمی‌شود.

### شواهد ثبت‌شدهٔ انتشار و smoke برای `v0.3.0`

- **انتشار رسمی OIDC (`Publish to npm`)**: اجرای [51383003589](https://github.com/amirreza4710/megaman/actions/runs/51383003589) — در attempt 1 انتشار روی npm موفق بود ولی visibility gate دچار timeout شد؛ در attempt 2 نگهبان already-published فقط مرحلهٔ `npm publish` را skip کرد و verification سبز شد. سپس PR #58 retry محدود propagation را با `.github/scripts/wait-for-published-package.mjs` اضافه کرد.
- **تکمیل P1-02 (اسنپ‌شات تاریخی `main`)**: PR #59 روی `main` ادغام شد (`2f4c07610072a5af23acc137ce53a895a3695a9b`) و ۷/۷ چک پس از merge سبز شد.
- **Published `0.3.0` bin-only smoke (`Published Package Bin Smoke`)**: اجرای [51402618155](https://github.com/amirreza4710/megaman/actions/runs/51402618155) — هر دو job روی Ubuntu و Windows با وضعیت `SUCCESS`.
- **Published `0.3.0` full smoke (`Published Package Full Smoke`)**: اجرای [51409427666](https://github.com/amirreza4710/megaman/actions/runs/51409427666) — job ویندوز `158849397832` (`SUCCESS`) و job اوبونتو `158849398110` (`SUCCESS`). هر دو لاگ موارد زیر را تأیید کردند:
  - commit دقیق tag: `4c3d2bdbe394e594948bc14a4a51e2c3e67469bf` (`v0.3.0`) و SHA-256 آرشیو: `f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2`
  - `67` فایل، `3` bin، کشف ابزارها برای `11` ابزار stdio و `6` ابزار HTTP به همراه چند فراخوانی نمونه (نه اجرای هر ۱۷ ابزار)، وضعیت health برابر `200`، درخواست بدون احراز هویت `401`، `approvalPreserved: true`، `actualRelease: false` و پلتفرم‌های `linux` و `win32`.

## تصمیم‌گیری برای نسخهٔ بعدی

وضعیت اقدامات پس از `0.3.0` و پیش‌نیازهای نسخهٔ بعدی:

- [x] اجرای واقعی `Published Package Bin Smoke` برای `0.3.0` روی `ubuntu-24.04` و `windows-latest` بررسی و تأیید شد (run `51402618155`، هر دو `SUCCESS`).
- [x] failure کاذب verification پس از انتشار در `Publish to npm` با retry محدود و ایمن در PR #58 اصلاح شد (`.github/scripts/wait-for-published-package.mjs`)؛ publish تکراری همان version مجاز نیست.
- [x] workflow رسمی `Published Package Full Smoke` در P1-02 (PR #59، ۷/۷ چک سبز) اضافه شد و اجرای واقعی `0.3.0` روی Windows (`158849397832`) و Ubuntu (`158849398110`) در run `51409427666` با وضعیت `SUCCESS` تأیید شد.
- [ ] scope نسخهٔ بعدی و محتوای `Unreleased` مشخص شود (بدون version bump یا تغییر runtime/tool تا تصمیم جداگانه).
- [ ] پیش از هر tag جدید، commit دقیق روی `main` با تأیید صریح صاحب repository انتخاب شود و برای نسخهٔ جدید release notes، metadata sync و سه‌تایی بازبینی‌شدهٔ smoke طبق همین playbook آماده گردد.
- [ ] استقرار production گردو (Gerdoo) به‌صورت مستقل راستی‌آزمایی شود (در حال حاضر همچنان unverified است).

معیار پذیرش نهایی:

- نسخهٔ npm برابر نسخهٔ tag باشد.
- tarball و integrity مقدار داشته باشند.
- `dist/cli.js --help` بدون خطا اجرا شود.
- GitHub Release شامل tarball و SBOM باشد.
- workflowهای `CI`، `Security`، `Publish` و `Release` موفق باشند.

## مرزهای ایمنی

- bump نسخه به‌صورت خودکار انجام نمی‌شود.
- tag به‌صورت خودکار ساخته نمی‌شود؛ پیش از هر tag جدید، commit دقیق روی `main` (نه صرفاً یک branch release)، تأیید صریح صاحب repository روی `<exact-main-sha>` و `<version>` و بررسی نبودن git tag و نسخهٔ npm الزامی است.
- هرگز یک tag موجود، release asset یا نسخهٔ npm را جابه‌جا، حذف یا republish نکنید؛ در صورت هرگونه عدم‌تطابق، عملیات را متوقف کرده و به صاحب repository گزارش دهید.
- push به `main` هرگز npm publish نمی‌کند و publish تکراری یک نسخه مجاز نیست.
- tag اشتباه یا بدون بخش changelog فوراً fail می‌شود.
- نسخهٔ prerelease به مسیر انتشار پایدار وارد نمی‌شود.
- OIDC جایگزین token بلندمدت npm است.
- approval ابزار `sync_megaman_branch` و کنترل‌های امنیتی پروژه تغییر نمی‌کنند و در smoke test هیچ sync واقعی اجرا نمی‌شود.
- استقرار production گردو (Gerdoo) همچنان unverified است و سبز بودن smoke test بسته به معنای تأیید production نیست.

## عیب‌یابی سریع

| مشکل | اقدام |
|---|---|
| tag با package version برابر نیست | عملیات را متوقف کنید و به صاحب repository گزارش دهید؛ هرگز یک tag موجود، release asset یا نسخهٔ npm را جابه‌جا، حذف یا republish نکنید. |
| بخش changelog پیدا نمی‌شود | بخش `## [<version>] - YYYY-MM-DD` را اضافه و `npm run sync:meta` را اجرا کنید. |
| نسخه از قبل روی npm است | workflow فقط مرحلهٔ `npm publish` را skip می‌کند و مراحل build، test، بررسی tarball و نهایی‌سازی GitHub Release را ادامه می‌دهد؛ هرگز همان نسخه را republish نکنید و برای تغییرات جدید از نسخهٔ بعدی استفاده کنید. |
| smoke test پس از publish شکست خورد | registry propagation و محتویات tarball را بررسی کنید؛ هرگز همان نسخه را republish نکنید و در صورت عدم‌تطابق به صاحب repository گزارش دهید. |
| metadata drift دارد | `npm run sync:meta`، سپس `npm run sync:meta:check` را اجرا کنید. |
