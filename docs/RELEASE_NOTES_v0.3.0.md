# یادداشت نسخهٔ `0.3.0`

[بستهٔ npm](https://www.npmjs.com/package/@amirreza4710/megaman-mcp/v/0.3.0) و [تگ سورس](https://github.com/amirreza4710/megaman/tree/v0.3.0) قابل دریافت‌اند. [انتشار GitHub](https://github.com/amirreza4710/megaman/releases/tag/v0.3.0) شامل tarball، SBOM و SHA256SUMS است؛ بایت‌های بستهٔ npm و GitHub برابر و هر دو هش تأیید شده‌اند. آزمون نصب بستهٔ منتشرشده در لینوکس و Preflight کاندید ویندوز موفق بوده؛ آزمون مستقل بستهٔ منتشرشده در ویندوز جداگانه است.

| مشخصه | مقدار |
|---|---|
| بسته | `@amirreza4710/megaman-mcp` |
| نسخه سورس | `0.3.0` |
| تگ ثبت‌شده | `v0.3.0` |
| آخرین npm تأییدشده پیش از انتشار | `0.2.6` |
| MCP | `io.github.amirreza4710/megaman-mcp` |
| Runtime | Node.js 22+؛ CodeGraph SQLite حداقل 22.13 |
| Transport | stdio پیش‌فرض؛ HTTP/SSE احرازشده فقط خواندنی |
| Registry | `https://registry.npmjs.org` |

## تغییرات اصلی

- SOUL بسته‌بندی‌شده با لایهٔ تغییرناپذیر و سفارشی‌سازی محلی اختیاری.
- CodeGraph SQLite و دو ابزار تحلیل وابستگی؛ مجموع ۱۱ ابزار stdio.
- HTTP/SSE اختیاری احرازشده با شش ابزار فقط‌خواندنی و مرز canonical workspace.
- سخت‌سازی مسیرهای Git/handoff، RAG و کش‌های ذخیره‌شده، WebUI و محدودیت منابع، hook و rule audit/drift.
- گیت بسته واقعی لینوکس/ویندوز، ابزار انتشار ثابت، SBOM و تأیید یکسانی بایت‌های tarball npm/GitHub.
- بازطراحی لندینگ سه‌زبانه و تفکیک سورس از بستهٔ منتشرشده.

## قرارداد ابزارها

| ابزار stdio | نیاز به approval |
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
| `codegraph_lookup` | no |
| `codegraph_blast_radius` | no |

شش ابزار HTTP احرازشده: `get_project_status`، `read_megaman_doc`، `search_knowledge`،
`get_related_notes`، `codegraph_lookup`، `codegraph_blast_radius`.
`sync_megaman_branch` در HTTP ارائه نمی‌شود و قرارداد approval برای stdio حفظ می‌شود.

## موارد باقی‌مانده و گیت انتشار

- مرز workspace محلی قابل‌اعتماد و محدودیت‌های concurrent mutation، احراز اصالت کش WebUI و heuristic بودن prompt scan در
  [جدول تعیین تکلیف ریسک](RELEASE_RISK_DISPOSITION_v0.3.0.md) ثبت شده‌اند؛ ادعای امنیت کامل وجود ندارد.
- برای تأیید مستقل، integrity و provenance بسته، فایل‌های GitHub Release و آزمون نصب روی هر دو سیستم‌عامل را بررسی کنید.
- انتشار npm به‌تنهایی معادل deployment Gerdoo یا همگام‌سازی ویندوز نیست.
