# معماری Cross-Platform و سازگاری Windows/Linux

> وضعیت سند: هم‌تراز با `@amirreza4710/megaman-mcp@0.2.5`
>
> آخرین بازبینی: 2026-12-19
>
> دامنه: Node.js `>=22`، TypeScript، CLI، MCP Server، RAG، sync، linter، WebUI و CI

## ۱. هدف و اصول معماری

Megaman یک ابزار **local-first** است که باید روی Linux و Windows رفتار یکسانی در قراردادهای اصلی داشته باشد، بدون آن‌که دادهٔ workspace را به سرویس خارجی ارسال کند. تفاوت‌های سیستم‌عامل باید در لایهٔ adapter یا boundary مدیریت شوند و نباید به قرارداد MCP، ساختار index، خروجی CLI یا فرمت اسناد نشت کنند.

اصول اجباری سازگاری عبارت‌اند از:

1. مسیرهای filesystem با APIهای `node:path` ساخته شوند، نه با الحاق رشته‌ای.
2. مسیرهای داخلی قابل‌ذخیره و قابل‌انتقال، پس از محاسبه با `path.relative` به POSIX (`/`) نرمال شوند.
3. محتوای Markdown پیش از hash، drift detection و merge با `normalizeLineEndings` به LF نرمال شود.
4. subprocessها با executable و آرگومان‌های جداگانه اجرا شوند؛ ورودی کاربر نباید وارد shell interpolation شود.
5. تست‌ها از `os.tmpdir()` و temporary workspace استفاده کنند و به مسیر ثابت `/tmp` یا drive مشخص وابسته نباشند.
6. تفاوت‌های واقعی Windows، مانند `npm.cmd`، executable bit، CRLF و permission مربوط به symlink، صریح و قابل‌آزمون باشند.
7. هیچ workaround پلتفرمی نباید کنترل امنیتی را ضعیف کند؛ portability جایگزین path validation، allowlist یا approval contract نیست.

## ۲. لایه‌های cross-platform پروژه

| لایه | قرارداد مشترک | تفاوت پلتفرمی مدیریت‌شده |
|---|---|---|
| CLI | commandها و exit codeها | مسیر package، Git hook و executable npm |
| MCP | schema، structured errors و tool names | filesystem و Git process پشت tool |
| Sync/Linter | relative pathهای پایدار و hash یکسان | separator و پایان‌خط فایل |
| RAG | index و graph با مسیرهای relative | temp directory و path resolution |
| WebUI | HTTP status و JSON response | socket/network stream و رفتار fetch |
| Release test | package contents و اجرای CLI | استخراج archive و اجرای npm |
| CI | Node 22، build، test و metadata check | runnerهای `ubuntu-24.04` و `windows-latest` |

## ۳. قرارداد مسیرها و path separator

### ۳.۱ ساخت مسیر

برای مسیر filesystem همیشه از `path.join`، `path.resolve`، `path.relative` و `path.dirname` استفاده کنید:

```ts
const notePath = path.join(workspaceRoot, "docs", "note.md");
const absolute = path.resolve(workspaceRoot, relativePath);
const portable = path.relative(workspaceRoot, absolute).split(path.sep).join("/");
```

این الگو روی Linux مسیرهایی مانند `/home/runner/workspace/docs/note.md` و روی Windows مسیرهایی مانند `C:\\workspace\\docs\\note.md` را درست مدیریت می‌کند.

از این الگوها استفاده نکنید:

```ts
// نادرست: به separator و escaping وابسته است.
const file = workspaceRoot + "/docs/" + name;

// نادرست: ممکن است traversal یا absolute path را پنهان کند.
const file = path.join(workspaceRoot, userInput);
```

هر مسیر ورودی کاربر باید قبل از resolve شدن اعتبارسنجی شود. `path.join` به‌تنهایی کنترل امنیتی نیست.

### ۳.۲ مسیرهای ذخیره‌شونده

مسیرهای داخل index، graph، telemetry، گزارش sync و manifest باید relative و portable باشند. قبل از ذخیره:

```ts
const relative = path.relative(rootDir, fullPath).split(path.sep).join("/");
```

در ورودی‌های امنیتی، هر دو خانوادهٔ مسیر باید بررسی شوند:

- `path.posix.isAbsolute(value)` برای `/etc/passwd` و مسیرهای POSIX
- `path.win32.isAbsolute(value)` برای `C:\\...` و UNC pathها
- segmentهای `..` پس از تبدیل backslash به slash
- prefix containment بعد از `path.resolve`
- symlink containment با `realpath` در مسیرهای موجود

### ۳.۳ مسیرهای Windows که باید تست شوند

تست‌های path باید حداقل این موارد را پوشش دهند:

```text
C:\Users\runner\workspace\docs\note.md
C:/Users/runner/workspace/docs/note.md
\\server\share\workspace\note.md
..\..\outside.md
/absolute/posix-style.md
```

هیچ‌یک از absolute pathها یا traversal pathها نباید به‌عنوان relative Markdown path پذیرفته شوند.

## ۴. پایان‌خط، encoding و Markdown

### ۴.۱ سیاست پایان‌خط

- فرمت canonical برای hash و منطق sync: LF (`\n`)
- ورودی قابل‌قبول: LF، CRLF (`\r\n`) و در صورت نیاز CR قدیمی
- خروجی منطقی adapterها: محتوای نرمال‌شده با LF
- `.gitattributes` باید فایل‌های متنی را با `eol=lf` نگه دارد، اما parser نباید فقط به checkout configuration وابسته باشد.

نرمال‌سازی باید پیش از این عملیات انجام شود:

- محاسبهٔ SHA-256
- تشخیص drift
- merge کردن `CLAUDE.md`
- parsing frontmatter
- مقایسهٔ محتوای موجود و جدید

### ۴.۲ BOM و CRLF

WebUI frontmatter باید UTF-8 BOM و CRLF را بپذیرد و در مدل داخلی به LF تبدیل کند. regression test مربوط به این قرارداد در `tests/webui/frontmatter-crlf.test.ts` قرار دارد.

برای آزمایش دستی در PowerShell:

```powershell
$content = "---`r`ntype: rule`r`n---`r`n# Windows note"
[IO.File]::WriteAllText("$PWD\crlf-note.md", $content, [Text.UTF8Encoding]::new($false))
```

برای آزمایش دستی در Linux:

```bash
printf '%s\r\n' '---' 'type: rule' '---' '# Linux note' > crlf-note.md
```

نباید از مقایسهٔ خام string برای تشخیص sync استفاده شود؛ مقایسه باید روی محتوای normalize‌شده انجام شود.

### ۴.۳ خروجی و فایل‌های تولیدی

فایل‌های تولیدشده باید:

- با encoding UTF-8 نوشته شوند.
- پایان‌خط پایدار داشته باشند.
- از `path.dirname` برای ساخت parent directory استفاده کنند.
- در تست، با `readFile` و محتوای normalize‌شده بررسی شوند.
- در cleanup، حتی پس از failure نیز حذف شوند.

## ۵. subprocess، npm و Git

### ۵.۱ اصل امنیتی

فرمان‌های سیستمی باید با executable و آرگومان‌های جداگانه اجرا شوند:

```ts
execFileSync("git", ["add", "file.txt"], { cwd });
```

از این موارد پرهیز کنید:

```ts
// shell interpolation و ترکیب ورودی‌ها ممنوع است.
execSync(`git pull origin ${branchName}`);
```

برای branchهای MCP، allowlist و approval contract همچنان در server اعمال می‌شوند. اجرای `git pull` فقط پس از approval صریح host مجاز است.

### ۵.۲ تفاوت npm در Windows

فایل `npm.cmd` روی Windows یک command wrapper است و اجرای مستقیم آن با `execFileSync("npm.cmd", ...)` می‌تواند `EINVAL` ایجاد کند. برای تست tarball، روش portable پروژه این است:

```ts
if (process.platform === "win32") {
  const npmExecPath = process.env.npm_execpath;
  return execFileSync(process.execPath, [npmExecPath, "pack", "--json", "--ignore-scripts"], options);
}

return execFileSync("npm", ["pack", "--json", "--ignore-scripts"], options);
```

این روش:

- shell interpolation ندارد.
- به اجرای مستقیم `.cmd` وابسته نیست.
- همان Node.js runner را برای npm استفاده می‌کند.
- با Node.js 22 و npm در GitHub Actions سازگار است.

### ۵.۳ Git hook و executable bit

روی Linux/macOS، hook باید executable bit داشته باشد. روی Windows، Git hook به‌صورت فایل در `.git/hooks` ایجاد می‌شود و executable bit POSIX معیار قابل‌اعتمادی نیست. تست باید این تفاوت را صریحاً لحاظ کند:

- Linux: بررسی `mode & 0o111`
- Windows: بررسی وجود فایل و محتوای marker
- هر دو: عدم overwrite کردن hook بیگانه و idempotent بودن اجرای دوم

### ۵.۴ تست‌های Git

تست‌های Git نباید به `&&` یا shell خاص وابسته باشند. عملیات را جداگانه اجرا کنید:

```ts
execFileSync("git", ["init"], { cwd: repo });
execFileSync("git", ["add", "file.txt"], { cwd: repo });
execFileSync("git", ["commit", "-m", "init"], { cwd: repo });
```

## ۶. WebUI و رفتار HTTP روی Windows

WebUI فقط روی `127.0.0.1` bind می‌شود و باید روی هر دو سیستم‌عامل status code و JSON یکسان برگرداند.

### ۶.۱ oversized body

محدودیت `MAX_JSON_BODY_BYTES` برابر 1 MiB است. هنگام عبور body از limit:

1. stream باید drain شود.
2. سرور باید منتظر پایان دریافت body بماند.
3. سپس پاسخ `413 Payload Too Large` ارسال شود.
4. هیچ فایل جدیدی نباید ساخته شود.

ارسال پاسخ پیش از پایان stream روی Windows می‌تواند در Node fetch با `ECONNRESET` دیده شود؛ به همین دلیل parser در `src/webui/server/routes.ts` پاسخ را پس از drain کردن request صادر می‌کند.

### ۶.۲ symlink و permission

تست symlink ممکن است روی Windows به Developer Mode یا permission اضافی نیاز داشته باشد. اصل امنیتی ثابت است: نوشتن از مسیر symlink شده به خارج از workspace باید رد شود. اگر runner Windows capability ساخت symlink نداشت، آن بخش باید با skip تشخیصی و پیام روشن مدیریت شود؛ نباید حفاظت امنیتی حذف یا ضعیف شود.

### ۶.۳ پورت و fallback

خطاهای `EACCES` و `EADDRINUSE` باید با fallback پورت مدیریت شوند. تست‌ها باید از `port: 0` برای تخصیص پورت آزاد استفاده کنند و به پورت ثابت وابسته نباشند.

## ۷. release tarball و package smoke test

تست `tests/release/npm-tarball.test.ts` قرارداد زیر را بررسی می‌کند:

1. اجرای `npm pack --json --ignore-scripts`
2. پشتیبانی از شکل‌های خروجی npm 10 و npm 12
3. استخراج archive با API package `tar`
4. عدم استفاده از executable سیستم `tar`
5. وجود `dist/cli.js`
6. اجرای CLI از package استخراج‌شده
7. پاک‌سازی archive و temporary directory در `finally`

استخراج با API package باعث می‌شود تست به GNU tar، BSD tar یا tar موجود در Windows وابسته نباشد.

## ۸. CI و matrix رسمی

Workflow رسمی در `.github/workflows/ci.yml` از matrix زیر استفاده می‌کند:

```yaml
strategy:
  fail-fast: false
  matrix:
    os: [ubuntu-24.04, windows-latest]
```

هر runner این مراحل را اجرا می‌کند:

```text
npm ci
npm run build
npm test
npm run sync:meta:check
```

`Security` شامل CodeQL، npm audit و Gitleaks روی Ubuntu اجرا می‌شود؛ این تفکیک برای جلوگیری از اجرای تکراری کنترل‌های امنیتی و حفظ رفتار پایدار tooling انجام شده است.

آخرین اجرای کامل موفق cross-platform:

- commit: `97cf14b`
- CI: [Run #50402134220](https://github.com/amirreza4710/megaman/actions/runs/50402134220)
- Ubuntu: موفق
- Windows: موفق

## ۹. اجرای محلی روی Linux

پیش‌نیازها:

- Node.js `22+`
- npm
- Git

دستور کامل:

```bash
npm ci
npm run build
npm test -- --run
npm run sync:meta:check
npm audit --audit-level=high
```

اجرای فقط تست‌های cross-platform حساس:

```bash
npm test -- --run \
  tests/release/npm-tarball.test.ts \
  tests/webui/frontmatter-crlf.test.ts \
  tests/webui/webui-server.test.ts \
  tests/cli/update-checker.test.ts \
  tests/handoff/phase1-auto-handoff.test.ts \
  tests/sync/ruleSync.test.ts
```

## ۱۰. اجرای محلی روی Windows PowerShell

در PowerShell:

```powershell
npm ci
npm run build
npm test -- --run
npm run sync:meta:check
npm audit --audit-level=high
```

اجرای تست‌های حساس:

```powershell
npm test -- --run `
  tests/release/npm-tarball.test.ts `
  tests/webui/frontmatter-crlf.test.ts `
  tests/webui/webui-server.test.ts `
  tests/cli/update-checker.test.ts `
  tests/handoff/phase1-auto-handoff.test.ts `
  tests/sync/ruleSync.test.ts
```

برای بررسی متغیر npm در Windows:

```powershell
Write-Host "Node: $(node --version)"
Write-Host "npm:  $(npm --version)"
Write-Host "npm_execpath: $env:npm_execpath"
Get-Command node
Get-Command npm
```

## ۱۱. عیب‌یابی سریع

### `spawnSync npm.cmd EINVAL`

نشانهٔ اجرای مستقیم `npm.cmd` با `execFileSync` است. تست باید از `process.execPath` و `process.env.npm_execpath` استفاده کند و command را با shell interpolation اجرا نکند.

### `ECONNRESET` در تست body بزرگ

معمولاً پاسخ پیش از drain کامل request ارسال شده است. بررسی کنید parser ابتدا `req.resume()` را فعال کند، تا event `end` صبر کند و بعد `413` صادر شود.

### شکست به‌دلیل separator

بررسی کنید:

- آیا مسیر با `path.join` ساخته شده است؟
- آیا مسیر ذخیره‌شونده با `path.sep` به `/` تبدیل شده است؟
- آیا validator هم POSIX absolute path و هم Windows/UNC path را رد می‌کند؟
- آیا تست به‌اشتباه `/tmp` یا `/home/...` را assert می‌کند؟

### شکست به‌دلیل CRLF/LF

بررسی کنید:

- آیا input پیش از hash normalize شده است؟
- آیا BOM حذف شده است؟
- آیا خروجی با `\n` مقایسه می‌شود؟
- آیا `.gitattributes` و parser هر دو در نظر گرفته شده‌اند؟

### failure در symlink روی Windows

ابتدا capability و permission runner را بررسی کنید. اگر ساخت symlink ممکن نیست، تست باید skip تشخیصی داشته باشد؛ حفاظت path containment نباید حذف شود.

## ۱۲. چک‌لیست review برای تغییرات آینده

- [ ] هیچ مسیر filesystem با الحاق رشته‌ای ساخته نشده است.
- [ ] مسیرهای relative ذخیره‌شده با `/` نرمال شده‌اند.
- [ ] `path.win32.isAbsolute` و `path.posix.isAbsolute` در ورودی‌های امنیتی بررسی شده‌اند.
- [ ] CRLF، LF و BOM تست شده‌اند.
- [ ] subprocessها با `execFile`/`execFileSync` و آرگومان‌های جداگانه اجرا می‌شوند.
- [ ] `npm.cmd` روی Windows به‌صورت مستقیم با `execFileSync` فراخوانی نشده است.
- [ ] تست‌ها از `os.tmpdir()` و cleanup در `finally` استفاده می‌کنند.
- [ ] تست WebUI برای oversized body پاسخ پایدار `413` دارد.
- [ ] تست tarball به `tar` سیستم وابسته نیست.
- [ ] workflow CI روی Ubuntu و Windows اجرا می‌شود.
- [ ] تغییرات با `npm run build`، `npm test`، `npm run sync:meta:check` و `npm audit --audit-level=high` بررسی شده‌اند.
