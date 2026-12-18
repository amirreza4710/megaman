# یادداشت انتشار و checklist نسخه `v0.2.5`

## مشخصات انتشار

- **Package:** `@amirreza4710/megaman-mcp`
- **Version:** `0.2.5`
- **Release date:** `2026-12-08`
- **MCP server name:** `io.github.amirreza4710/megaman-mcp`
- **Transport:** `stdio`
- **Node.js:** `>=22`
- **License:** MIT
- **npm registry:** `https://registry.npmjs.org/`
- **Tag:** `v0.2.5`

نسخه `v0.2.5` بر پایهٔ metadata همگام‌شده در `package.json`، `server.json`، `mcp-manifest.json`، `docs/release-manifest.json` و `CHANGELOG.md` تهیه شده است.

## خلاصه

`v0.2.5` قابلیت تحلیل کامل‌تر تعارض‌های rule را به `megaman lint` اضافه می‌کند. این نسخه ruleها را در ساختارهای رایج IDE به‌صورت بازگشتی پیدا می‌کند، تعارض‌های فارسی را پس از نرمال‌سازی حروف و ZWNJ تشخیص می‌دهد، برای تعارض‌ها راهنمای `Keep:` یا `Fix:` ارائه می‌کند و drift فایل‌هایی را که hash ندارند به‌صورت `drifted` گزارش می‌دهد.

## تغییرات

### Added

- **Full conflict scan (Phase 2):**
  - کشف بازگشتی ruleها در `.cursor/rules/`، `.claude/` و زیرشاخه‌ها.
  - پشتیبانی از فایل‌های `*.mdc` و `.cursorrules`.
  - تشخیص ruleهای فارسی با جفت‌های واژگانی مانند `همیشه/هرگز` و `باید/نباید`.
  - نرمال‌سازی تفاوت‌های `ی`، `ک` و ZWNJ پیش از تحلیل.
  - تشخیص paraphrase با concept matching.
  - تولید recommendation برای هر conflict با راهنمای `Keep:` و `Fix:` در خروجی `megaman lint`.
  - گزارش hash-missing drift با وضعیت `drifted` به‌جای `untracked`.
  - حذف targetهای adapter تولیدشده از scan؛ بنابراین `CLAUDE.md` و `.agent/rules/megaman-core.md` دیگر به‌صورت تکراری گزارش نمی‌شوند.

### Fixed

- نتیجهٔ concept matching دیگر به این وابسته نیست که `similarityThreshold` به‌صورت صریح ارسال شده باشد. مقدار threshold در هر دو حالت رفتار یکسان دارد.

### منبع تولید و تطبیق

بخش‌های `Added` و `Fixed` این سند با بخش نسخهٔ `0.2.5` در [`CHANGELOG.md`](../CHANGELOG.md) تطبیق داده شده‌اند. تعداد ابزارها، وضعیت approval و commandهای CLI از [`docs/release-manifest.json`](release-manifest.json) خوانده شده‌اند. برای نسخه‌های بعدی از [RELEASE_NOTES_TEMPLATE.md](RELEASE_NOTES_TEMPLATE.md) استفاده کنید.

## قراردادهای MCP و CLI

این release شامل **۹ ابزار MCP** است:

| Tool | Approval |
|---|---:|
| `read_megaman_doc` | خیر |
| `sync_megaman_branch` | بله |
| `get_project_status` | خیر |
| `search_knowledge` | خیر |
| `get_related_notes` | خیر |
| `create_handoff` | خیر |
| `resume_latest_handoff` | خیر |
| `check_rule_drift` | خیر |
| `audit_rule_conflicts` | خیر |

دستورهای CLI ثبت‌شده در release manifest عبارت‌اند از:

```text
index
ui
sync
doctor
lint
handoff
```

نصب و اجرای package:

```bash
npx -y --registry=https://registry.npmjs.org @amirreza4710/megaman-mcp@0.2.5
```

## امنیت و انتشار

- package با مدل تهدید و سیاست امنیتی پروژه منتشر می‌شود:
  - [`THREAT_MODEL.md`](../THREAT_MODEL.md)
  - [`SECURITY.md`](../SECURITY.md)
  - [`SECURITY_ABUSE_CASES.md`](../SECURITY_ABUSE_CASES.md)
- `sync_megaman_branch` همچنان به approval صریح نیاز دارد.
- package به‌صورت عمومی از npm قابل نصب است.
- workflow انتشار GitHub Release، tarball npm و SBOM با CycloneDX را تولید می‌کند.
- npm Trusted Publishing با OIDC و provenance در زنجیرهٔ انتشار پروژه استفاده می‌شود.

## release checklist

### Metadata و قرارداد انتشار

- [x] نسخه در `package.json` برابر `0.2.5` است.
- [x] نسخه در `server.json` برابر `0.2.5` است.
- [x] نسخه در `mcp-manifest.json` برابر `0.2.5` است.
- [x] `docs/release-manifest.json` نسخه، ۹ ابزار و ۶ CLI command را ثبت می‌کند.
- [x] `CHANGELOG.md` بخش `0.2.5` را دارد.
- [x] `sync_megaman_branch` با `requires_approval: true` ثبت شده است.
- [x] نام package، نام MCP server و npm identifier با هم سازگارند.
- [x] tag `v0.2.5` ایجاد شده است.

### Build و تست

- [x] `npm ci` با lockfile موجود اجرا شده است.
- [x] `npm run build` موفق است.
- [x] `npm test -- --run` موفق است: `118` تست موفق و `2` تست skip.
- [x] `npm run sync:meta:check` موفق است.
- [x] `npm audit --audit-level=high` با `0 vulnerabilities` موفق است.
- [x] `git diff --check` موفق است.
- [x] release tarball smoke test وجود `dist/cli.js` و اجرای CLI را بررسی می‌کند.
- [x] تست‌های امنیتی path traversal، command injection، secrets، DoS و prompt injection فعال هستند.

### Package و artifactها

- [x] `dist/index.js` و `dist/cli.js` در package منتشرشده قرار دارند.
- [x] `server.json` و `mcp-manifest.json` در tarball قرار دارند.
- [x] `README.md`، `README.en.md` و `README.ar.md` در package قرار دارند.
- [x] `templates/BOOT.template.md` در package قرار دارد.
- [x] archive با `npm pack` تولید می‌شود.
- [x] SBOM با CycloneDX تولید و به GitHub Release پیوست می‌شود.
- [x] npm provenance از مسیر OIDC فعال است.

### CI و انتشار عملیاتی

- [x] CI روی `ubuntu-24.04` و `windows-latest` تعریف شده است.
- [x] matrix با `fail-fast: false` اجرا می‌شود.
- [x] workflow انتشار فقط برای tagهای پایدار `v*.*.*` اجرا می‌شود.
- [x] workflow انتشار تطابق tag با `package.json` را بررسی می‌کند.
- [x] GitHub Release با tarball و SBOM ساخته می‌شود.
- [x] npm package با دسترسی عمومی منتشر می‌شود.
- [x] لینک نصب نسخه در release body ثبت می‌شود.

## معیارهای پذیرش پس از انتشار

```bash
npm view @amirreza4710/megaman-mcp@0.2.5 version
npm view @amirreza4710/megaman-mcp@0.2.5 dist.tarball
npm view @amirreza4710/megaman-mcp@0.2.5 dist.integrity
npx -y @amirreza4710/megaman-mcp@0.2.5 --help
```

در Windows PowerShell:

```powershell
npm view @amirreza4710/megaman-mcp@0.2.5 version
npm view @amirreza4710/megaman-mcp@0.2.5 dist.tarball
npm view @amirreza4710/megaman-mcp@0.2.5 dist.integrity
npx -y @amirreza4710/megaman-mcp@0.2.5 --help
```

## مرز محتوای این release

commitهای cross-platform مانند portable tarball extraction، matrix ویندوز/لینوکس و اصلاح oversized WebUI request پس از tag `v0.2.5` توسعه یافته‌اند. این موارد در release notes نسخهٔ بعدی یا مستند معماری cross-platform ثبت می‌شوند و بخشی از محتوای تاریخی `v0.2.5` نیستند.

## منابع داخلی

- [RELEASE_NOTES_TEMPLATE.md](RELEASE_NOTES_TEMPLATE.md)
- [NEXT_STEPS_CHECKLIST_v0.2.5.md](NEXT_STEPS_CHECKLIST_v0.2.5.md)
- [`CHANGELOG.md`](../CHANGELOG.md)
- [`package.json`](../package.json)
- [`server.json`](../server.json)
- [`mcp-manifest.json`](../mcp-manifest.json)
- [`docs/release-manifest.json`](release-manifest.json)
- [`THREAT_MODEL.md`](../THREAT_MODEL.md)
- [`SECURITY.md`](../SECURITY.md)
- [`SECURITY_ABUSE_CASES.md`](../SECURITY_ABUSE_CASES.md)
