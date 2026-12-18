# یادداشت انتشار نسخه `0.2.6`

## مشخصات انتشار

| فیلد | مقدار |
|---|---|
| Package | `@amirreza4710/megaman-mcp` |
| Version | `0.2.6` |
| Release date | `2026-12-19` |
| MCP server name | `io.github.amirreza4710/megaman-mcp` |
| Transport | `stdio` |
| Runtime | `Node.js >= 22` |
| Tag | `v0.2.6` |
| Registry | `https://registry.npmjs.org` |

**منابع metadata:** `package.json`، `server.json`، `mcp-manifest.json` و `docs/release-manifest.json`.

## خلاصه

نسخهٔ `0.2.6` مسیر شروع کاربران تازه‌کار را در CLI ساده‌تر می‌کند. اجرای `megaman` بدون آرگومان یا با `help`، `--help` و `-h` اکنون توضیح فرمان‌ها، گزینه‌های مهم، مسیر پیشنهادی شروع و مثال‌های عملی را نمایش می‌دهد.

## تغییرات استخراج‌شده از CHANGELOG

### Changed

- بهبود راهنمای CLI برای کاربران تازه‌کار در `megaman`، `megaman help`، `megaman --help` و `megaman -h`.
- اضافه‌شدن توضیح فرمان‌ها، گزینه‌های مهم، مسیر پیشنهادی اجرای اولیه و مثال‌های عملی.

## metadata و قرارداد ابزارها

- **تعداد ابزارهای MCP:** `9`
- **تعداد commandهای CLI:** `6`
- **ابزارهای نیازمند approval:** `sync_megaman_branch`
- **Transport:** `stdio`
- **منبع اصلی فهرست ابزارها:** `docs/release-manifest.json`

### فهرست ابزارهای MCP

| Tool | Approval |
|---|---|
| `read_megaman_doc` | no |
| `sync_megaman_branch` | yes |
| `get_project_status` | no |
| `search_knowledge` | no |
| `get_related_notes` | no |
| `create_handoff` | no |
| `resume_latest_handoff` | no |
| `check_rule_drift` | no |
| `audit_rule_conflicts` | no |

### فرمان‌های CLI

```text
index
ui
sync
doctor
lint
handoff
```

## checklist انتشار

### Metadata

- [x] نسخهٔ `package.json` با `server.json` یکسان است.
- [x] نسخهٔ `mcp-manifest.json` و `docs/release-manifest.json` یکسان است.
- [x] بخش نسخه در `CHANGELOG.md` وجود دارد.
- [x] تعداد ابزارها و approvalها با manifest تطبیق دارد.
- [ ] tag با نسخهٔ package یکسان است؛ پس از ایجاد tag تکمیل شود.

### Build و test

- [x] `npm ci`
- [x] `npm run build`
- [x] `npm test`
- [x] `npm run sync:meta:check`
- [x] `npm audit --audit-level=high`
- [x] `git diff --check`

### Package و امنیت

- [x] `npm pack` و release tarball smoke test
- [x] وجود `dist/cli.js` و `dist/index.js`
- [x] وجود manifestها و READMEهای موردنیاز در tarball
- [ ] تولید SBOM توسط workflow `Release`
- [ ] بررسی provenance پس از publish
- [ ] بررسی نهایی CodeQL و Gitleaks در GitHub Actions

### CI و انتشار

- [ ] CI روی `ubuntu-24.04` و `windows-latest` سبز است.
- [ ] workflow انتشار تطابق tag و package version را تأیید کرده است.
- [ ] GitHub Release ساخته شده است.
- [ ] package روی registry قابل دریافت است.
- [ ] نصب با `npx` و اجرای `--help` تأیید شده است.

## معیار پذیرش پس از انتشار

```powershell
npm view @amirreza4710/megaman-mcp@0.2.6 version
npm view @amirreza4710/megaman-mcp@0.2.6 dist.tarball
npm view @amirreza4710/megaman-mcp@0.2.6 dist.integrity
npx -y @amirreza4710/megaman-mcp@0.2.6 --help
```
