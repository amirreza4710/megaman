# THREAT_MODEL.md
> سند رسمی مدل تهدید پروژه **Megaman MCP** (`@amirreza4710/megaman-mcp`)
> نسخه: `0.3.0` | رویکرد: STRIDE + OWASP LLM Top 10
> مالک سند: تیم امنیت Megaman (`amirreza4710/megaman`)
> تاریخ بازبینی: `2026-12-04` | بازبینی بعدی: `2027-03-04`
> مرتبط: [`SECURITY.md`](./SECURITY.md) · [`SECURITY_ABUSE_CASES.md`](./SECURITY_ABUSE_CASES.md)

---

## 🎯 ۱. محدوده (Scope) — معماری واقعی `v0.2.5`

### در محدوده (In Scope)
این مدل تهدید **۳ سطح عملیاتی فعال** در نسخه `v0.2.5` را پوشش می‌دهد:

1. **سرور stdio MCP با ۹ ابزار (9-Tool Stdio MCP Server):**
   - ابزارهای هسته: `read_megaman_doc`، `get_project_status`، `sync_megaman_branch`
   - ابزارهای RAG محلی: `search_knowledge`، `get_related_notes`
   - ابزارهای همگام‌سازی و تحویل: `create_handoff`، `resume_latest_handoff`
   - ابزارهای کنترل قوانین: `check_rule_drift`، `audit_rule_conflicts`
2. **رابط وب محلی سخت‌سازی‌شده (Hardened Local WebUI — `megaman ui`):**
   - اتصال انحصاری به `127.0.0.1` (Loopback-only bind)
   - مکانیزم Fallback خودکار پورت در خطاهای `EACCES` و `EADDRINUSE`
   - محافظ پویای `Host` و `Origin` در برابر حملات **DNS Rebinding**
   - محافظ **Path Traversal** سازگار با POSIX و Windows با محدودیت اکید فقط برای فایل‌های `.md`
   - سیاست امنیتی محتوا (**Strict CSP**) و **صفر CDN خارجی / صفر تله‌متری**
   - پاک‌سازی سمت کلاینت (`escHtml`)، نرمال‌سازی BOM/CRLF در Frontmatter و جلوگیری از XSS
3. **زیرسیستم‌های محلی RAG، Git Handoff و Multi-IDE Sync:**
   - ایندکس محلی برداری/متنی بدون ارسال داده به ابر
   - همگام‌سازی امن شاخه‌های Git و فایل‌های تنظیمات IDEها

### خارج از محدوده (Out of Scope)
- زیرساخت GitHub و npm Registry (فرض بر امنیت پلتفرم + OIDC Provenance)
- کلاینت‌های میزبان MCP (Claude Desktop، Cursor، VS Code، Antigravity)
- امنیت فیزیکی و سیستم‌عامل دستگاه کاربر نهایی

---

## 🧭 ۲. دارایی‌ها (Assets)

| شناسه | دارایی | حساسیت | توضیح |
|-------|--------|--------|-------|
| A-01 | اسناد Markdown محلی (`*.md`) | متوسط | دانش فنی و قوانین پروژه |
| A-02 | مخزن Git و شاخه‌های کاری | بالا | دستکاری غیرمجاز = آلودگی تاریخچه کد |
| A-03 | فایل‌های حساس سیستم/پروژه (`.env`، `*.key`، `package.json`) | بحرانی | نباید از طریق MCP یا WebUI خوانده شوند |
| A-04 | یکپارچگی پکیج npm (`@amirreza4710/megaman-mcp`) | بالا | تضمین با OIDC Provenance |
| A-05 | نشست محلی مرورگر در `megaman ui` | بالا | محافظت در برابر DNS Rebinding و Cross-Origin CSRF |

---

## 🎭 ۳. ماتریس تهدیدها و کنترل‌های متناظر (Threats & Mitigations)

| شناسه | تهدید (STRIDE) | سطح درگیر | کنترل و کاهش ریسک (Mitigation) | مجموعه تست (Vitest) |
|-------|----------------|-----------|--------------------------------|----------------------|
| **T-01** | **DNS Rebinding** برای دسترسی به API محلی WebUI | WebUI | بررسی پویای هدرهای `Host` (فقط `127.0.0.1:<port>` / `localhost:<port>`) و `Origin`؛ رد درخواست‌های نامعتبر با `403 Forbidden` | `tests/webui/webui-server.test.ts` |
| **T-02** | **Cross-Origin CSRF** روی عملیات تغییردهنده (`POST /api/reindex`, `POST /api/file`) | WebUI | اعتبارسنجی سخت‌گیرانه هدر `Origin` در درخواست‌های `POST`/`PUT`/`DELETE` | `tests/webui/webui-server.test.ts` |
| **T-03** | **Path Traversal** (`../`, `..\\`, مسیر مطلق) برای خروج از ریشه اسناد | MCP + WebUI | نرمال‌سازی مسیر با `path.resolve`، بررسی پیشوند ریشه در POSIX و Windows، و مسدودسازی هرگونه خروج | `tests/webui/webui-server.test.ts`, `tests/security/` |
| **T-04** | **دسترسی به فایل‌های غیر-`.md`** (`.env`, `.git/config`, `secrets.json`) | WebUI + MCP | اعمال لیست سفید اکید پسوند `.md` در API فایل‌های WebUI و ابزارهای خواندن سند | `tests/webui/webui-server.test.ts` |
| **T-05** | **XSS در پیش‌نمایش Markdown / Frontmatter** | WebUI | فرار دادن تمام کاراکترهای HTML (`escHtml`) پیش از رندر، حذف BOM/CRLF پیش از پارس Frontmatter، و **Strict CSP** (`script-src 'self'` / بدون CDN خارجی) | `tests/webui/frontmatter-crlf.test.ts` |
| **T-06** | **افشای شبکه محلی (LAN Exposure)** | WebUI | بایند اجباری سرور HTTP فقط روی `127.0.0.1` و Fallback ایمن پورت در `EACCES`/`EADDRINUSE` | `tests/webui/cli-ui-and-fallback.test.ts` |
| **T-07** | **تزریق دستور (Command Injection) یا اجرای Git بدون رضایت** | MCP (`sync_megaman_branch`) | approval صریح میزبان برای هر invocation؛ نمایش branch و اثر عملیات پیش از call؛ اعتبارسنجی نام شاخه و اجرای بدون Shell Interpolation؛ پیش‌بررسی نام کلیدهای config محلی بدون include، رد تنظیمات خارج از پروفایل و محدودسازی transport | `tests/security/`, `tests/mcp/manifest-sync.test.ts`, `tests/mcp/sync-megaman-branch.test.ts` |
| **T-08** | **نشت داده یا تله‌متری ناخواسته** | کل سیستم | معماری ۱۰۰٪ محلی (Local-First)؛ صفر درخواست به سرورهای خارجی یا CDN | بازبینی کد + CSP |
| **T-09** | **دستکاری زنجیره تأمین (Supply Chain)** | npm / CI | انتشار خودکار از GitHub Actions با **npm OIDC Provenance** | `.github/workflows/` |
| **T-10** | **Prompt Injection در نتایج RAG** | MCP (`search_knowledge`) | اسکن محتوای chunkهای بازگردانده‌شده با `assertNoPromptInjection`؛ محتوای مشکوک با `E_PROMPT_INJECTION` رد می‌شود | `tests/security/promptInjection.test.ts` |

### تصمیم اجرایی Prompt Injection

سیاست `search_knowledge` **fail-closed** است، نه warning-only: هر chunk مشکوک با `E_PROMPT_INJECTION` رد می‌شود و به مدل بازگردانده نمی‌شود. دلیل این انتخاب آن است که خروجی RAG مستقیماً به context مدل میزبان وارد می‌شود؛ warning بدون حذف محتوا، کنترل را بی‌اثر می‌کند. این اسکن یک کنترل دفاعی است و جایگزین بررسی منبع سند نیست.

### WebUI SSE resource boundary

The loopback-only `GET /api/events` endpoint accepts up to 16 concurrent
streams per WebUI instance. Additional clients receive HTTP 429 and
`Retry-After: 3`; closed streams release capacity. Backpressured streams
are disconnected rather than accumulating pending response writes, and
WebUI shutdown disconnects open SSE streams. This bounds SSE resource
use, not all HTTP connections; local processes can still contend for the
available slots. Do not expose the WebUI as a public service.

### محدودیت منابع RAG

برای جلوگیری از مصرف کنترل‌نشدهٔ CPU، حافظه و دیسک، indexer سقف ۱۰٬۰۰۰ فایل Markdown، حداکثر ۱ MiB برای هر فایل و ۲۰ MiB برای کل pass را اعمال می‌کند. عبور از هر سقف با `E_RESOURCE_LIMIT` متوقف می‌شود. passهای هم‌زمان برای هر workspace با mutex سریالی می‌شوند و فایل index با write-then-rename ذخیره می‌شود.

### Persisted local RAG vector cache consistency

The local version-1 vector cache is only reused if file metadata and chunk
ownership form a complete one-to-one relation. Orphaned, duplicate, missing,
misowned or malformed entries invalidate the entire cache; no prior in-memory
snapshot is served on a failed load. The indexer rebuilds from workspace Markdown.
The local indexing path treats even a structurally valid loaded cache as
unverified until each readable source Markdown file is re-derived. It checks
chunk content, metadata, and deterministic vectors against the new derivation
irrespective of the cache's claimed source hash; a mismatch is repaired and
unreadable source records are removed. The local MCP tools use this indexing
path before search. The lower-level cache loader alone is structural only,
not an authenticity guarantee; concurrent source mutation and a hostile
workspace writer are not ruled out. The authenticated HTTP snapshot never
loads the disk cache.

Persisted JSON loads now enforce descriptor size limits before allocation:
64 MiB for the local vector index and WebUI chunks, 8 MiB each for the WebUI
manifest and graph cache. Bounded reads accept at most the observed size plus
one sentinel byte and fail closed if the cache grows. Writes validate UTF-8
serialized size before replacing existing cache files; WebUI checks all three
before the first write. Oversized legacy caches require inspection and
operator-controlled cleanup/rebuild, not silent deletion. These limits bound
serialized per-file reads/writes; they do not guarantee a whole-process heap
limit or bound indexing/JSON serialization memory. The separate WebUI index's
content authenticity remains a distinct risk.

### مرز باقی‌ماندهٔ Git sync
پیش‌بررسی config محلی به‌تنهایی sandbox نیست؛ تنظیمات global، محیط اجرای Git، تغییر هم‌زمان workspace و origin باید تحت کنترل میزبان مورد اعتماد باشند. اجرای sync روی مخزن نامطمئن مجاز نیست. مسدودشدن خروجی پس از pull به معنی rollback نیست. تأیید صریح هر invocation همچنان الزامی است.

### P0-04 local candidate: inherited Git configuration
The local allowlist alone does not cover executable Git filters from global
configuration or GIT_CONFIG environment overrides. Two benign synthetic fixtures
reproduced this behavior on the merged PR #29 baseline. The candidate uses an
private, per-invocation empty regular config file (not a platform-specific null
device) and drops inherited GIT_CONFIG variables for both
preflight and pull. This intentionally prevents global credential helpers,
URL rewrites, trusted-directory exceptions, custom filter settings (including Git LFS), and
global checkout/line-ending settings from being inherited. Some otherwise
legitimate repositories may therefore require manual Git after explicit review;
checkout semantics can differ when global settings are intentionally ignored.
A two-workspace fixture verifies that the original global file, parent
environment, manual Git configuration read and unrelated workspace remain
unchanged. Windows and private/SSH authentication compatibility are not
verified; independently review the actual host profile before adoption.
This is not process sandboxing: the configured origin, other environment
variables, trusted Git executable, working tree and concurrent config changes
remain host trust boundaries. The existing SSH command override means SSH
transport support must not be inferred; no live SSH or remote-origin test was
performed. No real sync or permission change occurred.

### Code graph candidate (phase 1)
- **T-11:** Cross-workspace graph disclosure or accidental database overwrite.
  Bind owner scope, reject links, use private host-controlled paths and read-only queries.
- **T-12:** Concurrent writer, incomplete graph or excessive resource use.
  Exclusive owned lock, transaction, bounded scan and worker, explicit truncation.
  Remaining risks: crash-stale locks require operator recovery; lexical model is incomplete;
  no hostile filesystem or network multi-tenant claims.


### Conservative sync profile (follow-up to inherited configuration isolation)

Repository selectors and SSH transport overrides are rejected before Git
inspection. The child receives a minimal host environment, private HOME and
empty global configuration; inherited credential helpers, proxies and arbitrary
Git/loader environment are not passed. A canonical ordinary repository root and
matching checked-out branch are required. Exactly one origin value must be
credential-free HTTPS (no redirects) or a native absolute local directory;
SSH, HTTP, git, relative/file URLs and linked worktrees require reviewed manual
Git. The validated origin is passed directly, with fast-forward-only and
no-rebase and no-recursive-submodule options, not looked up again by name. Direct URL/path pulls may not
update origin tracking refs. Approval is still per invocation.

This is defense in depth, not a sandbox or binding to an approved remote
commit: the host must trust the Git executable and filesystem, validate the
workspace/remote identity and prevent concurrent checkout mutation. A
successful fetch before a failed fast-forward may still update Git metadata.
Do not run on an untrusted/shared mutable checkout. A new approval protocol
that binds exact workspace, origin and commit must be reviewed separately.

### Checkpoint-store save containment (CWE-59, T-03 — MM-STITCH-PILOT-01)

`saveCheckpoint` in `src/handoff/checkpoint-store.ts` validates each parent directory (`.megaman` and `.megaman/sessions`) against the canonical workspace root before non-recursive creation and again before opening the target checkpoint file. Existing symlinks, Windows junctions, dangling links, non-directory parent collisions, and colliding or unsafe final targets are rejected with structured `E_PATH_FORBIDDEN` without leaking host paths or creating/overwriting outside files. Checkpoint creation uses exclusive open flags (`O_WRONLY | O_CREAT | O_EXCL`, plus `O_NOFOLLOW` on POSIX with portable `0` fallback on Windows), verifies `fdStat.isFile()`, and closes handles / removes newly created partial files in `finally`.

**Residual risk:** This control is defense-in-depth for trusted local workspaces, not a filesystem sandbox. `O_NOFOLLOW` only protects the final path component on POSIX (and is unavailable on Windows); it does not protect parent directory components (`.megaman` or `.megaman/sessions`) against a concurrent local attacker replacing a parent directory between validation and `mkdir`/`open`.

### Git collector follow-up (T-07; local review of merged PR #39)

The read-only handoff/doctor commands can run configured clean/process filters
through Git status and diff. An isolated synthetic check on merged main also
confirmed that inherited config injection reached Git despite the previous
global-config override. The candidate restricts the child environment, rejects
inherited repository selectors, inspects local config key names without includes,
and fails closed on unsupported profiles before status/diff. Status and diff
ignore submodule changes; signature display and lazy fetch are disabled.
Ordinary repositories remain supported; custom filters (including Git LFS),
includes, and alternate checkout configuration require separately reviewed manual
Git. The trusted Git executable, repository metadata/filesystem and concurrent
configuration mutation remain trust boundaries; this is not a sandbox.


### WebUI Markdown preview and bounded source scan (candidate)

The local WebUI previously read entire Markdown files for direct preview and
workspace tree/reindex; generated HTML badge placeholders could also be restored
inside a quoted link attribute. The candidate bounds each opened regular
Markdown file at 1 MiB and a workspace scan at 20 MiB of decoded UTF-8, 10,000
Markdown files, 50,000 visited directory entries and depth 64. Descriptor size
is checked before allocation, a one-byte sentinel rejects growth, and descriptors
and directory handles close in finally. Direct and scanned reads apply the
existing workspace/secret path policy. PUT and create preflight proposed source
content before filesystem mutation; the oversized target itself can be replaced
with valid content. Limit failures return HTTP 413 with E_RESOURCE_LIMIT.

The renderer reserves a marker namespace absent from input, expands badge
HTML only in generated text-node context, and restores escaped original text
inside tag attributes, code and existing anchors. This is a targeted fix, not a
general-purpose Markdown sanitizer or proof of absence of all XSS.

Residual: this caps per-read/source-scan bytes, not total JS heap, parser or
linter complexity. The pre-write source snapshot is not an atomic filesystem
transaction, and existing concurrent parent-directory mutation and separate
WebUI persisted-cache authenticity remain trust boundaries. Other endpoints
such as conflict scanning are outside this source-scan change.


### Final release hardening candidate (local and model-facing paths)

The explicit hook installer now accepts only ordinary in-workspace .git/hooks
directories, refuses worktree gitdir pointers and linked directories, creates
the hook exclusively and sets mode through the opened descriptor, and never
overwrites an existing hook. Existing hook read is size-bounded. Concurrent
privileged parent-directory mutation remains outside sandbox guarantees.

Prompt scan refuses an over-budget input (100,000 characters) rather than
labeling only a prefix as safe; expanded model-facing checks cover RAG result
metadata, related-note paths, handoff resume, and rule audit output. Pattern
scanning is heuristic defense-in-depth, not authority, sanitization, or proof
against arbitrary prompt injection. Trusted runtime metadata and host approval
remain distinct. Conflict scanning bounds individual source bytes (1 MiB),
aggregate source bytes (20 MiB), traversal, file count, directive count/length,
candidate pairs and results; rejects rather than silently truncates. Rule drift
checks the actual adapter-rendered managed content instead of trusting a claimed
SHA footer. Manual content outside a managed merge block is not authenticated.
CodeGraph disables trusted_schema before owner query on writes.

Known residuals and release gate are recorded in
`docs/RELEASE_RISK_DISPOSITION_v0.3.0.md`.
