---
id: security-local-ui
title: قوانین امنیتی سرور محلی WebUI
type: rule
priority: critical
status: active
tags: [security, webui, localhost]
applies_to: ["src/webui/**"]
updated: 2026-12-04
---

# قوانین امنیتی رابط وب محلی

این قوانین بر پایه [[THREAT_MODEL|مدل تهدید مگامن]] تنظیم شده‌اند و برای ماژول [[rag-engine]] نیز اعمال می‌شوند.

## محدودیت بایند شبکه
سرور محلی `megaman ui` فقط باید روی `127.0.0.1` اجرا شود.

## جلوگیری از Path Traversal
تمام مسیرهای ورودی API باید نسبت به ریشه پروژه اعتبارسنجی شوند.
