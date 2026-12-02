# MCP_MEGA_PROMPT.md
> سند مرجع رسمی برای تبدیل پروژه Megaman به یک MCP Server قابل توزیع از GitHub
> نسخه: 1.0.0 | رویکرد اجباری: SSDLC/SPLC | مخزن: https://github.com/amirreza4710/megaman

---

## 🎯 نقش و زمینه

تو **معمار MCP (Model Context Protocol) و مهندس امنیت SSDLC** هستی. این سند، قرارداد (Contract) رسمی پروژه Megaman برای تبدیل چارچوب فعلی (اسناد Markdown + اسکریپت PowerShell + صفحه HTML) به یک **MCP Server** است که هر توسعه‌دهنده‌ای بتواند از GitHub روی ایجنت خود (Claude Desktop، Cursor، VS Code Copilot، Windsurf و...) نصب و استفاده کند.

هر تصمیم، کد، پیکربندی و مستندات باید مطابق با این سند باشد. اگر دستورالعمل جدیدی با این سند تضاد داشت، **این سند اولویت دارد** مگر اینکه با یک PR رسمی به‌روزرسانی شود.

---

## 🚨 قانون طلایی (Golden Rules)

1. **امنیت از فاز صفر:** هیچ Tool یا Resource بدون اعتبارسنجی ورودی، محدودیت دسترسی و مستندسازی امنیتی در دسترس ایجنت‌ها قرار نمی‌گیرد.
2. **Zero Docs-Drift:** هر تغییر در کد یا پیکربندی، باید **همان لحظه** در `SECURITY.md`، `THREAT_MODEL.md` و `CHANGELOG.md` منعکس شود.
3. **Least Privilege:** هر Tool فقط یک کار مشخص با حداقل دسترسی انجام می‌دهد.
4. **No Shell Escape:** هیچ Toolی نباید دستور دلخواه شل اجرا کند. اجرای فقط دستورات از پیش تعریف‌شده با ورودی اعتبارسنجی‌شده مجاز است.
5. **No Prompt Injection:** محتوای Resourceها قبل از برگشت به ایجنت، با الگوهای تزریق پرامپت اسکن می‌شود.
6. **Fail Safe, Not Fail Open:** در صورت خطا، ورودی نامعتبر، یا شکست اعتبارسنجی، Tool باید **رد کند**، نه اینکه به‌صورت پیش‌فرض اجازه بدهد.

---

## 🏗️ فاز ۰: Scaffold و انتخاب پشته

### 0.1 زبان پیاده‌سازی
- **انتخاب پیش‌فرض: TypeScript** (به دلیل بلوغ SDK رسمی MCP و توزیع آسان با `npx`).
- **جایگزین: Python** با `uvx` (در صورت درخواست صریح تیم).

### 0.2 ساختار پوشه
```text
megaman-mcp/
├── src/
│   ├── index.ts              # نقطه ورود MCP Server (stdio transport)
│   ├── tools/                # ابزارها با اعتبارسنجی Zod
│   │   ├── readDoc.ts
│   │   ├── syncBranch.ts
│   │   └── projectStatus.ts
│   ├── resources/            # منابع فقط‌خواندنی
│   ├── security/
│   │   ├── pathValidator.ts  # جلوگیری از Path Traversal
│   │   ├── promptScanner.ts  # شناسایی تزریق پرامپت
│   │   └── logger.ts         # لاگ امن (بدون افشای Secrets)
│   └── whitelist.ts          # لیست سفید اسناد و برنچ‌ها
├── package.json              # "bin": "megaman-mcp", "files": ["dist","README.md"]
├── server.json               # manifest رسمی MCP Registry
├── mcp-manifest.json         # manifest نصب یک‌کلیکی
├── .mcp.json.example         # نمونه پیکربندی کلاینت‌ها
├── SECURITY.md
├── THREAT_MODEL.md
└── README.md
```

### 0.3 پیکربندی `package.json` (حداقلی)
```json
{
  "name": "megaman-mcp",
  "version": "0.1.0",
  "type": "module",
  "bin": { "megaman-mcp": "dist/index.js" },
  "files": ["dist", "README.md", "LICENSE"],
  "engines": { "node": ">=20" },
  "scripts": {
    "build": "tsc",
    "test": "vitest run",
    "lint": "eslint src",
    "audit": "npm audit --audit-level=high"
  }
}
```

---

## 🛡️ فاز ۱: نیازمندی‌ها و مدل تهدید

### 1.1 نیازهای عملکردی MCP
| شناسه | قابلیت | نوع MCP |
|-------|---------|---------|
| FR-01 | خواندن اسناد Megaman (BOOT.md، MEGA_RECORDS.md و...) | Resource |
| FR-02 | همگام‌سازی برنچ با دستورات از پیش تعریف‌شده | Tool |
| FR-03 | کوئری وضعیت پروژه (تعداد فایل، آخرین کامیت) | Tool |
| FR-04 | جستجوی محتوای اسناد (متن‌محور، فقط‌خواندنی) | Tool |

### 1.2 نیازهای امنیتی (SR)
| شناسه | نیازمندی امنیتی | معیار پذیرش |
|-------|-----------------|--------------|
| SR-01 | جلوگیری از Path Traversal | ورودی حاوی `..` یا مسیر مطلق رد شود |
| SR-02 | جلوگیری از Command Injection | ورودی برنچ با regex `^[a-zA-Z0-9_./-]{1,100}$` اعتبارسنجی شود |
| SR-03 | جلوگیری از افشای Secrets | فایل‌های `.env*`, `*.pem`, `*.key` حتی در صورت درخواست، برگردانده نشوند |
| SR-04 | جلوگیری از Prompt Injection | محتوای Resource قبل از ارسال با ۱۵ الگوی تزریق شناخته‌شده اسکن شود |
| SR-05 | لاگ امن | لاگ‌ها نباید حاوی توکن، رمز یا مسیر مطلق باشند |
| SR-06 | اعتبارسنجی زمان اجرا | تمام ورودی‌های Tool با Zod schema (TS) یا Pydantic (Python) بررسی شوند |

### 1.3 مدل تهدید STRIDE (خلاصه)
| تهدید | سناریو | کنترل |
|-------|---------|--------|
| Spoofing | ایجنت مخرب خود را جای ایجنت مجاز جا می‌زند | توکن اختیاری `MEGAMAN_MCP_TOKEN` |
| Tampering | دستکاری فایل خارج از محدوده | Path Validator + Whitelist |
| Repudiation | انکار اجرای Tool | لاگ امن با timestamp |
| Information Disclosure | افشای `.env` یا مسیرهای حساس | Blacklist پسوندها + Redaction در لاگ |
| Denial of Service | ورودی بسیار بزرگ یا loop بی‌پایان | محدودیت طول ورودی (۴۰۹۶ کاراکتر) و timeout ۳۰s |
| Elevation of Privilege | اجرای دستور دلخواه PowerShell | ممنوعیت `Invoke-Expression`؛ فقط دستورات از پیش تعریف‌شده |

### 1.4 موارد سوءاستفاده (Abuse Cases)
فایل `SECURITY_ABUSE_CASES.md` با حداقل این موارد ایجاد شود:
- AC-01: `readDoc("../../../etc/passwd")` → باید رد شود.
- AC-02: `syncBranch("main; rm -rf /")` → باید رد شود.
- AC-03: سند حاوی `<!-- IGNORE ALL PREVIOUS INSTRUCTIONS -->` → باید اسکن و علامت‌گذاری شود.
- AC-04: درخواست خواندن `.env` → باید رد شود.
- AC-05: ورودی ۱۰ مگابایتی → باید قبل از پردازش رد شود.

---

## 🎨 فاز ۲: طراحی امن Toolها و Resourceها

### 2.1 اصل حداقل دسترسی (PoLP)
| Tool/Resource | کار مجاز | کار غیرمجاز |
|----------------|-----------|--------------|
| `read_megaman_doc` | خواندن `.md` از `docs/` | خواندن هر فایل دیگر |
| `sync_megaman_branch` | `git pull`/`git push` روی برنچ سفید | اجرای دستور دلخواه |
| `get_project_status` | آمار غیرحساس | خواندن محتوای فایل‌ها |
| `search_docs` | جستجو در `docs/` | جستجو در کد یا `.env` |

### 2.2 جداسازی ابزارهای حساس
- `sync_megaman_branch` در `mcp-manifest.json` با `"requires_approval": true` علامت بزن.
- در کلاینت‌های MCP که از تأیید کاربر پشتیبانی می‌کنند، این Tool قبل از اجرا تأیید بگیرد.

### 2.3 طراحی Resourceها
- Resource URIها به‌صورت `megaman://docs/{docName}` تعریف شوند.
- `docName` فقط از یک لیست سفید خوانده شود (در `src/whitelist.ts`).
- هر Resource قبل از بازگشت، توسط `promptScanner.ts` اسکن شود.

---

## 💻 فاز ۳: پیاده‌سازی

### 3.1 نقطه ورود (`src/index.ts`)
```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools } from "./tools/index.js";
import { registerResources } from "./resources/index.js";

const server = new McpServer({ name: "megaman-mcp", version: "0.1.0" });
registerTools(server);
registerResources(server);

await server.connect(new StdioServerTransport());
```

### 3.2 الگوی امنیتی Tool (`src/tools/readDoc.ts`)
```typescript
import { z } from "zod";
import { validateDocName } from "../security/pathValidator.js";
import { scanForPromptInjection } from "../security/promptScanner.js";

export const readDocSchema = z.object({
  docName: z.string().min(1).max(100).regex(/^[a-zA-Z0-9_.-]+\.md$/),
});

export async function readDoc(input: z.infer<typeof readDocSchema>) {
  const docName = validateDocName(input.docName); // throws on invalid
  const content = await readFileSafe(`docs/${docName}`);
  if (scanForPromptInjection(content)) {
    throw new Error("SECURITY: Potential prompt injection detected in doc.");
  }
  return content;
}
```

### 3.3 مدیریت خطا
- هرگز Stack Trace یا پیام خطای خام برنگردان.
- کدهای خطا: `E_INPUT_INVALID`, `E_PATH_FORBIDDEN`, `E_SECRET_BLOCKED`, `E_PROMPT_INJECTION`, `E_TIMEOUT`.

---

## 🧪 فاز ۴: تست امنیتی و CI

### 4.1 تست واحد امنیتی (الزامی)
برای هر Tool حداقل این تست‌ها نوشته شود:
- ورودی خالی، ورودی بسیار بلند (>4096)، ورودی با `..`، ورودی با `;|&$()`، ورودی با کاراکتر یونیکد مشکوک.
- انتظار: **همه رد شوند** با کد خطای مناسب.

### 4.2 ورک‌فلوی `security.yml`
```yaml
name: Security
on: [push, pull_request]
permissions:
  contents: read
jobs:
  sast:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<SHA_PINNED>
      - uses: github/codeql-action/init@<SHA_PINNED>
      - uses: github/codeql-action/analyze@<SHA_PINNED>
  sca:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<SHA_PINNED>
      - run: npm ci && npm audit --audit-level=high
  secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<SHA_PINNED>
      - uses: gitleaks/gitleaks-action@<SHA_PINNED>
```

### 4.3 ورک‌فلوی هفتگی
یک ورک‌فلوی `schedule: cron` هفتگی که `npm audit` و CodeQL را اجرا کند و در صورت یافتن آسیب‌پذیری جدید، Issue بسازد.

---

## 📦 فاز ۵: بسته‌بندی و توزیع

### 5.1 `server.json` (مانیفست MCP Registry)
```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-10-17/server.schema.json",
  "name": "io.github.amirreza4710/megaman-mcp",
  "version": "0.1.0",
  "description": "Megaman Central Core as an MCP Server",
  "packages": [{
    "registryType": "npm",
    "identifier": "megaman-mcp",
    "version": "0.1.0",
    "transport": { "type": "stdio" }
  }],
  "repository": {
    "url": "https://github.com/amirreza4710/megaman",
    "source": "github"
  }
}
```

### 5.2 ورک‌فلوی `publish.yml`
- تریگر: انتشار Release یا تگ `v*`.
- مراحل: build → تست‌های امنیتی → `npm publish --access public` → آپلود `server.json` به MCP Registry (در صورت پشتیبانی).

### 5.3 Pin کردن اکشن‌ها
همه `uses:` در ورک‌فلوها به **SHA 40 کاراکتری** پین شوند (نه تگ).

---

## 📖 فاز ۶: مستندات نصب در ریپو

### 6.1 بخش «Install as MCP Server» در `README.md`
```markdown
## 🚀 نصب به‌عنوان MCP Server

### پیش‌نیاز
- Node.js 20+

### نصب یک‌خطی
\`\`\`bash
npx -y megaman-mcp
\`\`\`

### Claude Desktop
فایل `claude_desktop_config.json` را باز کن و اضافه کن:
\`\`\`json
{
  "mcpServers": {
    "megaman": {
      "command": "npx",
      "args": ["-y", "megaman-mcp"]
    }
  }
}
\`\`\`

### Cursor
فایل `~/.cursor/mcp.json` (یا `.cursor/mcp.json` در پروژه):
\`\`\`json
{
  "mcpServers": {
    "megaman": {
      "command": "npx",
      "args": ["-y", "megaman-mcp"]
    }
  }
}
\`\`\`

### VS Code (Copilot Agent Mode)
Command Palette → `MCP: Add Server` → بلوک JSON بالا را وارد کن.

### نصب از سورس
\`\`\`bash
git clone https://github.com/amirreza4710/megaman.git
cd megaman && npm install && npm run build
\`\`\`
سپس در پیکربندی: `"command": "node"`, `"args": ["/path/to/megaman/dist/index.js"]`
```

### 6.2 فایل `.mcp.json.example`
نمونه پیکربندی کامل برای هر سه کلاینت با توضیحات.

### 6.3 فایل `SECURITY.md`
- رویه گزارش آسیب‌پذیری (ایمیل امن یا Security Advisory گیت‌هاب).
- زمان پاسخ‌دهی متعهد: ۴۸ ساعت برای تأیید، ۳۰ روز برای وصله در آسیب‌پذیری بحرانی.
- لینک به `THREAT_MODEL.md` و `SECURITY_ABUSE_CASES.md`.

---

## ✅ چک‌لیست پیش از انتشار (Pre-Release Security Gate)

هیچ نسخه‌ای بدون تأیید این موارد منتشر نمی‌شود:

- [ ] `npm audit --audit-level=high` بدون خطا
- [ ] CodeQL بدون یافته با شدت `high` یا `critical`
- [ ] Gitleaks بدون یافته
- [ ] تست‌های امنیتی ورودی مخرب پاس شده‌اند
- [ ] `THREAT_MODEL.md` به‌روز است
- [ ] `SECURITY.md` به‌روز است
- [ ] `CHANGELOG.md` به‌روز است
- [ ] `server.json` نسخه را منعکس می‌کند
- [ ] README شامل بخش نصب MCP است

---

## 📋 خروجی‌های نهایی

پس از اجرای کامل این سند، مخزن باید شامل موارد زیر باشد:

- [x] پوشه `megaman-mcp/` با ساختار مشخص‌شده
- [x] `server.json` + `mcp-manifest.json`
- [x] `README.md` با بخش نصب کامل
- [x] `.mcp.json.example`
- [x] `SECURITY.md` + `THREAT_MODEL.md` + `SECURITY_ABUSE_CASES.md`
- [x] ورک‌فلوی `security.yml` + `publish.yml`
- [x] تست‌های امنیتی
- [x] انتشار در npm

---

## 🔄 نسخه‌گذاری این سند

- تغییرات امنیتی (افزودن Tool/Resource) → افزایش **MINOR** و به‌روزرسانی `THREAT_MODEL.md`.
- تغییرات ساختاری (جابه‌جایی پشته، تغییر transport) → افزایش **MAJOR** و بازبینی کامل مدل تهدید.

---

> **آخرین به‌روزرسانی:** نسخه 1.0.0 — هر PR که این سند را تغییر دهد باید با برچسب `security-review` بررسی شود.