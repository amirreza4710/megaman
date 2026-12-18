# Release Command Checklist — v0.2.6

این checklist برای انتشار نسخهٔ بعدی `@amirreza4710/megaman-mcp` است. اجرای tag و publish اقدام بیرونی است و فقط پس از بازبینی نهایی و تأیید صریح انجام شود.

## وضعیت مبنا

- نسخهٔ فعلی package: `0.2.5`
- شاخهٔ release: `main`
- نسخهٔ هدف: `0.2.6`
- tag هدف: `v0.2.6`
- مسیر انتشار: GitHub Actions با tag، npm OIDC و `environment: npm-publish`

## ۱. آماده‌سازی changelog و release notes

در `CHANGELOG.md`، محتوای `Unreleased` را به بخش نسخهٔ جدید منتقل کنید و یک `Unreleased` خالی نگه دارید:

```markdown
## [Unreleased]

## [0.2.6] - YYYY-MM-DD

### Changed
- Improved beginner-facing CLI help and practical first-run guidance.
```

سپس release notes را با template پروژه در فایل زیر آماده کنید:

```text
docs/RELEASE_NOTES_v0.2.6.md
```

چک‌های انسانی:

- [ ] همهٔ تغییرات `Unreleased` در بخش `0.2.6` منتقل شده‌اند.
- [ ] بخش‌های `Added`، `Changed`، `Fixed` و `Security` در صورت نیاز تکمیل شده‌اند.
- [ ] release notes با `CHANGELOG.md` و `docs/release-manifest.json` هم‌خوان است.
- [ ] هیچ secret، مسیر خصوصی یا اطلاعات محیط توسعه وارد release notes نشده است.

## ۲. تغییر نسخه و sync metadata

### Windows PowerShell

```powershell
$Version = "0.2.6"
$Tag = "v$Version"

npm version $Version --no-git-tag-version
npm run sync:meta
npm run sync:meta:check

node -p "require('./package.json').version"
git diff --check
```

### Linux / macOS shell

```bash
VERSION="0.2.6"
TAG="v${VERSION}"

npm version "$VERSION" --no-git-tag-version
npm run sync:meta
npm run sync:meta:check

node -p "require('./package.json').version"
git diff --check
```

خروجی نسخه باید دقیقاً `0.2.6` باشد. اگر `npm version` یا metadata check خطا داد، متوقف شوید و tag نسازید.

## ۳. اجرای gateهای محلی

در هر دو محیط:

```text
npm ci
npm run build
npm test
npm run sync:meta:check
npm audit --audit-level=high
git diff --check
```

در Windows، تست‌های حساس به path، CRLF، tarball و CLI را نیز اجرا کنید:

```powershell
npm test -- --run tests/cli/help.test.ts tests/release/npm-tarball.test.ts tests/webui/frontmatter-crlf.test.ts tests/webui/webui-server.test.ts tests/sync/ruleSync.test.ts
```

چک tarball بدون وابستگی به `tar.exe` یا GNU tar:

```powershell
Remove-Item -Recurse -Force .\release-check -ErrorAction SilentlyContinue
New-Item -ItemType Directory .\release-check | Out-Null
$tarball = (npm pack --json --ignore-scripts | ConvertFrom-Json)[0].filename
node --input-type=module -e 'import { extract } from "tar"; await extract({ file: process.argv[1], cwd: "release-check" });' $tarball
node .\release-check\package\dist\cli.js --help
```

## ۴. بررسی نهایی پیش از commit و tag

```powershell
git status --short
git diff --stat
git diff --check
git log -1 --oneline
```

شرایط توقف:

- [ ] working tree فقط تغییرات release را دارد.
- [ ] `package.json`، `server.json`، `mcp-manifest.json` و `docs/release-manifest.json` روی `0.2.6` هستند.
- [ ] `CHANGELOG.md` بخش `## [0.2.6]` دارد.
- [ ] `npm run build` موفق است.
- [ ] `npm test` موفق است.
- [ ] `npm run sync:meta:check` موفق است.
- [ ] `npm audit --audit-level=high` بدون آسیب‌پذیری high یا critical است.
- [ ] CI برای commit release روی Ubuntu و Windows سبز است.
- [ ] tag `v0.2.6` در remote موجود نیست.

بررسی نبودن tag:

```powershell
git ls-remote --exit-code --tags origin refs/tags/v0.2.6
```

کد خروجی non-zero در این مرحله مطلوب است؛ یعنی tag هنوز وجود ندارد. اگر tag وجود داشت، متوقف شوید و آن را overwrite نکنید.

## ۵. commit نسخه

پس از بازبینی diff:

```powershell
git add package.json package-lock.json server.json mcp-manifest.json docs/ CHANGELOG.md README.md README.en.md README.ar.md THREAT_MODEL.md SECURITY.md SECURITY_ABUSE_CASES.md
git commit -m "release: v0.2.6"
git push origin main
```

سپس منتظر بمانید تا workflowهای `CI` و `Security` برای commit release موفق شوند.

## ۶. ایجاد و push tag — اقدام نیازمند تأیید نهایی

این بخش انتشار را فعال می‌کند. فقط پس از تأیید نهایی اجرا شود:

```powershell
git fetch origin main --tags
git switch main
git pull --ff-only origin main
git tag -a v0.2.6 -m "Release v0.2.6"
git push origin v0.2.6
```

هرگز از `--force` برای tag استفاده نکنید.

## ۷. بررسی workflowهای release

پس از push tag، باید این workflowها اجرا شوند:

1. `Publish to npm`
2. `Release`
3. `Sync Release Metadata & Site Manifest`

در `Publish to npm` باید این gateها موفق باشند:

- tag/package version match
- وجود بخش نسخه در `CHANGELOG.md`
- `npm ci`
- `npm run sync:meta:check`
- build
- test
- npm audit
- tarball inspection
- npm OIDC publish
- دریافت tarball از registry و اجرای `dist/cli.js --help`

## ۸. بررسی پس از انتشار

```powershell
npm view @amirreza4710/megaman-mcp@0.2.6 version
npm view @amirreza4710/megaman-mcp@0.2.6 dist.tarball
npm view @amirreza4710/megaman-mcp@0.2.6 dist.integrity
npm pack @amirreza4710/megaman-mcp@0.2.6
```

معیار پذیرش:

- نسخهٔ npm دقیقاً `0.2.6` است.
- tarball و integrity مقدار دارند.
- `dist/cli.js --help` بدون خطا اجرا می‌شود.
- GitHub Release شامل tarball و SBOM است.
- CI، Security، Publish و Release موفق هستند.

## توقف و rollback

- شکست هر gate قبل از tag: tag نسازید؛ مشکل را اصلاح و gateها را تکرار کنید.
- mismatch نسخه و tag: workflow باید fail شود؛ tag را overwrite نکنید.
- نسخهٔ موجود روی npm: publish مجدد همان نسخه ممنوع است.
- شکست smoke test بعد از publish: مشکل propagation یا artifact را بررسی کنید؛ همان version را دوباره publish نکنید.
- برای اصلاح release منتشرشده، نسخهٔ patch بعدی بسازید؛ تاریخچه یا tag منتشرشده را بازنویسی نکنید.
