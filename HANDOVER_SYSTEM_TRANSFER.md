# HANDOVER_SYSTEM_TRANSFER.md — انتقال کانتکست به سیستم بعدی
**معمار سیستم و ارکستراتور کلان:** `<نام معمار>` («مهندس جان» / Megaman)  
**تاریخ و ساعت ثبت سند:** `<تاریخ>`  
**وضعیت سیستمی:** `<وضعیت نسخه و تست‌ها>`

---

## ۱. خلاصه آخرین وضعیت مخازن (Repositories Exact State)

### الف) هسته مرکزی مگامن (`mega-records-core` و هارنس‌های سراسری):
* **مسیر محلی:** `<مسیر محلی هسته مرکزی>`
* **پوشه گوگل درایو:** **«مگامن»** (`<Google Drive Folder ID>`)
* **دستاورد اخیر:**
  - استاندارد سه‌لایه مهندسی کانتکست برای هارنس‌های بیرونی (`Claude Code`, `DeepSeek Harness`, `OpenAI Codex`, `OpenCode`, `Cursor`) در `BOOT.md` همراه با قالب استاندارد `Role & Context` (با جداسازی استک جزیره‌ها و بهینه‌سازی `Prompt Cache Hit` + `Append-Only Session Log`).
  - هم‌راستاسازی `AGENT_STYLE.md` و پیکربندی هارنس‌های سراسری.

### ب) جزیره نمونه (`<project name>`):
* **آدرس مخزن:** `<repo url>`
* **شاخه فعال:** `<branch>`
* **وضعیت:** `<status>` — وضعیت زنده هر جزیره فقط در `BOOT.md` و `HANDOVER_SYSTEM_TRANSFER.md` همان پروژه نگهداری می‌شود، نه در مخزن عمومی مگامن.

### ج) هسته مگامن (`mega-records-core`):
* **مسیر محلی:** `<مسیر محلی هسته مرکزی>`
* **پوشه گوگل درایو:** **«مگامن»** (`<Google Drive Folder ID>`)
* **سند ورودی مرکزی:** `BOOT.md`
* **اسناد ۶ گانه همگام‌شده:** `BOOT.md`, `MEGA_RECORDS.md`, `AGENT_STYLE.md`, `VISUAL_MATRIX.md`, `ISLAND_TEMPLATE.md`, `HANDOVER_SYSTEM_TRANSFER.md`

---

## ۲. دستورالعمل آماده برای راه‌اندازی در سیستم بعدی (Next Machine Quick-Start)

در صورتی که روی کامپیوتر یا سیستم جدیدی کار را ادامه می‌دهید، این دستورات را به ترتیب در ترمینال اجرا کنید:

```powershell
# ۱. دریافت آخرین نسخه مخزن <project name>
git clone <repo url>
cd <project name>
git checkout main
git pull origin main

# ۲. نصب وابستگی‌ها و اطمینان از سلامت محیط
npm install
npm run build
npm test
```

---

## ۳. نقشه راه و تسک‌های بعدی در صف اجرا (Next Roadmap Tasks)

### مسیر اول: `<نام مسیر یا فاز اول>`
* **اهداف:**
  - `<هدف ۱>`: `<توضیح کوتاه با placeholder>`
  - `<هدف ۲>`: `<توضیح کوتاه با placeholder>`

### مسیر دوم: `<نام مسیر یا فاز دوم>`
* **اهداف:**
  - `<هدف ۱>`: `<توضیح کوتاه با placeholder>`
  - `<هدف ۲>`: `<توضیح کوتاه با placeholder>`
