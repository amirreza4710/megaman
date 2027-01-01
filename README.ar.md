<p align="center">
  <img src="assets/banner.svg" alt="نواة ميغامان المركزية — عقل مشترك واحد لكل أدوات الذكاء الاصطناعي" width="100%" />
</p>

<p align="center">
  <a href="README.md">🇮🇷 فارسی</a> &nbsp;|&nbsp;
  <strong>🇸🇦 العربية</strong> &nbsp;|&nbsp;
  <a href="README.en.md">🇬🇧 English</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@amirreza4710/megaman-mcp"><img src="https://img.shields.io/npm/v/@amirreza4710/megaman-mcp" alt="npm version" /></a>
  <a href="https://github.com/amirreza4710/megaman/actions/workflows/security.yml"><img src="https://github.com/amirreza4710/megaman/actions/workflows/security.yml/badge.svg" alt="Security CI" /></a>
  <img src="https://img.shields.io/badge/provenance-OIDC-blue" alt="OIDC Provenance" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" /></a>
</p>

<div dir="rtl">

# النواة المركزية ميغومان (Megaman Central Core)

**خادم MCP وCLI محليان لمعرفة Markdown ومزامنة القواعد وتسليمات Git الآمنة**

النواة المركزية **ميغومان (مگامن)** هي حزمة npm مفتوحة المصدر ونواة تطوير local-first توفر خادم MCP وCLI محليين لفهرسة وبحث Markdown، ومزامنة القواعد، وفحص التعارضات، وتسليمات Git. ويمكن استخدامها كلبنة أساسية في سير العمل وعمليات التنسيق الأكبر إلى جانب عملاء MCP والأدوات المستضافة؛ غير أن نواتها لا تعتمد على خدمة خارجية ولا ترسل بيانات مساحة العمل إليها.

## أبرز ميزات الإصدار `<!-- MEGAMAN:VERSION -->v0.3.1<!-- /MEGAMAN:VERSION -->` (Local-First Suite)

> يوفّر stdio افتراضيًا 11 أداة. عند تفعيل HTTP اختياريًا مع المصادقة تتاح 6 أدوات للقراءة فقط. تتضمن الحزمة ملف SOUL.md. Node.js 22+ · CodeGraph SQLite · Node.js 22.13+. تحقّق من الإصدار المثبّت قبل استخدام هذه الميزات. [npm registry](https://www.npmjs.com/package/@amirreza4710/megaman-mcp) · [MEGAMAN_TRANSPORT=http](docs/REMOTE_MCP.md)
>
> قد يختلف إصدار المصدر عن إصدار npm المنشور. لا تشغّل مزامنة القواعد مع npm 0.3.0؛ تحقّق من احتواء الإصدار المثبّت على الإصلاح (0.3.1 أو أحدث) قبل الاستخدام.
>
> **HTTP (6)** — `get_project_status`, `read_megaman_doc`, `search_knowledge`, `get_related_notes`, `codegraph_lookup`, `codegraph_blast_radius`.

- **RAG محلي + واجهة ويب Obsidian (`megaman ui`)**: بحث متجهي محلي، رسم بياني للمعرفة ثنائي الأبعاد (2D Knowledge Graph)، دعم RTL/LTR، منفذ تلقائي (auto port fallback)، وواجهة داكنة ثلاثية الأجزاء على `127.0.0.1` بدون أي CDN خارجي، مع تحديثات SSE المباشرة وحماية ضد DNS Rebinding وPath Traversal.
- **رسم CodeGraph الاختياري (`megaman-codegraph-index`)**: بعد تثبيت الحزمة، شغّل الأمر المستقل من جذر مساحة العمل؛ يعرض `megaman-codegraph-index --help` المساعدة فقط. يتطلب Node.js 22.13+‎. بخلاف `megaman index` الذي يفهرس معرفة Markdown، ينشئ هذا الأمر رسمًا محليًا غير مكتمل لوحدات الشيفرة. أعد الفهرسة بعد تغييرات الشيفرة؛ الأسماء المستعارة وأجزاء من JSX/TSX غير مدعومة. استعلم عن اللقطة المحدودة بواسطة `codegraph_lookup` و`codegraph_blast_radius`.
- **تسليم السياق عبر Git (`Git Handoff`)**: إنشاء واستئناف ملخصات الجلسات بين الوكلاء والفروع (`create_handoff` / `resume_latest_handoff`).
- **مزامنة البيئات المتعددة (`megaman sync`)**: مزامنة القواعد عبر Cursor وWindsurf وClaude Code وCopilot وAntigravity.
- **موافقة صريحة للمزامنة**: الأداة المغيّرة `sync_megaman_branch` محددة بـ `requires_approval: true` ويجب أن يوافق المضيف عليها قبل الاستدعاء.
- **مدقق تعارض القواعد (`megaman lint`)**: اكتشاف انحراف القواعد والتعارضات (`check_rule_drift`، `audit_rule_conflicts`).
- **١١ أداة MCP وواجهة سطر أوامر `megaman` (`megaman-mcp` و`megaman`)**: مجموعة أدوات MCP متكاملة (`read_megaman_doc`، `sync_megaman_branch`، `get_project_status`، `search_knowledge`، `get_related_notes`، `create_handoff`، `resume_latest_handoff`، `check_rule_drift`، `audit_rule_conflicts`, `codegraph_lookup`, `codegraph_blast_radius`) متوافقة مع `mcp-manifest.json` وأوامر `index` و`ui` و`sync` و`doctor` و`lint` و`handoff`.

## هيكل الركائز الأساسية (Core Pillars)

| الملف | الدور والمسؤولية |
|---|---|
| [`BOOT.md`](BOOT.md) | بوابة الإقلاع الموحدة (Universal Bootloader)، وقواعد التمهيد الفوري، وبنية المزامنة |
| [`MEGA_RECORDS.md`](MEGA_RECORDS.md) | النواة الفلسفية، مثلث الإلهام (`Arcane` / `One Piece` / `Megaman`)، وسلسلة التفكير ذات المراحل الخمس |
| [`AGENT_STYLE.md`](AGENT_STYLE.md) | طاقم الأقمار الصناعية الثلاثي (`Megabit`، `Megabyte`، `Megarecords`)، التوجيه ثلاثي المسارات، وسياسة اقتصاد التوكنات |
| [`VISUAL_MATRIX.md`](VISUAL_MATRIX.md) | مصفوفة الهوية البصرية ذات 8 مكونات ولوحة الألوان ثنائية العالم (`Zaun / Piltover`) |
| [`ISLAND_TEMPLATE.md`](ISLAND_TEMPLATE.md) | قانون عزل الجزر (Island Isolation) ومخطط البنية المعمارية ذو 6 طبقات |
| [`HANDOVER_SYSTEM_TRANSFER.md`](HANDOVER_SYSTEM_TRANSFER.md) | الحالة الحية للمشاريع، نقاط الحفظ، وخارطة الطريق |
| [`SOUL.md`](SOUL.md) | الدستور السلوكي الرسمي ثنائي اللغة والمضمّن في الحزمة بطبقة أولى غير قابلة للتغيير؛ ولا يمكن تخصيص سوى حقول الطبقة الثانية الموثقة عبر `SOUL.local.json` المحلي |
| [`sync-megaman.ps1`](sync-megaman.ps1) | نص برمجي للمزامنة المحلية والسحابية |

## جوهر ميغومان ومنطق التسمية ومداخل القادمين الجدد

يحمل ميغومان حنين **Variable Weapon System**: نختار الأداة المناسبة لكل مرحلة مع الحفاظ على النواة الأخلاقية ووكالة الإنسان. وتشكل أسماء الأقمار مقياساً عملياً: `Megabit` هو وحدة الاستراتيجية والنقد، و`Megabyte` وحدة التنفيذ القابل للتسليم، و`Megarecords` هي الذاكرة المتراكمة للمشاريع.

للقادمين الجدد، يقدم الثالوث الثقافي مداخل بسيطة بلا حرق للأحداث: `Arcane` جسر بين المشكلات الواقعية والتقنية المتقدمة؛ و`One Piece` نموذج للطاقم المتكامل والجزر المستقلة؛ و`Naruto` تذكير بأن التدريب والنمو المسؤول يتراكمان.

### ركائز SOUL والتخصيص المحلي

ملف `SOUL.md` هو الدستور السلوكي **المضمّن في الحزمة**: الطبقة الأولى الأخلاقية والأمنية ثابتة، بينما تحتوي الطبقة الثانية على ملف ابتدائي عام. ولا تتطور الطبقة الثانية إلا عبر **Observe → Propose → Confirm**. عند الحاجة إلى تفضيلات محلية، أنشئ فقط `SOUL.local.json` داخل مساحة العمل؛ فهو اختياري ومتجاهل في Git وتتحقق منه مخططات Zod الصارمة. أما `SOUL.local.md` فليس صيغة تشغيلية، لأن النص الحر لا يفرض حدود الطبقة الثانية. ولا يستطيع الإعداد المحلي تجاوز الطبقة الأولى أو الموافقة أو حواجز الأمان أو عقد مستودع `AGENTS.md`.

## التثبيت كخادم MCP (Install as MCP Server)

> يتم توقيع الإصدارات عبر `npm provenance` باستخدام `OIDC` وتُرفق بملف `CycloneDX SBOM` (`sbom.cdx.json`). راجع [`THREAT_MODEL.md`](THREAT_MODEL.md) و[`SECURITY.md`](SECURITY.md).
> 🌐 **الدليل التفاعلي والتجربة الحية في ١٠ ثوانٍ:** [https://amirreza4710.github.io/megaman/](https://amirreza4710.github.io/megaman/)

### المتطلبات
- Node.js 22+

### جذر مساحة العمل (Workspace root)

يستخدم خادم stdio المحلي دليل العمل الخاص بالعملية عند التشغيل، ولا يختار تلقائيًا جذر Git أو المشروع المفتوح في بيئة التطوير. اضبط دليل تشغيل الخادم على جذر المشروع المقصود باستخدام إعدادات المضيف المدعومة. قبل قراءة مستندات المشروع أو البحث أو الفهرسة أو المزامنة، استدعِ أداة القراءة فقط `get_project_status` وتحقّق من قيمة `cwd`. إذا اختلف المسار، صحّح إعداد المضيف وأعد تشغيل الخادم؛ ففتح مشروع في بيئة التطوير وحده لا يضمن هذا الدليل. شغّل أوامر CLI من الجذر نفسه.

لا يعدّل فحص stdio المحلي باستخدام `get_project_status` شيفرة المشروع، لكنه يسجّل اسم الأداة في سجل النشاط المحلي `.megaman/activity.jsonl`. قد يظهر هذا الملف المُنشأ في `git status --short` إذا لم يُستثنَ. هذا تسجيل محلي وليس قياسًا عن بُعد إلى جهة خارجية؛ راجع قواعد تجاهل الحالة المُنشأة دون إخفاء الشيفرة أو ملاحظات المستخدم.

### تثبيت قابل للتحقق (Verified install)

عندما تكون قابلية تكرار سلسلة التوريد مهمة، نفّذ هذه الأوامر واحدًا تلو الآخر في مجلد جديد وفارغ وخاص منفصل عن مساحة عمل المشروع، قبل تشغيل MCP. الإصدار 0.3.1 مثال لإصدار منشور؛ راجع الإصدار المحدد قبل الاستخدام. توقف قبل تشغيل MCP إذا فشل التثبيت أو التحقق من التوقيع أو التدقيق أو التحقق من الإصدار.

```bash
npm init -y
npm pkg set private=true --json
npm install --ignore-scripts --save-exact --audit=false --fund=false --registry=https://registry.npmjs.org @amirreza4710/megaman-mcp@0.3.1
npm audit signatures --registry=https://registry.npmjs.org
npm audit --omit=dev --registry=https://registry.npmjs.org
node -p "require('./node_modules/@amirreza4710/megaman-mcp/package.json').version"
```

راجع [دليل npm للتحقق من مصدر النشر](https://docs.npmjs.com/viewing-package-provenance/). التدقيق الناجح لا يضمن غياب جميع الثغرات. تثبيت رقم إصدار الحزمة الرئيسية وحده لا يثبّت إصدارات التبعيات غير المباشرة؛ احتفظ بملف `package-lock.json` في هذا المجلد، وأعد التثبيت باستخدام `npm ci --ignore-scripts --registry=https://registry.npmjs.org` ثم أعد التحقق من التوقيعات والتدقيق. راجع تحديثات الإصدار بشكل منفصل بدلاً من التحديث التلقائي.

في إعدادات stdio للمضيف، استخدم الأمر `node` والمسار المطلق للملف `node_modules/@amirreza4710/megaman-mcp/dist/index.js` داخل مجلد التثبيت، واضبط cwd على جذر المشروع المقصود. بعد بدء التشغيل، تحقق من `get_project_status`. أمثلة npx السريعة التالية تستخدم إصدارًا متغيرًا ولا تغني عن مسار التثبيت المدقّق. قد تختلف الحزمة المنشورة عن main.

**خطاف Git الاختياري:** ينشئ المثبّت `--install-pre-commit-hook` حاليًا الأمر غير المثبّت على إصدار `npx -y @amirreza4710/megaman-mcp doctor --pre-commit`، وهو غير مرتبط بهذا التثبيت المدقّق وقد يحلّ إصدارًا آخر أو ينزّله. للتثبيت المدقّق، لا تستخدم المثبّت التلقائي للخطاف. عند الحاجة، راجع الخطاف الموجود دون استبداله، وشغّل Node الموثوق بمساره المطلق مع المسار المطلق للملف `node_modules/@amirreza4710/megaman-mcp/dist/cli.js` من هذا التثبيت المتحقّق، ومرّر `doctor --pre-commit` من جذر المشروع. حافظ على الحواجز الأخرى وتأكد أن رمز الخروج غير الصفري يمنع الالتزام. قد تتحقق الواجهة المحلية من إشعارات التحديث؛ وهذه ليست ضمانة للعمل دون اتصال.

### الطريقة الأولى — تثبيت تلقائي عبر الذكاء الاصطناعي (١٥ ثانية)
انسخ هذا الأمر وأعطه لأي أداة مثل Cursor أو Claude أو Antigravity أو ChatGPT:
```text
تحقّق من Node.js 22+ واضبط npx -y @amirreza4710/megaman-mcp. تحقّق من وجود 11 أداة stdio. استخدم read_megaman_doc أولًا لقراءة SOUL.md المضمّن. اقرأ BOOT.md فقط إذا كان موجودًا في مساحة العمل. لا تشغّل مزامنة القواعد باستخدام npm 0.3.0. تحقّق قبل المزامنة من أن الإصدار المثبّت 0.3.1 أو أحدث.
```

### الطريقة الثانية — التثبيت بسطر واحد
```bash
npx -y @amirreza4710/megaman-mcp
```

### عقد الموافقة لأداة `sync_megaman_branch`

تنفذ هذه الأداة عملية التغيير `git pull`، وهي محددة بـ `requires_approval: true` في `mcp-manifest.json`. في كل استدعاء يجب على مضيف MCP عرض الفرع والتأثير الدقيقين للمستخدم، ثم إرسال الاستدعاء فقط بعد موافقة صريحة لذلك الاستدعاء. لا تُعد الموافقة السابقة أو الضمنية أو الدائمة صالحة؛ وعند الرفض أو غياب الموافقة لا يجوز إرسال الاستدعاء. لا تمنح Megaman الموافقة ذاتياً، كما تتحقق من branch عبر whitelist ومن دون shell interpolation.

تفشل `search_knowledge` بشكل مغلق مع خطأ منظم عند اكتشاف prompt injection.

### Claude Desktop / Cursor
```json
{
  "mcpServers": {
    "megaman": { "command": "npx", "args": ["-y", "@amirreza4710/megaman-mcp"] }
  }
}
```

### VS Code (Copilot)

لإعداد اتصال Copilot جديد، افتح في الجلسة المطلوبة `Chat: Open Customizations` ← MCP Servers ← Add Server. اختر stdio، وأدخل الأمر `npx` مع الوسيطين `-y` و`@amirreza4710/megaman-mcp`، ثم اختر الوجهة المناسبة، مثل `Copilot Global`. ثبّت Node.js 22+ على مضيف التنفيذ وتحقّق أولًا من أداة القراءة فقط `get_project_status`. [مرجع إعدادات VS Code الرسمي](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).

لصيانة إعداد موجود يديره المحرر في `.vscode/mcp.json` (Local harness) فقط، استخدم صيغة `servers` التالية، وليس إعداد Copilot الأصلي أو Claude/Cursor.

```json
{
  "servers": {
    "megaman": { "type": "stdio", "command": "npx", "args": ["-y", "@amirreza4710/megaman-mcp"] }
  }
}
```

## الترخيص (License)

تم نشر هذا المشروع بموجب ترخيص [MIT](LICENSE) مفتوح المصدر.

</div>
