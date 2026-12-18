# یادداشت انتشار نسخه `[VERSION]`

> این فایل template است. مقدارهای داخل براکت را از `package.json`، `server.json`، `mcp-manifest.json`، `docs/release-manifest.json` و بخش نسخهٔ متناظر در `CHANGELOG.md` پر کنید.

## مشخصات انتشار

| فیلد | مقدار |
|---|---|
| Package | `[PACKAGE_NAME]` |
| Version | `[VERSION]` |
| Release date | `[RELEASE_DATE]` |
| MCP server name | `[MCP_SERVER_NAME]` |
| Transport | `[TRANSPORT]` |
| Runtime | `[NODE_VERSION]` |
| Tag | `[TAG]` |
| Registry | `[REGISTRY]` |

**منابع metadata:** `package.json`، `server.json`، `mcp-manifest.json` و `docs/release-manifest.json`.

## خلاصه

[در یک پاراگراف، مهم‌ترین ارزش این نسخه برای کاربر و تیم را توضیح دهید.]

## تغییرات استخراج‌شده از CHANGELOG

### Added

[تمام موارد بخش `Added` نسخهٔ متناظر در `CHANGELOG.md` را اینجا منتقل کنید. هر مورد را به زبان قابل‌فهم برای کاربر خلاصه کنید، اما نام فایل‌ها، commandها و identifierها را تغییر ندهید.]

### Fixed

[تمام موارد بخش `Fixed` نسخهٔ متناظر در `CHANGELOG.md` را اینجا منتقل کنید.]

### Changed

[در صورت وجود، موارد بخش `Changed` را اضافه کنید. اگر وجود ندارد، این بخش را حذف کنید.]

### Security

[در صورت وجود، موارد بخش `Security` را اضافه کنید و به `THREAT_MODEL.md` و `SECURITY.md` ارجاع دهید.]

## metadata و قرارداد ابزارها

- **تعداد ابزارهای MCP:** `[TOOL_COUNT]`
- **تعداد commandهای CLI:** `[CLI_COMMAND_COUNT]`
- **ابزارهای نیازمند approval:** `[APPROVAL_TOOLS]`
- **Transport:** `[TRANSPORT]`
- **منبع اصلی فهرست ابزارها:** `docs/release-manifest.json`

### فهرست ابزارهای MCP

| Tool | Approval |
|---|---|
| `[TOOL_1]` | `[yes/no]` |
| `[TOOL_2]` | `[yes/no]` |

### فرمان‌های CLI

```text
[CLI_COMMAND_1]
[CLI_COMMAND_2]
```

## checklist انتشار

### Metadata

- [ ] نسخهٔ `package.json` با `server.json` یکسان است.
- [ ] نسخهٔ `mcp-manifest.json` و `docs/release-manifest.json` یکسان است.
- [ ] بخش نسخه در `CHANGELOG.md` وجود دارد.
- [ ] تعداد ابزارها و approvalها با manifest تطبیق دارد.
- [ ] tag با نسخهٔ package یکسان است.

### Build و test

- [ ] `npm ci`
- [ ] `npm run build`
- [ ] `npm test -- --run`
- [ ] `npm run sync:meta:check`
- [ ] `npm audit --audit-level=high`
- [ ] `git diff --check`

### Package و امنیت

- [ ] `npm pack` و release tarball smoke test
- [ ] وجود `dist/cli.js` و `dist/index.js`
- [ ] وجود manifestها و READMEهای موردنیاز در tarball
- [ ] تولید SBOM
- [ ] بررسی provenance و workflow انتشار
- [ ] بررسی CodeQL، Gitleaks و security tests

### CI و انتشار

- [ ] CI روی همهٔ runnerهای matrix سبز است.
- [ ] workflow انتشار تطابق tag و package version را تأیید کرده است.
- [ ] GitHub Release ساخته شده است.
- [ ] package روی registry قابل دریافت است.
- [ ] نصب با `npx` و اجرای command اصلی تأیید شده است.

## معیار پذیرش پس از انتشار

```bash
npm view [PACKAGE_NAME]@[VERSION] version
npm view [PACKAGE_NAME]@[VERSION] dist.tarball
npm view [PACKAGE_NAME]@[VERSION] dist.integrity
npx -y [PACKAGE_NAME]@[VERSION] --help
```

## منابع

- `CHANGELOG.md`
- `docs/release-manifest.json`
- `package.json`
- `server.json`
- `mcp-manifest.json`
- `THREAT_MODEL.md`
- `SECURITY.md`
