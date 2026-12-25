// Exact English keys prevent stale translations after changelog edits.
window.MEGAMAN_RELEASE_TEXT = {
  "Rule synchronization refuses handwritten, edited or unverifiable targets before changing any rule file; a verified managed CLAUDE.md block may be replaced while valid UTF-8 text outside it is retained byte-for-byte.": {
    "fa": "همگام‌سازی قوانین پیش از تغییر هر فایل، مقصدهای دست‌نویس، ویرایش‌شده یا تأییدناپذیر را رد می‌کند؛ فقط بلوک تأییدشدهٔ CLAUDE.md قابل جایگزینی است و متن معتبر UTF-8 بیرون آن بایت‌به‌بایت حفظ می‌شود.",
    "ar": "ترفض مزامنة القواعد الملفات المكتوبة يدويًا أو المعدّلة أو غير القابلة للتحقق قبل تغيير أي ملف؛ يمكن استبدال كتلة CLAUDE.md المتحقق منها مع حفظ نص UTF-8 الصالح خارجها حرفيًا."
  },
  "Reject ambiguous markers or footers and invalid UTF-8; doctor rejects malformed canonical input and reports malformed targets as drifted, not healthy.": {
    "fa": "نشانگرها یا پانوشت‌های مبهم و UTF-8 نامعتبر رد می‌شوند؛ doctor ورودی مرجع ناسالم را رد می‌کند و مقصد ناسالم را منحرف، نه سالم، گزارش می‌کند.",
    "ar": "تُرفض العلامات أو التذييلات الملتبسة وUTF-8 غير الصالح؛ يرفض doctor المصدر المرجعي التالف ويبلغ عن الأهداف التالفة بوصفها منحرفة لا سليمة."
  },
  "Sync rechecks target bytes and identity before writes, refuses to overwrite a newly created target, and reports any completed targets after a late conflict. This is not a multi-file transaction or a guarantee against arbitrary concurrent writes.": {
    "fa": "همگام‌سازی پیش از نوشتن، بایت‌ها و هویت مقصد را دوباره بررسی می‌کند، مقصد تازه‌ساخته را بازنویسی نمی‌کند و در تعارض دیرهنگام مقصدهای تکمیل‌شده را گزارش می‌دهد. این تراکنش چندفایلی یا تضمین در برابر نوشتن هم‌زمان دلخواه نیست.",
    "ar": "تعيد المزامنة فحص بايتات الهدف وهويته قبل الكتابة، وترفض الكتابة فوق هدف أُنشئ حديثًا، وتبلّغ عن الأهداف المكتملة عند تعارض متأخر. ليست هذه معاملة متعددة الملفات ولا ضمانًا ضد الكتابة المتزامنة العشوائية."
  },
  "`megaman sync --help`, `-h`, unknown options and invalid target values do not write files; `--dry-run` only previews.": {
    "fa": "فرمان‌های `megaman sync --help`، `-h`، گزینه‌های ناشناخته و مقادیر نامعتبر مقصد هیچ فایلی نمی‌نویسند؛ `--dry-run` فقط پیش‌نمایش است.",
    "ar": "لا تكتب الأوامر `megaman sync --help` و`-h` والخيارات المجهولة وقيم الأهداف غير الصالحة أي ملفات؛ يقتصر `--dry-run` على المعاينة."
  },
  "Bound the CLI update-checker response read by its timeout and validate cached timestamps; validate persisted telemetry event shapes and WebUI search and activity input limits.": {
    "fa": "خواندن پاسخ بررسی به‌روزرسانی CLI به مهلت زمانی محدود شد و زمان‌های ذخیره‌شده اعتبارسنجی می‌شوند؛ ساختار رویدادهای ثبت‌شده و محدودیت ورودی جست‌وجو و فعالیت WebUI نیز بررسی می‌شوند.",
    "ar": "قُيّدت قراءة استجابة التحقق من تحديث CLI بالمهلة وفُحصت الطوابع الزمنية المخزنة؛ تُفحص أيضًا بنية أحداث القياس المخزنة وحدود إدخال البحث والنشاط في WebUI."
  },
  "New generated rules preserve the complete LF-normalized canonical body, including trailing whitespace, and the existing SHA-256 convention. Exact current legacy renders can migrate; unverifiable legacy renders are refused. SHA-256 checks consistency, not authenticity.": {
    "fa": "قوانین تولیدشدهٔ جدید تمام متن مرجع با پایان خط LF، از جمله فاصله‌های انتهایی، و قرارداد SHA-256 قبلی را حفظ می‌کنند. خروجی قدیمی دقیقاً منطبق با مرجع فعلی قابل مهاجرت است؛ خروجی تأییدناپذیر رد می‌شود. SHA-256 سازگاری را می‌سنجد، نه اصالت.",
    "ar": "تحفظ القواعد المولّدة الجديدة كامل النص المرجعي الموحّد إلى LF بما فيه المسافات الختامية واتفاق SHA-256 السابق. يمكن ترحيل المخرجات القديمة المطابقة للمصدر الحالي وتُرفض المخرجات غير القابلة للتحقق. يفحص SHA-256 الاتساق لا الأصالة."
  },
  "Replaced deprecated MCP tool registration with `registerTool()` without changing the tool list or approval declarations.": {
    "fa": "ثبت منسوخ ابزارهای MCP با `registerTool()` جایگزین شد، بدون تغییر فهرست ابزارها یا اعلان‌های تأیید.",
    "ar": "استُبدل تسجيل أدوات MCP المتقادم بـ `registerTool()` دون تغيير قائمة الأدوات أو إعلانات الموافقة."
  },
  "Added offline exact-commit approval models and evidence validators; these are not wired into live Git synchronization.": {
    "fa": "مدل‌های تأیید کامیت دقیق آفلاین و اعتبارسنج‌های شواهد اضافه شدند؛ هنوز به همگام‌سازی زندهٔ Git متصل نیستند.",
    "ar": "أضيفت نماذج الموافقة على الالتزام المحدد دون اتصال ومدققات الأدلة؛ وهي غير موصولة بمزامنة Git الفعلية."
  },
  "Expanded installed-package verification of handoffs, CodeGraph, read-only HTTP, RAG cache, WebUI and rule governance; bounded the post-publish registry verification retry.": {
    "fa": "آزمون بستهٔ نصب‌شده برای تحویل کار، CodeGraph، ‏HTTP فقط‌خواندنی، کش RAG، ‏WebUI و حاکمیت قوانین گسترش یافت؛ تلاش مجدد تأیید رجیستری پس از انتشار نیز محدود شد.",
    "ar": "وُسّع التحقق من الحزمة المثبّتة للتسليم وCodeGraph وHTTP للقراءة فقط وذاكرة RAG وWebUI وحوكمة القواعد؛ وقُيّدت إعادة محاولة التحقق من السجل بعد النشر."
  },
  "Updated repository documentation and the trilingual landing page, including local Vazirmatn, language-specific release notes and revisioned assets.": {
    "fa": "مستندات مخزن و صفحهٔ فرود سه‌زبانه، از جمله فونت محلی Vazirmatn، یادداشت‌های نسخه به زبان انتخاب‌شده و دارایی‌های نسخه‌دار به‌روز شدند.",
    "ar": "حُدّثت وثائق المستودع وصفحة الهبوط بثلاث لغات، بما في ذلك خط Vazirmatn المحلي وملاحظات الإصدار المترجمة والأصول ذات المراجعات."
  },
  "Added a bilingual `SOUL.md` behavioral constitution with immutable Layer 1, adaptive Layer 2, Observe → Propose → Confirm evolution, and an optional ignored `SOUL.local.json` override.": {
    "fa": "سند دوزبانهٔ `SOUL.md` با لایهٔ 1 ثابت، لایهٔ 2 تطبیقی و چرخهٔ مشاهده، پیشنهاد و تأیید اضافه شد. تنظیمات اختیاری `SOUL.local.json` را Git نادیده می‌گیرد.",
    "ar": "أضيف ميثاق `SOUL.md` باللغتين بطبقة 1 ثابتة وطبقة 2 قابلة للتكيّف ودورة ملاحظة ثم اقتراح ثم تأكيد. يتجاهل Git ملف التخصيص الاختياري `SOUL.local.json`."
  },
  "Added spoiler-free Megaman mythology guidance: Variable Weapon System nostalgia, the Megabit → Megabyte → Megarecords naming scale, and Arcane / One Piece / Naruto newcomer hooks across the core docs and trilingual demo.": {
    "fa": "اسناد اصلی و دموی سه‌زبانه بدون لو دادن داستان، خاطرهٔ Variable Weapon System و مقیاس Megabit → Megabyte → Megarecords را مرور می‌کنند و برای تازه‌واردان از Arcane، One Piece و Naruto مثال می‌آورند.",
    "ar": "تستعيد الوثائق الأساسية والعرض بثلاث لغات ذكريات Variable Weapon System وتسلسل Megabit → Megabyte → Megarecords وتقرّب الفكرة للقادمين من Arcane وOne Piece وNaruto دون حرق الأحداث."
  },
  "Added a safe, read-only Soul loader with workspace-boundary, regular-file, size, secret, and prompt-injection guards, plus Vitest coverage.": {
    "fa": "بارگذار فقط‌خواندنی Soul مرز پروژه، نوع فایل عادی، اندازه، اطلاعات محرمانه و تزریق دستور را بررسی می‌کند. آزمون‌های Vitest هم اضافه شدند.",
    "ar": "يتحقّق محمّل Soul المخصّص للقراءة فقط من حدود المشروع ونوع الملف العادي وحجمه والأسرار وحقن التعليمات. أضيفت اختبارات Vitest أيضًا."
  },
  "Added `AGENTS.md`, project status/state records, a backward-compatible BOOT contract, localized README references, and an interactive demo card for the two-layer SOUL model.": {
    "fa": "`AGENTS.md`، سوابق وضعیت پروژه، قرارداد BOOT سازگار با نسخه‌های قبلی، ارجاع‌های بومی‌شدهٔ README و کارت تعاملی مدل دولایهٔ SOUL به دمو اضافه شدند.",
    "ar": "أضيفت `AGENTS.md` وسجلات حالة المشروع وعقد BOOT المتوافق مع الإصدارات السابقة وإحالات README المترجمة وبطاقة تفاعلية في العرض لنموذج SOUL ذي الطبقتين."
  },
  "Added regression coverage for RAG exclusion, packaged SOUL resolution, MCP integration, prompt-injection handling, and Layer 1 rendering.": {
    "fa": "آزمون‌های بازگشت خطا، کنارگذاری از RAG، یافتن SOUL در بسته، یکپارچگی MCP، مدیریت تزریق دستور و نمایش لایهٔ 1 را پوشش می‌دهند.",
    "ar": "تغطّي اختبارات الانحدار الاستبعاد من RAG والعثور على SOUL المضمّن وتكامل MCP والتعامل مع حقن التعليمات وعرض الطبقة 1."
  },
  "Added a bounded local static dependency graph MVP (CodeGraph Phase 1) with `megaman-codegraph-index` CLI and read-only `codegraph_lookup` / `codegraph_blast_radius` MCP tools (11 stdio tools in npm 0.3.0), including descriptor validation before reading bytes.": {
    "fa": "فاز 1 CodeGraph گراف محلی و ایستای وابستگی‌ها با محدودیت منابع، فرمان `megaman-codegraph-index` و ابزارهای فقط‌خواندنی `codegraph_lookup` و `codegraph_blast_radius` را اضافه کرد. مجموع ابزارهای stdio به 11 رسید (npm 0.3.0). توصیفگر فایل پیش از خواندن داده اعتبارسنجی می‌شود.",
    "ar": "أضافت المرحلة 1 من CodeGraph رسمًا محليًا ثابتًا للتبعيات بموارد محدودة وأمر `megaman-codegraph-index` وأداتي القراءة فقط `codegraph_lookup` و`codegraph_blast_radius`. بلغ مجموع أدوات stdio عدد 11 في npm 0.3.0. يُفحص واصف الملف قبل قراءة البيانات."
  },
  "Added opt-in read-only Streamable HTTP transport (`--http`, 4 snapshot tools) and Phase 2A authenticated read-only HTTP/SSE transport (`MEGAMAN_TRANSPORT=http`, 6 read-only tools: 4 snapshot + 2 codegraph queries) with startup workspace-root boundary pinning, separate SQLite volume guidance, and manual private synthetic Gerdoo staging setup (`Dockerfile`, `gerdoo.json`, `docs/REMOTE_MCP.md`; source merged, production deployment not independently verified).": {
    "fa": "حالت اختیاری و فقط‌خواندنی Streamable HTTP با `--http` 4 ابزار روی تصویر ثابت داده‌ها دارد. در فاز 2A، ‏HTTP/SSE احرازهویت‌شده با `MEGAMAN_TRANSPORT=http` 6 ابزار فقط‌خواندنی دارد، 4 ابزار تصویر ثابت و 2 پرس‌وجوی گراف. مرز ریشهٔ پروژه هنگام راه‌اندازی تثبیت می‌شود. راهنمای فضای مستقل SQLite و راه‌اندازی دستی محیط خصوصی آزمایشی Gerdoo با دادهٔ ساختگی در `Dockerfile`، `gerdoo.json` و `docs/REMOTE_MCP.md` آمده است. کد ادغام شد و استقرار عملیاتی مستقلاً تأیید نشده است.",
    "ar": "يوفّر Streamable HTTP الاختياري عبر `--http` 4 أدوات لقراءة لقطة ثابتة. في المرحلة 2A يتيح HTTP/SSE بالمصادقة عبر `MEGAMAN_TRANSPORT=http` 6 أدوات للقراءة فقط، 4 للقطة و2 لاستعلامات الرسم. تُثبّت حدود جذر المشروع عند التشغيل. أضيفت إرشادات تخزين SQLite المنفصل وإعداد بيئة Gerdoo خاصة يدويًا ببيانات اصطناعية في `Dockerfile` و`gerdoo.json` و`docs/REMOTE_MCP.md`. دُمج المصدر ولم يُتحقق مستقلًا من النشر الإنتاجي."
  },
  "Added opt-in `MEGAMAN_CLI_FLAVOR=1` one-line narrative footers only to human-readable handoff creation, doctor warning, and `sync_megaman_branch` approval copy; JSON outputs, schemas, and exit codes remain unchanged.": {
    "fa": "گزینهٔ `MEGAMAN_CLI_FLAVOR=1` فقط به متن ایجاد تحویل، هشدار doctor و درخواست تأیید `sync_megaman_branch` یک خط روایی برای کاربر می‌افزاید. خروجی JSON، طرح‌واره‌ها و کدهای خروج تغییر نکرده‌اند.",
    "ar": "يضيف الخيار `MEGAMAN_CLI_FLAVOR=1` سطرًا سرديًا للنص الموجّه للمستخدم عند إنشاء التسليم وتحذير doctor وطلب الموافقة على `sync_megaman_branch` فقط. لم تتغيّر مخرجات JSON أو المخططات أو رموز الخروج."
  },
  "Excluded `SOUL.md` from RAG/vector-memory indexing, hardened Loader reads with bounded file descriptors, configured the authoritative `SOUL.md` as a bundled npm 0.3.0 artifact, and removed duplicate Layer 1 rendering.": {
    "fa": "`SOUL.md` از نمایه‌سازی RAG و حافظهٔ برداری کنار گذاشته شد. خواندن از طریق توصیفگر فایل محدود شد، نسخهٔ مرجع `SOUL.md` در بستهٔ npm 0.3.0 قرار گرفت و نمایش تکراری لایهٔ 1 حذف شد.",
    "ar": "استُبعد `SOUL.md` من فهرسة RAG والذاكرة المتجهية. قُيّدت القراءة عبر واصفات الملفات وأُدرج المرجع `SOUL.md` في حزمة npm 0.3.0 وأزيل تكرار عرض الطبقة 1."
  },
  "Generated AC-07 redaction test credentials at runtime and removed external font CDN dependencies from the demo page.": {
    "fa": "اطلاعات ورود آزمایش پوشاندن داده‌های حساس AC-07 هنگام اجرا تولید می‌شود. وابستگی دمو به CDN خارجی فونت حذف شد.",
    "ar": "تُولّد بيانات اعتماد اختبار إخفاء المعلومات الحساسة AC-07 وقت التشغيل. أزيل اعتماد العرض على شبكة CDN خارجية للخطوط."
  },
  "Bound checkpoint reads to the validated workspace descriptor and prevent linked checkpoint path escapes.": {
    "fa": "خواندن نقاط بازیابی به توصیفگر تأییدشدهٔ پروژه محدود شد تا پیوندها امکان خروج از مسیر مجاز را ندهند.",
    "ar": "قُيّدت قراءة نقاط الحفظ بواصف المشروع المتحقّق منه لمنع الخروج عبر الروابط من المسار المسموح."
  },
  "Separate rejected authentication/preflight request budget from authenticated HTTP MCP rate budget; upgrade transitive Hono to 4.13.26.": {
    "fa": "سهمیهٔ احراز هویت ردشده و درخواست‌های مقدماتی از سهمیهٔ HTTP MCP احرازهویت‌شده جدا شد. وابستگی غیرمستقیم Hono به 4.13.26 ارتقا یافت.",
    "ar": "فُصلت حصة المصادقة المرفوضة والطلبات التمهيدية عن حصة HTTP MCP المصادق عليه. رُقّيت التبعية غير المباشرة Hono إلى 4.13.26."
  },
  "Require two-OS exact package smoke and reproducible release artifact checks, pin publish tooling, and never auto-push release metadata directly to main.": {
    "fa": "آزمون اولیهٔ همان بسته روی دو سیستم‌عامل و بررسی بازتولیدپذیری خروجی انتشار الزامی شد. نسخهٔ ابزارهای انتشار ثابت است و فرادادهٔ انتشار خودکار به main ارسال نمی‌شود.",
    "ar": "أصبح اختبار الحزمة نفسها على نظامين والتحقّق من قابلية إعادة إنتاج ملفات الإصدار إلزاميين. ثُبّتت إصدارات أدوات النشر ولا تُدفع بيانات الإصدار تلقائيًا إلى main."
  },
  "Close the remaining release-review findings in the explicit hook installer, model-facing prompt scan budget and outputs, rule-conflict resource budget, managed rule drift verification, and CodeGraph SQLite trusted-schema ordering. Keep worktree/submodule hook installation manual.": {
    "fa": "موارد باقی‌ماندهٔ بازبینی در نصب صریح هوک، محدودیت اسکن دستور و پوشش خروجی‌های مدل، منابع بررسی تعارض قواعد، تشخیص تغییر قواعد مدیریت‌شده و ترتیب تنظیم طرح‌وارهٔ مورد اعتماد SQLite در CodeGraph اصلاح شدند. نصب هوک برای worktree و submodule دستی است.",
    "ar": "عولجت ملاحظات المراجعة المتبقية في التثبيت الصريح للخطافات وحدود فحص التعليمات ومخرجات النموذج وموارد كشف تعارض القواعد والتحقّق من انحراف القواعد المُدارة وترتيب إعداد المخطط الموثوق في SQLite ضمن CodeGraph. يبقى تثبيت الخطافات يدويًا في worktree وsubmodule."
  },
  "Bound WebUI Markdown source reads and full-workspace tree/reindex scans; preflight proposed edits against limits and restore HTML badges only in safe text context.": {
    "fa": "خواندن Markdown در WebUI و پیمایش درخت و بازنمایه‌سازی کل پروژه محدود شد. ویرایش پیشنهادی پیشاپیش با محدودیت‌ها سنجیده می‌شود و نشان‌های HTML فقط در بافت متنی امن بازگردانده می‌شوند.",
    "ar": "قُيّدت قراءة Markdown في WebUI ومسح شجرة المشروع وإعادة فهرسته بالكامل. تُفحص التعديلات المقترحة مسبقًا وتُستعاد شارات HTML في سياق نصّي آمن فقط."
  },
  "Bound persisted RAG JSON cache reads before allocation and on growth (64 MiB vector/chunks; 8 MiB manifest/graph); reject oversize serialized writes before replacing prior files.": {
    "fa": "خواندن کش JSON ذخیره‌شدهٔ RAG پیش از تخصیص حافظه و هنگام رشد محدود شد، 64 MiB برای بردارها و قطعه‌ها و 8 MiB برای فهرست و گراف. دادهٔ سریال‌شدهٔ بزرگ‌تر از حد پیش از جایگزینی فایل‌های قبلی رد می‌شود.",
    "ar": "قُيّدت قراءة ذاكرة RAG المحفوظة بصيغة JSON قبل تخصيص الذاكرة وعند النمو إلى 64 MiB للمتجهات والمقاطع و8 MiB للفهرس والرسم. تُرفض الكتابة المتجاوزة بعد التسلسل قبل استبدال الملفات السابقة."
  },
  "Re-derive disk-loaded RAG chunks, metadata and vectors from readable Markdown before local MCP queries, even on a matching claimed source hash; replace forged entries and drop unverifiable source records.": {
    "fa": "پیش از پرس‌وجوی محلی MCP، قطعه‌ها، فراداده و بردارهای RAG روی دیسک از Markdown خواندنی بازسازی می‌شوند، حتی اگر هش اعلامی مطابق باشد. دادهٔ جعلی جایگزین و رکوردهای با منبع تأییدناپذیر حذف می‌شوند.",
    "ar": "تُشتق مقاطع RAG وبياناتها الوصفية ومتجهاتها المحمّلة من القرص مجددًا من Markdown قابل للقراءة قبل استعلامات MCP المحلية حتى عند تطابق البصمة المعلنة. تُستبدل المدخلات المزوّرة وتُحذف السجلات التي يتعذّر التحقّق من مصدرها."
  },
  "Reject structurally inconsistent local RAG vector caches, including orphaned, duplicate or missing chunks, clear stale cache data on failed load, and rebuild from workspace Markdown.": {
    "fa": "کش محلی بردارهای RAG با ساختار ناسازگار یا قطعه‌های بی‌مرجع، تکراری یا مفقود رد می‌شود. در صورت شکست بارگذاری، کش کهنه پاک و از Markdown پروژه بازسازی می‌شود.",
    "ar": "تُرفض ذاكرة متجهات RAG المحلية غير المتّسقة بنيويًا بما فيها المقاطع اليتيمة أو المكرّرة أو المفقودة. عند فشل التحميل تُمسح البيانات القديمة ويُعاد البناء من Markdown المشروع."
  },
  "Bound loopback WebUI SSE to 16 active streams, reject excess clients with HTTP 429, disconnect backpressured clients, and close streams on shutdown.": {
    "fa": "در WebUI محلی حداکثر 16 جریان SSE فعال می‌ماند. درخواست اضافی HTTP 429 می‌گیرد، اتصال مصرف‌کنندگان عقب‌مانده قطع می‌شود و هنگام خاموشی جریان‌ها بسته می‌شوند.",
    "ar": "حُدّدت تدفقات SSE النشطة في WebUI على عنوان الاسترجاع المحلي بـ16. يتلقّى العملاء الزائدون HTTP 429 ويُفصل المتأخّرون عن استهلاك البيانات وتُغلق التدفقات عند الإيقاف."
  },
  "Enforced symlink-safe canonical workspace containment across `TelemetryEventBus` (with Windows-compatible `ftruncateSync`), rule sync, `read_megaman_doc`, WebUI file API (rejecting symlinks, secrets, and `.git` paths), and RAG stores, plus serialized Windows vector store commits.": {
    "fa": "مرز مسیر واقعی پروژه در `TelemetryEventBus` با `ftruncateSync` سازگار با ویندوز، همگام‌سازی قواعد، `read_megaman_doc`، رابط فایل WebUI و مخازن RAG در برابر پیوند نمادین محافظت شد. رابط فایل پیوندها، اسرار و مسیرهای `.git` را رد می‌کند. ثبت بردارها در ویندوز به‌ترتیب انجام می‌شود.",
    "ar": "فُرضت حدود المسار الحقيقي للمشروع مع حماية من الروابط الرمزية في `TelemetryEventBus` باستخدام `ftruncateSync` المتوافق مع Windows ومزامنة القواعد و`read_megaman_doc` وواجهة ملفات WebUI ومخازن RAG. ترفض الواجهة الروابط والأسرار ومسارات `.git` وتُنفّذ عمليات حفظ المتجهات بالتتابع في Windows."
  },
  "Restrict approval-gated sync to ordinary repository roots, matching checked-out branches, one validated credential-free HTTPS or native absolute local origin, and fast-forward-only updates (direct source pulls may not update remote-tracking refs). Reject inherited repository/SSH selectors, linked worktrees, and unsupported transports; private/custom profiles require separately reviewed manual Git.": {
    "fa": "همگام‌سازی با تأیید فقط از ریشهٔ مخزن عادی، با شاخهٔ جاری منطبق و یک origin معتبر انجام می‌شود، HTTPS بدون اطلاعات ورود یا مسیر مطلق محلی بومی. فقط fast-forward مجاز است. دریافت مستقیم ممکن است ارجاع‌های رهگیری ریموت را به‌روز نکند. انتخابگرهای ارثی مخزن و SSH، ‏worktree پیوندی و انتقال پشتیبانی‌نشده رد می‌شوند. پروفایل خصوصی یا سفارشی به Git دستی با بازبینی جدا نیاز دارد.",
    "ar": "تقتصر المزامنة بموافقة على جذر مستودع عادي وفرع حالي مطابق ومصدر origin واحد مُعتمد عبر HTTPS بلا بيانات اعتماد أو مسار محلي مطلق بصيغة النظام. يُسمح فقط بـfast-forward وقد لا يُحدّث السحب المباشر مراجع التتبّع البعيدة. تُرفض محدّدات المستودع وSSH الموروثة وأشجار العمل المرتبطة ووسائل النقل غير المدعومة. تتطلّب الإعدادات الخاصة أو المخصّصة Git يدويًا بمراجعة منفصلة."
  },
  "Isolate sync from inherited global and injected Git configuration with a temporary empty regular config file (POSIX and Windows compatible, replacing the initial Windows null-device approach that failed Windows CI); global credential helpers, URL rewrites, LFS/checkout filters, line-ending settings, and `safe.directory` no longer apply to the tool. Nonstandard/auth-dependent workflows require a reviewed manual flow; ordinary Git configuration is not changed.": {
    "fa": "یک فایل عادی خالی و موقت سازگار با POSIX و Windows جایگزین روش دستگاه تهی شد که در CI ویندوز شکست خورده بود. همگام‌سازی از تنظیمات سراسری ارثی و تزریقی Git جدا شد. ابزار دیگر از کمک‌برنامه‌های سراسری ورود، بازنویسی URL، فیلترهای LFS و checkout، تنظیمات پایان خط و `safe.directory` استفاده نمی‌کند. روندهای غیرمعمول یا وابسته به احراز هویت نیاز به اجرای دستی بازبینی‌شده دارند. تنظیمات عادی Git تغییر نمی‌کند.",
    "ar": "حلّ ملف عادي فارغ مؤقت متوافق مع POSIX وWindows محلّ جهاز العدم الذي فشل في CI على Windows. عُزلت المزامنة عن إعدادات Git العامة الموروثة والمحقونة. لم تعد مساعدات الاعتماد العامة وإعادة كتابة URL ومرشّحات LFS وcheckout وإعدادات نهايات الأسطر و`safe.directory` تسري على الأداة. تتطلّب الحالات غير القياسية أو المعتمدة على المصادقة إجراءً يدويًا مراجعًا. تبقى إعدادات Git العادية دون تغيير."
  },
  "Reject nonstandard repository-local Git configuration before an approval-gated sync, including executable filters, drivers, helpers, and config includes; suppress unsafe pull output while acknowledging possible workspace changes.": {
    "fa": "پیش از همگام‌سازی تأییدشده، تنظیمات غیرمعمول محلی Git از جمله فیلترها، راه‌اندازها، کمک‌برنامه‌های اجرایی و ارجاع به تنظیمات دیگر رد می‌شوند. خروجی ناامن pull پنهان می‌شود و دربارهٔ تغییر احتمالی پروژه هشدار داده می‌شود.",
    "ar": "تُرفض إعدادات Git المحلية غير القياسية قبل المزامنة بموافقة، ومنها المرشّحات وبرامج التشغيل والمساعدات التنفيذية وتضمين إعدادات أخرى. يُحجب خرج pull غير الآمن مع تنبيه إلى احتمال تغيّر المشروع."
  },
  "Run AC-19 and AC-20 against the root PowerShell sync script; fail closed if the script is missing instead of silently skipping the security gate.": {
    "fa": "آزمون‌های AC-19 و AC-20 روی اسکریپت همگام‌سازی PowerShell ریشه اجرا می‌شوند. نبود اسکریپت باعث شکست بررسی امنیتی می‌شود.",
    "ar": "يعمل AC-19 وAC-20 على سكربت مزامنة PowerShell في الجذر. يفشل الفحص الأمني عند غياب السكربت بدل تخطّيه بصمت."
  },
  "Harden `saveCheckpoint` in `src/handoff/checkpoint-store.ts` (PR #38, `MM-STITCH-PILOT-01`) to validate each parent directory (`.megaman` and `.megaman/sessions`) against the canonical workspace root before creation and again before write, reject symlinks/junctions/dangling links and file collisions with `E_PATH_FORBIDDEN`, and create checkpoints via exclusive safe open (`O_WRONLY | O_CREAT | O_EXCL` plus portable `O_NOFOLLOW ?? 0`) with handle closure and partial-file cleanup in `finally`.": {
    "fa": "`saveCheckpoint` در `src/handoff/checkpoint-store.ts` در PR #38 با شناسهٔ `MM-STITCH-PILOT-01`، پوشه‌های والد `.megaman` و `.megaman/sessions` را پیش از ساخت و دوباره پیش از نوشتن با ریشهٔ واقعی پروژه می‌سنجد. پیوند نمادین، junction، پیوند شکسته و تداخل فایل با `E_PATH_FORBIDDEN` رد می‌شوند. نقطهٔ بازیابی با بازکردن انحصاری امن، `O_WRONLY | O_CREAT | O_EXCL` و گزینهٔ قابل‌حمل `O_NOFOLLOW ?? 0`، ساخته می‌شود. بستن دستگیره و پاک‌سازی فایل ناقص در `finally` انجام می‌شود.",
    "ar": "يتحقّق `saveCheckpoint` في `src/handoff/checkpoint-store.ts` ضمن PR #38 بالمعرّف `MM-STITCH-PILOT-01` من المجلّدين الأبويين `.megaman` و`.megaman/sessions` مقابل الجذر الحقيقي قبل الإنشاء ومجدّدًا قبل الكتابة. تُرفض الروابط الرمزية ونقاط الوصل والروابط المعلّقة وتعارضات الملفات بالخطأ `E_PATH_FORBIDDEN`. تُنشأ نقطة الحفظ بفتح حصري آمن باستخدام `O_WRONLY | O_CREAT | O_EXCL` والخيار المحمول `O_NOFOLLOW ?? 0` ويُغلق المقبض ويُنظّف الملف الناقص في `finally`."
  },
  "Harden `src/handoff/git-collector.ts` (PR #39 and PR #40) to disable executable Git config options (`--no-ext-diff`, `--no-textconv`), isolate global/system Git config via a private empty regular file, restrict the child environment, preflight local Git config names fail-closed, reject alternate repository selectors and unsupported profiles, and omit submodule inspection while preserving ordinary handoff/doctor behavior.": {
    "fa": "در `src/handoff/git-collector.ts` در PR #39 و PR #40 اجرای تنظیمات Git با `--no-ext-diff` و `--no-textconv` غیرفعال شد. تنظیمات سراسری و سیستمی با فایل عادی خالی خصوصی جدا شدند. محیط فرایند فرزند محدود است و شکست بررسی اولیهٔ نام تنظیمات محلی اجرا را متوقف می‌کند. انتخابگر جایگزین مخزن و پروفایل پشتیبانی‌نشده رد می‌شوند. بررسی زیرماژول حذف شد و رفتار عادی handoff و doctor حفظ شد.",
    "ar": "في `src/handoff/git-collector.ts` ضمن PR #39 وPR #40 عُطّلت خيارات Git التنفيذية عبر `--no-ext-diff` و`--no-textconv` وعُزلت الإعدادات العامة والنظامية بملف عادي خاص فارغ. قُيّدت بيئة العملية الفرعية ويتوقّف التنفيذ إذا تعذّر فحص أسماء الإعدادات المحلية مسبقًا. تُرفض محدّدات المستودع البديلة والملفات التعريفية غير المدعومة. أُلغي فحص الوحدات الفرعية مع حفظ السلوك المعتاد لـhandoff وdoctor."
  },
  "Improved beginner-facing CLI help: `megaman`, `megaman help`, `megaman --help`, and `megaman -h` now show command descriptions, important options, a recommended first-run path, and practical examples.": {
    "fa": "راهنمای `megaman`، `megaman help`، `megaman --help` و `megaman -h` برای تازه‌کاران توضیح فرمان‌ها، گزینه‌های مهم، مسیر پیشنهادی شروع و مثال عملی دارد.",
    "ar": "تعرض مساعدة `megaman` و`megaman help` و`megaman --help` و`megaman -h` للمبتدئين وصف الأوامر والخيارات المهمة ومسارًا مقترحًا للبدء وأمثلة عملية."
  },
  "Full conflict scan (Phase 2): recursive discovery of rule files (`.cursor/rules/`, `.claude/`, subfolders, `*.mdc`, `.cursorrules`), Persian rule detection (همیشه/هرگز, باید/نباید and 6 more pairs, with ی/ک and ZWNJ normalization), paraphrase detection via concept matching, per-conflict `recommendation` with `Keep:` / `Fix:` guidance printed by `megaman lint`, and hash-missing drift reported as `drifted` instead of `untracked`. Generated adapter targets are excluded from the scan (derived from the real adapters, so `CLAUDE.md` and `.agent/rules/megaman-core.md` are no longer triple-reported).": {
    "en": "Full conflict scan (Phase 2): recursive discovery of rule files (`.cursor/rules/`, `.claude/`, subfolders, `*.mdc`, `.cursorrules`), Persian rule detection (always/never, must/must not and 6 more pairs, with yeh/kaf and ZWNJ normalization), paraphrase detection via concept matching, per-conflict `recommendation` with `Keep:` / `Fix:` guidance printed by `megaman lint`, and hash-missing drift reported as `drifted` instead of `untracked`. Generated adapter targets are excluded from the scan (derived from the real adapters, so `CLAUDE.md` and `.agent/rules/megaman-core.md` are no longer triple-reported).",
    "fa": "در فاز 2، جست‌وجوی بازگشتی قواعد در `.cursor/rules/`، `.claude/`، زیرپوشه‌ها، `*.mdc` و `.cursorrules` اضافه شد. تشخیص قواعد فارسی شامل همیشه/هرگز، باید/نباید و 6 جفت دیگر با یکسان‌سازی ی، ک و نیم‌فاصله است. تطبیق مفهومی بازنویسی‌ها را می‌یابد. برای هر تعارض `recommendation` با راهنمای `Keep:` و `Fix:` در خروجی `megaman lint` می‌آید. نبود هش با `drifted` به‌جای `untracked` گزارش می‌شود. خروجی‌های تولیدی آداپتورها از اسکن کنار گذاشته می‌شوند تا `CLAUDE.md` و `.agent/rules/megaman-core.md` سه بار گزارش نشوند.",
    "ar": "تضيف المرحلة 2 اكتشاف القواعد تكراريًا في `.cursor/rules/` و`.claude/` والمجلّدات الفرعية و`*.mdc` و`.cursorrules`. يتعرّف الفحص على القواعد الفارسية همیشه/هرگز وباید/نباید و6 أزواج أخرى مع توحيد ی وک والفاصل عديم العرض، ويكشف إعادة الصياغة بمطابقة المفاهيم. يظهر لكل تعارض `recommendation` مع إرشادات `Keep:` و`Fix:` في خرج `megaman lint`. يُبلّغ عن غياب البصمة بالحالة `drifted` بدل `untracked`. تُستبعد مخرجات المحوّلات المولّدة وفق المحوّلات الفعلية فلا يتكرّر الإبلاغ عن `CLAUDE.md` و`.agent/rules/megaman-core.md` ثلاث مرات."
  },
  "Concept matches no longer depend on whether `similarityThreshold` was passed explicitly (follow-up to the Codex review note on PR #10): the same threshold value now behaves the same passed or not.": {
    "fa": "پس از بازبینی Codex در PR #10، مقدار یکسان آستانهٔ تطبیق مفهومی چه `similarityThreshold` صریحاً داده شود چه نشود، نتیجهٔ یکسان دارد.",
    "ar": "بعد مراجعة Codex في PR #10 تعطي عتبة المطابقة المفاهيمية نفسها النتيجة ذاتها سواء مُرّر `similarityThreshold` صراحة أم لا."
  },
  "Native update checker (`megaman update` + `< 0.2.3` enforcement).": {
    "fa": "بررسی داخلی به‌روزرسانی با `megaman update` و اعمال محدودیت `< 0.2.3` اضافه شد.",
    "ar": "أضيف فاحص تحديثات مدمج عبر `megaman update` مع فرض القيد `< 0.2.3`."
  },
  "Auto-handoff trigger (`megaman doctor --pre-exit` / `--pre-commit`) and opt-in pre-commit hook installer (`--install-pre-commit-hook`).": {
    "fa": "تحویل خودکار با `megaman doctor --pre-exit` و `--pre-commit` و نصب اختیاری هوک پیش از ثبت با `--install-pre-commit-hook` اضافه شد.",
    "ar": "أضيف تشغيل التسليم تلقائيًا عبر `megaman doctor --pre-exit` و`--pre-commit` وتثبيت خطاف ما قبل التسجيل اختياريًا عبر `--install-pre-commit-hook`."
  },
  "Richer handoff brief (`failingTests`, `openTodos`, `changedFilesCount`, `headSha`) and honest `STALE` resume detection.": {
    "fa": "خلاصهٔ تحویل اکنون `failingTests`، `openTodos`، `changedFilesCount` و `headSha` را دارد و هنگام ادامه وضعیت `STALE` را دقیق‌تر تشخیص می‌دهد.",
    "ar": "أضيفت `failingTests` و`openTodos` و`changedFilesCount` و`headSha` إلى ملخّص التسليم وتحسّن تشخيص الحالة `STALE` عند الاستئناف."
  },
  "Incremental re-indexing in `search_knowledge` for modified `.md` files.": {
    "fa": "در `search_knowledge` فایل‌های تغییرکردهٔ `.md` به‌صورت افزایشی بازنمایه‌سازی می‌شوند.",
    "ar": "يعيد `search_knowledge` فهرسة ملفات `.md` المعدّلة تدريجيًا."
  },
  "Windows CRLF normalization in `scripts/sync-release-metadata.mjs` and `.gitattributes` (`eol=lf`).": {
    "fa": "پایان خط CRLF ویندوز در `scripts/sync-release-metadata.mjs` و `.gitattributes` با تنظیم `eol=lf` یکسان شد.",
    "ar": "وُحّدت نهايات أسطر Windows من نوع CRLF في `scripts/sync-release-metadata.mjs` و`.gitattributes` بالإعداد `eol=lf`."
  },
  "Resolved CodeQL security & file-system race alerts (YAML backslash escaping, atomic writes, `ENOENT` handling, semver cache validation).": {
    "fa": "هشدارهای امنیتی و رقابت دسترسی فایل CodeQL با اصلاح بک‌اسلش در YAML، نوشتن اتمی، مدیریت `ENOENT` و اعتبارسنجی کش semver رفع شدند.",
    "ar": "عولجت تنبيهات CodeQL الأمنية وسباقات الوصول إلى الملفات بتصحيح تهريب الشرطة المائلة العكسية في YAML والكتابة الذرّية ومعالجة `ENOENT` والتحقّق من ذاكرة semver."
  },
  "Remove personal docs from npm package, remove `PACKAGE_ROOT` fallback in sync and doc-read, remove default handoff wikilinks.": {
    "fa": "اسناد شخصی از بستهٔ npm، مسیر جایگزین `PACKAGE_ROOT` از همگام‌سازی و خواندن سند، و پیوندهای ویکی پیش‌فرض از تحویل حذف شدند.",
    "ar": "أزيلت الوثائق الشخصية من حزمة npm والمسار الاحتياطي `PACKAGE_ROOT` من المزامنة وقراءة الوثائق وروابط الويكي الافتراضية من التسليم."
  },
  "Remove all traces of a private client project from public docs and examples.": {
    "fa": "همهٔ نشانه‌های پروژهٔ خصوصی مشتری از مستندات و نمونه‌های عمومی حذف شدند.",
    "ar": "أزيلت جميع آثار مشروع عميل خاص من الوثائق والأمثلة العامة."
  },
  "Refactored `.github/workflows/deploy-pages.yml` into the official 2-job (`build` + `deploy`) GitHub Pages pattern to eliminate `Multiple artifacts named \"github-pages\"` failures on re-runs.": {
    "fa": "`.github/workflows/deploy-pages.yml` به الگوی رسمی GitHub Pages با 2 کار با `build` و `deploy` تغییر کرد تا خطای `Multiple artifacts named \"github-pages\"` در اجرای مجدد رفع شود.",
    "ar": "اعتُمد في `.github/workflows/deploy-pages.yml` نمط GitHub Pages الرسمي المكوّن من 2 من المهام، `build` و`deploy` لمعالجة خطأ `Multiple artifacts named \"github-pages\"` عند إعادة التشغيل."
  },
  "Zero-CDN local `.md-badge` pill rendering for GitHub README HTML badges in WebUI preview (`extractHtmlBadges` in `src/webui/client/markdown-script.ts`).": {
    "fa": "نشان‌های HTML در README گیت‌هاب در پیش‌نمایش WebUI با `.md-badge` به‌صورت محلی و بدون CDN نمایش داده می‌شوند. اجرا در `extractHtmlBadges` در فایل `src/webui/client/markdown-script.ts` است.",
    "ar": "تُعرض شارات HTML في README على GitHub محليًا عبر `.md-badge` في معاينة WebUI دون CDN باستخدام `extractHtmlBadges` في `src/webui/client/markdown-script.ts`."
  },
  "Synced landing page (`docs/index.html`) version badges and documentation to `v0.2.2`.": {
    "fa": "نشان‌های نسخهٔ صفحهٔ اصلی در `docs/index.html` و مستندات با `v0.2.2` هماهنگ شدند.",
    "ar": "وُحّدت شارات الإصدار في الصفحة الرئيسية `docs/index.html` والوثائق مع `v0.2.2`."
  },
  "Upgraded Obsidian WebUI Markdown preview renderer (`src/webui/client/markdown-script.ts`) with GFM tables (`<thead>`/`<tbody>`), standard/local/external link rendering with strict XSS protocol guard (`javascript:`/`data:`/`vbscript:` blocked), styled inline file/license badges for non-`.md` relative links, RTL Arabic/Persian blockquotes with inline formatting and logical padding, clean stripping of raw HTML layout wrappers (`<div>`/`<p>`/`<br>`) without weakening XSS escaping, and clean Connections tab labels (stripping wrapping backticks).": {
    "fa": "نمایشگر Markdown در WebUI سبک Obsidian در `src/webui/client/markdown-script.ts` از جدول‌های GFM با `<thead>` و `<tbody>`، پیوندهای عادی، محلی و خارجی با مسدودسازی `javascript:`، `data:` و `vbscript:` برای پیشگیری از XSS، و نشان فایل و مجوز برای پیوندهای نسبی غیر `.md` پشتیبانی می‌کند. نقل‌قول‌های فارسی و عربی با قالب درون‌خطی و فاصلهٔ منطقی راست‌به‌چپ شدند. پوشش‌های خام HTML یعنی `<div>`، `<p>` و `<br>` با حفظ گریزدهی XSS حذف و برچسب‌های زبانهٔ Connections از بک‌تیک اضافی پاک شدند.",
    "ar": "يدعم عارض Markdown في WebUI بأسلوب Obsidian في `src/webui/client/markdown-script.ts` جداول GFM مع `<thead>` و`<tbody>` وروابط عادية ومحلية وخارجية مع حظر `javascript:` و`data:` و`vbscript:` للوقاية من XSS وشارات ملفات وتراخيص للروابط النسبية غير `.md`. صارت الاقتباسات العربية والفارسية من اليمين إلى اليسار بتنسيق داخلي وحشو منطقي. تُزال أغلفة HTML الخام `<div>` و`<p>` و`<br>` مع حفظ ترميز الحماية من XSS وتُنظّف تسميات تبويب Connections من علامات الاقتباس الخلفية الزائدة."
  }
};
