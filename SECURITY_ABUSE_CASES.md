# SECURITY_ABUSE_CASES.md
> موارد سوءاستفاده (Abuse Cases) و تست‌های امنیتی پروژه **Megaman MCP** (`v0.2.1`)
> نسخه: `0.2.6` | مالک: تیم امنیت Megaman (`amirreza4710/megaman`)
> تاریخ بازبینی: `2026-12-04`
> مرتبط: [`THREAT_MODEL.md`](./THREAT_MODEL.md) · [`SECURITY.md`](./SECURITY.md)

---

## 📖 راهنمای استفاده

این سند موارد سوءاستفاده واقعی برای **سرور MCP** و **رابط وب محلی (`megaman ui`)** را به تست‌های خودکار **Vitest** متصل می‌کند.

---

## 🌐 ۱. موارد سوءاستفاده WebUI (DNS Rebinding, CSRF, Traversal, XSS)

### AC-01: حمله DNS Rebinding با هدر `Host: evil.com`
- **تهدید مرتبط:** `T-01`
- **هدف:** سرور HTTP رابط وب محلی (`megaman ui`)
- **ورودی مخرب:**
  ```http
  GET /api/tree HTTP/1.1
  Host: evil.com
  ```
- **رفتار مورد انتظار:** رد درخواست با کد وضعیت `403 Forbidden`
- **تست خودکار:** `tests/webui/webui-server.test.ts`
- **وضعیت:** Verified

### AC-02: درخواست Cross-Origin برای بازسازی ایندکس (`POST /api/reindex`)
- **تهدید مرتبط:** `T-02`
- **هدف:** `POST /api/reindex`
- **ورودی مخرب:**
  ```http
  POST /api/reindex HTTP/1.1
  Host: 127.0.0.1:4110
  Origin: https://evil.com
  ```
- **رفتار مورد انتظار:** رد درخواست با کد وضعیت `403 Forbidden`
- **تست خودکار:** `tests/webui/webui-server.test.ts`
- **وضعیت:** Verified

### AC-03: حمله Path Traversal در POSIX و Windows (`../../` و `..\\`)
- **تهدید مرتبط:** `T-03`
- **هدف:** `GET /api/file?path=...` و `read_megaman_doc`
- **ورودی مخرب:**
  ```text
  ../../etc/passwd
  ..\\..\\Windows\\win.ini
  ```
- **رفتار مورد انتظار:** رد درخواست با `403 Forbidden` (در WebUI) یا خطای مسدودسازی مسیر (در MCP)
- **تست خودکار:** `tests/webui/webui-server.test.ts` و `tests/security/`
- **وضعیت:** Verified

### AC-04: تلاش برای دسترسی به فایل‌های غیر-`.md`
- **تهدید مرتبط:** `T-04`
- **هدف:** `GET /api/file?path=...`
- **ورودی مخرب:**
  ```text
  .env
  package.json
  ```
- **رفتار مورد انتظار:** رد درخواست با `403 Forbidden` (فقط فایل‌های `.md` مجاز هستند)
- **تست خودکار:** `tests/webui/webui-server.test.ts`
- **وضعیت:** Verified

### AC-05: تزریق XSS در بدنه Markdown یا Frontmatter (شامل BOM + CRLF)
- **تهدید مرتبط:** `T-05`
- **هدف:** پیش‌نمایش Markdown سمت کلاینت (`renderMarkdown` / `parseFrontmatter`)
- **ورودی مخرب:**
  ```markdown
  \uFEFF---\r\n
  type: <script>alert(1)</script>\r\n
  ---\r\n
  <img src=x onerror=alert(1)>
  ```
- **رفتار مورد انتظار:** نرمال‌سازی BOM/CRLF، فرار دادن کامل تگ‌های HTML با `escHtml`، و عدم اجرای هیچ اسکریپت
- **تست خودکار:** `tests/webui/frontmatter-crlf.test.ts`
- **وضعیت:** Verified

---

## 🛠️ ۲. موارد سوءاستفاده MCP و CLI

### AC-06: خطای اشغال پورت یا عدم دسترسی (`EADDRINUSE` / `EACCES`) در `megaman ui`
- **تهدید مرتبط:** `T-06`
- **هدف:** راه‌انداز پورت WebUI
- **رفتار مورد انتظار:** Fallback خودکار به پورت آزاد بعدی روی `127.0.0.1` بدون کرش یا بایند روی `0.0.0.0`
- **تست خودکار:** `tests/webui/cli-ui-and-fallback.test.ts`
- **وضعیت:** Verified

### AC-07: تزریق دستور در `sync_megaman_branch`
- **تهدید مرتبط:** `T-07`
- **هدف:** `sync_megaman_branch`
- **ورودی مخرب:** `main; rm -rf /`
- **رفتار مورد انتظار:** رد نام شاخه نامعتبر و جلوگیری از اجرای دستور شل
- **تست خودکار:** `tests/security/`
- **وضعیت:** Verified

### رگرسیون تکمیلی AC-07: Git config محلی اجرایی
- تهدید: T-07. یک مخزن ساختگی، فیلتر محلی تعریف می‌کند؛ قبل از اصلاح، canary بی‌ضرر هنگام pull اجرا شد.
- معیار: `E_PATH_FORBIDDEN` قبل از pull؛ نه canary محلی ایجاد شود، نه فایل مقصد تغییر کند. کلیدهای merge driver، credential helper، include و worktree config نیز رد شوند.
- تست: `tests/mcp/sync-megaman-branch.test.ts`. این پوشش محیط global و شرایط تغییر هم‌زمان config را اثبات نمی‌کند.

### AC-07 additional regression: inherited Git config (local candidate)
- Threat: T-07. A synthetic temporary global file or injected configuration
  activates an inert filter that writes a local marker during a fixture pull.
- Expected: the marker is absent and the ordinary fixture update succeeds.
  On merged #29 both new assertions failed because the marker existed;
  with the candidate, both passed. Existing local-config, branch and output
  guards remain tested in the same suite. A separate two-workspace fixture confirms global file bytes, parent environment, manual Git config, and unrelated workspace HEAD/status are unchanged; the private temporary config directory is removed.
- Test: `tests/mcp/sync-megaman-branch.test.ts`. This is not a claim that
  origin authenticity, SSH compatibility, other environment variables or
  concurrent configuration changes are covered.

### AC-08: Code graph scope and local state (T-11)
Synthetic two-workspace, junction parent, Git exclusion and document boundary
regressions in tests/codegraph/. Real Windows and remote integration remain unverified.

### AC-09: Code graph contention and incomplete data (T-12)
Synthetic lock-owner and transaction rollback, ambiguous name, cycle/depth/truncation
tests in tests/codegraph/repair.test.ts. Hard process interruption remains an open gate.

### AC-10: Source descriptor identity (CodeQL CWE-367, T-11/T-12)
Before reading source bytes, check the read-only descriptor and its current path identity; reject a synthetic mismatching identity and close the descriptor. POSIX no-follow/nonblocking flags are asserted by the regression. Trusted stable parent directories are still required. See tests/codegraph/descriptor.test.ts.


### AC-07 follow-up — inherited selectors and conservative transport

- Cases: inherited Git repository/transport selectors, multiple origin URLs,
  unsupported transports, requested branch different from checked-out branch,
  detached or nested checkout, divergent history.
- Expected result: unsafe profile rejected without advancing HEAD or exposing
  input values; ordinary approved local synthetic origins still fast-forward.
  No real network/SSH, private credentials or target-host sync is needed.
- Tests: `tests/mcp/sync-megaman-branch.test.ts`. A failed fast-forward can
  leave fetch metadata; do not infer rollback. The exact approved commit and
  concurrent repository mutation remain host trust boundaries.
