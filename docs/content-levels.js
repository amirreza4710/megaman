/* Aligned with release-manifest.json (published npm vs main / source preview) — Unified 3-Level Explorer Hub */
window.MEGAMAN_LEVELS = {
  en: {
    sectionTitle: "Explore by Technical Depth",
    sectionSub: "One shared rulebook and local MCP hub — explained at your preferred depth.",
    tabs: {
      beginner: "Beginner (Overview)",
      intermediate: "Intermediate (Daily Workflow)",
      advanced: "Advanced (MCP & Security)"
    },
    levels: {
      beginner: {
        headline: "One Shared Rulebook Across AI Tools — Without Repeating Setup",
        lead: "Serve allowlisted docs like `BOOT.md` via `read_megaman_doc` and keep workspace repository rules in `AGENTS.md` so connected AI tools stay aligned.",
        takeaways: [
          "Local-First Stdio & WebUI",
          "Obsidian-Style Local Vault",
          "Explicit Human Approval Gate"
        ],
        cards: [
          {
            tag: "Core Idea",
            title: "One Canonical Rule Source",
            body: "Write your project context and coding rules once. `Cursor`, `Claude Code`, `VS Code`, and `Antigravity` can query the same local MCP server instead of diverging.",
            footer: "1 Rulebook → Connected Clients"
          },
          {
            tag: "Visual Vault",
            title: "Obsidian-Style Local WebUI",
            body: "Browse project markdown notes, properties, and the 2D knowledge graph in a local viewer bound to `127.0.0.1` with zero external CDN requests.",
            footer: "megaman ui · Localhost Viewer"
          },
          {
            tag: "Rule Hygiene",
            title: "Detect Conflicting Directives",
            body: "Run `megaman lint` to scan rule files across folders and flag contradictions or stale adapter copies before they confuse your assistant.",
            footer: "megaman lint + megaman doctor"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp ui"
        ]
      },
      intermediate: {
        headline: "Daily AI Workflow Control: 6 CLI Commands, Drift Checks & Git Handoffs",
        lead: "Keep multi-IDE rules aligned and hand off work between sessions using 6 CLI subcommands, conflict linting, and structured Git-backed checkpoints.",
        takeaways: [
          "6 Unified CLI Commands",
          "Multi-IDE Drift & Conflict Checks",
          "Git-Backed Handoff + Stale Detection"
        ],
        cards: [
          {
            tag: "Unified CLI",
            title: "megaman + 6 Subcommands",
            body: "Index markdown notes, launch the local WebUI, sync rule adapters, diagnose setup, lint conflicts, and write handoffs from one CLI:",
            chips: [
              "megaman index",
              "megaman ui",
              "megaman sync",
              "megaman doctor",
              "megaman lint",
              "megaman handoff"
            ],
            footer: "6 CLI Subcommands"
          },
          {
            tag: "Rule Hygiene",
            title: "Multi-IDE Drift & Conflict Linting",
            body: "Scan `.cursor/rules/`, `.claude/`, `.cursorrules`, `CLAUDE.md`, and `AGENTS.md` for drift or conflicting rules with actionable `Keep:` / `Fix:` guidance.",
            footer: "sync + lint + doctor"
          },
          {
            tag: "Session Handoff",
            title: "Structured Git Handoff Briefs",
            body: "Capture `headSha`, changed files, failing tests, and open TODOs via `create_handoff`, and surface honest `STALE` warnings on resume if Git state moved.",
            footer: "create_handoff + resume_latest_handoff"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp index",
          "npx @amirreza4710/megaman-mcp doctor",
          "npx @amirreza4710/megaman-mcp sync"
        ]
      },
      advanced: {
        headline: "9 npm Tools + main Preview (11 stdio & 6 auth HTTP, CodeGraph)",
        lead: "Published npm ships 9 schema-validated MCP tools (`Node 22+`), local RAG in `.megaman/vectors/`, and approval-gated `sync_megaman_branch`. Current `main` / source preview (unreleased on npm) adds 2 CodeGraph tools (`11 stdio` total, `Node 22.13+`), `6 auth HTTP` tools, and packaged `SOUL.md`.",
        takeaways: [
          "9 Published npm MCP Tools (Node 22+)",
          "main Preview: 11 stdio + 6 auth HTTP",
          "CodeGraph SQLite Requires Node 22.13+"
        ],
        cards: [
          {
            tag: "npm (9) + main Preview (11 stdio)",
            title: "Published npm vs main MCP Surface",
            body: "The first 9 Zod-validated tools ship in published npm (`sync_megaman_branch` requires approval). `codegraph_lookup` and `codegraph_blast_radius` (`11 stdio` total) plus `6 auth HTTP` tools are `main` / source preview (unreleased on npm):",
            chips: [
              "read_megaman_doc",
              "sync_megaman_branch",
              "get_project_status",
              "search_knowledge",
              "get_related_notes",
              "create_handoff",
              "resume_latest_handoff",
              "check_rule_drift",
              "audit_rule_conflicts",
              "codegraph_lookup",
              "codegraph_blast_radius"
            ],
            footer: "9 npm · 11 stdio / 6 auth HTTP (main)"
          },
          {
            tag: "Local RAG & CodeGraph Preview",
            title: "Local RAG (npm) & CodeGraph SQLite (main, Node 22.13+)",
            body: "Local vector index in `.megaman/vectors/` with incremental `.md` re-indexing ships in npm (`Node 22+`). CodeGraph SQLite (`codegraph_lookup` / `codegraph_blast_radius`) is a `main` / source preview requiring `Node 22.13+`.",
            footer: "Node 22+ Baseline · Node 22.13+ CodeGraph"
          },
          {
            tag: "Security Controls",
            title: "Hardened Local WebUI & main Auth HTTP Preview",
            body: "Local WebUI binds to `127.0.0.1` with `Host`/`Origin` DNS-rebinding guards, `.md` path-traversal checks, strict `CSP`, and zero external CDNs. Authenticated HTTP transport (`6 auth HTTP` tools) and packaged `SOUL.md` are `main` / source preview (unreleased on npm).",
            footer: "STRIDE · Abuse Cases · OIDC"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp lint",
          "npx @amirreza4710/megaman-mcp handoff"
        ]
      }
    }
  },

  fa: {
    sectionTitle: "کاوش بر اساس عمق فنی",
    sectionSub: "یک دفترچه قوانین مشترک و هاب محلی MCP — متناسب با سطح فنی شما.",
    tabs: {
      beginner: "مبتدی (نمای کلی)",
      intermediate: "متوسط (جریان کار روزانه)",
      advanced: "پیشرفته (MCP و امنیت)"
    },
    levels: {
      beginner: {
        headline: "یک دفترچه قوانین مشترک برای ابزارهای هوش مصنوعی — بدون تکرار مداوم",
        lead: "مستندات مجاز مانند `BOOT.md` را از طریق `read_megaman_doc` ارائه دهید و قوانین مخزن را در `AGENTS.md` نگه دارید تا ابزارهای متصل همسو بمانند.",
        takeaways: [
          "اجرای محلی‌محور Stdio و WebUI",
          "خزانه بصری شبیه Obsidian",
          "دروازه تأیید صریح انسان"
        ],
        cards: [
          {
            tag: "ایده اصلی",
            title: "یک منبع مرجع برای قوانین",
            body: "زمینه پروژه و قواعد کدنویسی را یک‌بار بنویسید. ابزارهای `Cursor`، `Claude Code`، `VS Code` و `Antigravity` می‌توانند از همان سرور محلی MCP پرس‌وجو کنند.",
            footer: "۱ دفترچه قوانین → کلاینت‌های متصل"
          },
          {
            tag: "خزانه بصری",
            title: "رابط وب محلی شبیه Obsidian",
            body: "یادداشت‌های مارک‌داون، ویژگی‌ها و گراف دانش دوبعدی را در نمایشگر محلی مقید به `127.0.0.1` و بدون هیچ درخواست CDN خارجی مرور کنید.",
            footer: "megaman ui · نمایشگر لوکال‌هاست"
          },
          {
            tag: "بهداشت قوانین",
            title: "شناسایی دستورالعمل‌های متناقض",
            body: "با اجرای `megaman lint` فایل‌های قوانین را بررسی کنید و تعارض‌ها یا کپی‌های قدیمی آداپتر را پیش از گمراه کردن هوش مصنوعی ببینید.",
            footer: "megaman lint + megaman doctor"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp ui"
        ]
      },
      intermediate: {
        headline: "کنترل جریان کار روزانه: ۶ فرمان CLI، بررسی انحراف و تحویل Git",
        lead: "با ۶ زیرفرمان خط فرمان، لینت تعارض قوانین و چک‌پوینت‌های ساختارمند مبتنی بر Git، ابزارهای توسعه را هم‌تراز نگه دارید.",
        takeaways: [
          "۶ فرمان یکپارچه CLI",
          "تشخیص انحراف و تعارض چند محیطی",
          "تحویل Git + هشدار STALE صادقانه"
        ],
        cards: [
          {
            tag: "خط فرمان یکپارچه",
            title: "فرمان megaman با ۶ زیرفرمان",
            body: "ایندکس‌گذاری یادداشت‌ها، اجرای رابط وب محلی، همگام‌سازی آداپترها، عیب‌یابی، لینت تعارض و ثبت handoff از یک `CLI`:",
            chips: [
              "megaman index",
              "megaman ui",
              "megaman sync",
              "megaman doctor",
              "megaman lint",
              "megaman handoff"
            ],
            footer: "۶ زیرفرمان CLI"
          },
          {
            tag: "بهداشت قوانین",
            title: "بررسی انحراف و تعارض چند محیطی",
            body: "اسکن مسیرهای `.cursor/rules/`، `.claude/`، `.cursorrules`، `CLAUDE.md` و `AGENTS.md` با پیشنهادهای عملی `Keep:` و `Fix:`.",
            footer: "sync + lint + doctor"
          },
          {
            tag: "تحویل جلسه",
            title: "گزارش تحویل ساختارمند Git",
            body: "ثبت `headSha`، فایل‌های تغییریافته، تست‌های ناموفق و کارهای باز با `create_handoff` و نمایش هشدار `STALE` در صورت تغییر وضعیت Git.",
            footer: "create_handoff + resume_latest_handoff"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp index",
          "npx @amirreza4710/megaman-mcp doctor",
          "npx @amirreza4710/megaman-mcp sync"
        ]
      },
      advanced: {
        headline: "۹ ابزار npm + پیش‌نمایش main (۱۱ ابزار stdio و ۶ HTTP احرازهویت‌شده، CodeGraph)",
        lead: "نسخه منتشرشده npm شامل ۹ ابزار MCP معتبر با اسکیما (`Node 22+`)، موتور RAG محلی در `.megaman/vectors/` و تأیید صریح روی `sync_megaman_branch` است. پیش‌نمایش شاخه `main` / سورس (هنوز در npm منتشر نشده) ۲ ابزار CodeGraph (جمعاً `11 stdio`، نیازمند `Node 22.13+`)، `6 auth HTTP` و `SOUL.md` بسته‌بندی‌شده را اضافه می‌کند.",
        takeaways: [
          "۹ ابزار منتشرشده در npm (Node 22+)",
          "پیش‌نمایش main: ۱۱ stdio + ۶ HTTP احرازهویت‌شده",
          "CodeGraph SQLite نیازمند Node 22.13+"
        ],
        cards: [
          {
            tag: "npm (۹) + پیش‌نمایش main (۱۱ stdio)",
            title: "تفاوت نسخه منتشرشده npm و پیش‌نمایش main",
            body: "۹ ابزار اول در نسخه منتشرشده npm قرار دارند (`sync_megaman_branch` نیازمند تأیید است). ابزارهای `codegraph_lookup` و `codegraph_blast_radius` (جمعاً `11 stdio`) و همچنین `6 auth HTTP` پیش‌نمایش شاخه `main` / سورس هستند (هنوز در npm منتشر نشده‌اند):",
            chips: [
              "read_megaman_doc",
              "sync_megaman_branch",
              "get_project_status",
              "search_knowledge",
              "get_related_notes",
              "create_handoff",
              "resume_latest_handoff",
              "check_rule_drift",
              "audit_rule_conflicts",
              "codegraph_lookup",
              "codegraph_blast_radius"
            ],
            footer: "۹ npm · ۱۱ stdio / ۶ HTTP (main)"
          },
          {
            tag: "RAG محلی و پیش‌نمایش CodeGraph",
            title: "RAG محلی (npm) و CodeGraph SQLite (main، Node 22.13+)",
            body: "ذخیره بردارها در `.megaman/vectors/` با بازایندکس افزایشی فایل‌های `.md` در npm (`Node 22+`) موجود است. موتور CodeGraph SQLite (`codegraph_lookup` و `codegraph_blast_radius`) پیش‌نمایش شاخه `main` / سورس است و به `Node 22.13+` نیاز دارد.",
            footer: "پایه Node 22+ · CodeGraph نیازمند Node 22.13+"
          },
          {
            tag: "کنترل‌های امنیتی",
            title: "رابط وب محلی سخت‌سازی‌شده و پیش‌نمایش HTTP احرازهویت‌شده",
            body: "رابط وب محلی مقید به `127.0.0.1` با محافظ `Host`/`Origin`، محدودیت مسیر `.md`، سیاست `CSP` و بدون CDN خارجی در npm عرضه می‌شود. ترنسپورت HTTP احرازهویت‌شده (`6 auth HTTP`) و `SOUL.md` بسته‌بندی‌شده پیش‌نمایش `main` / سورس هستند (هنوز در npm منتشر نشده‌اند).",
            footer: "STRIDE · تست‌های سوءاستفاده · OIDC"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp lint",
          "npx @amirreza4710/megaman-mcp handoff"
        ]
      }
    }
  },

  ar: {
    sectionTitle: "استكشف حسب العمق التقني",
    sectionSub: "دفتر قواعد مشترك ومركز MCP محلي — مشروح بالعمق الذي يناسبك.",
    tabs: {
      beginner: "مبتدئ (نظرة عامة)",
      intermediate: "متوسط (سير العمل اليومي)",
      advanced: "متقدم (MCP والأمن)"
    },
    levels: {
      beginner: {
        headline: "دفتر قواعد مشترك عبر أدوات الذكاء الاصطناعي — دون تكرار الإعداد",
        lead: "وفّر المستندات المسموح بها مثل `BOOT.md` عبر `read_megaman_doc` واحتفظ بقواعد المستودع في `AGENTS.md` لتبقى الأدوات المتصلة متوافقة.",
        takeaways: [
          "تشغيل محلي أولاً Stdio وWebUI",
          "خزنة مرئية بأسلوب Obsidian",
          "بوابة موافقة بشرية صريحة"
        ],
        cards: [
          {
            tag: "الفكرة الأساسية",
            title: "مصدر مرجعي واحد للقواعد",
            body: "اكتب سياق المشروع وقواعد البرمجة مرة واحدة. يمكن لأدوات `Cursor` و`Claude Code` و`VS Code` و`Antigravity` الاستعلام من نفس خادم MCP المحلي.",
            footer: "دفتر قواعد واحد → العملاء المتصلون"
          },
          {
            tag: "خزنة مرئية",
            title: "واجهة ويب محلية بأسلوب Obsidian",
            body: "تصفح ملاحظات الماركداون والخصائص والرسم المعرفي ثنائي الأبعاد في عارض محلي مقيد بـ `127.0.0.1` دون أي طلبات CDN خارجية.",
            footer: "megaman ui · عارض محلي"
          },
          {
            tag: "نظافة القواعد",
            title: "كشف التعليمات المتعارضة",
            body: "شغّل `megaman lint` لفحص ملفات القواعد عبر المجلدات وتحديد التعارضات أو النسخ القديمة قبل أن تربك المساعد.",
            footer: "megaman lint + megaman doctor"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp ui"
        ]
      },
      intermediate: {
        headline: "التحكم في سير العمل اليومي: ٦ أوامر CLI وفحص الانحراف وتسليم Git",
        lead: "حافظ على توافق القواعد عبر بيئات التطوير وسلّم العمل بين الجلسات باستخدام ٦ أوامر فرعية وتدقيق التعارضات ونقاط تفتيش Git المنظمة.",
        takeaways: [
          "٦ أوامر CLI موحدة",
          "فحص الانحراف والتعارض متعدد البيئات",
          "تسليم Git + تنبيه STALE صادق"
        ],
        cards: [
          {
            tag: "CLI موحد",
            title: "أمر megaman مع ٦ أوامر فرعية",
            body: "فهرسة الملاحظات، تشغيل واجهة الويب المحلية، مزامنة المحولات، تشخيص الإعداد، تدقيق التعارضات، وكتابة التسليمات من `CLI` واحد:",
            chips: [
              "megaman index",
              "megaman ui",
              "megaman sync",
              "megaman doctor",
              "megaman lint",
              "megaman handoff"
            ],
            footer: "٦ أوامر CLI فرعية"
          },
          {
            tag: "نظافة القواعد",
            title: "فحص الانحراف والتعارض متعدد البيئات",
            body: "فحص `.cursor/rules/` و`.claude/` و`.cursorrules` و`CLAUDE.md` و`AGENTS.md` مع إرشادات عملية `Keep:` و`Fix:`.",
            footer: "sync + lint + doctor"
          },
          {
            tag: "تسليم الجلسة",
            title: "ملخصات تسليم Git المنظمة",
            body: "تسجيل `headSha` والملفات المعدّلة والاختبارات الفاشلة والمهام المفتوحة عبر `create_handoff` مع تنبيه `STALE` عند تغير حالة Git.",
            footer: "create_handoff + resume_latest_handoff"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp index",
          "npx @amirreza4710/megaman-mcp doctor",
          "npx @amirreza4710/megaman-mcp sync"
        ]
      },
      advanced: {
        headline: "٩ أدوات npm + معاينة main (١١ stdio و٦ HTTP موثّقة، CodeGraph)",
        lead: "يضم إصدار npm المنشور ٩ أدوات MCP محققة بالمخطط (`Node 22+`) ومحرك RAG محلي في `.megaman/vectors/` وموافقة صريحة على `sync_megaman_branch`. أما معاينة فرع `main` / المصدر (غير منشورة على npm بعد) فتضيف أداتي CodeGraph (بإجمالي `11 stdio`، يتطلب `Node 22.13+`) و`6 auth HTTP` وملف `SOUL.md` المضمّن.",
        takeaways: [
          "٩ أدوات MCP منشورة على npm (Node 22+)",
          "معاينة main: ١١ stdio + ٦ HTTP موثّقة",
          "CodeGraph SQLite يتطلب Node 22.13+"
        ],
        cards: [
          {
            tag: "npm (٩) + معاينة main (١١ stdio)",
            title: "إصدار npm المنشور مقابل معاينة main",
            body: "الأدوات الـ ٩ الأولى متوفرة في إصدار npm المنشور (تتطلب `sync_megaman_branch` موافقة صريحة). أما `codegraph_lookup` و`codegraph_blast_radius` (بإجمالي `11 stdio`) و`6 auth HTTP` فهي معاينة لفرع `main` / المصدر (غير منشورة على npm بعد):",
            chips: [
              "read_megaman_doc",
              "sync_megaman_branch",
              "get_project_status",
              "search_knowledge",
              "get_related_notes",
              "create_handoff",
              "resume_latest_handoff",
              "check_rule_drift",
              "audit_rule_conflicts",
              "codegraph_lookup",
              "codegraph_blast_radius"
            ],
            footer: "٩ npm · ١١ stdio / ٦ HTTP (main)"
          },
          {
            tag: "RAG محلي ومعاينة CodeGraph",
            title: "RAG محلي (npm) وCodeGraph SQLite (main، Node 22.13+)",
            body: "فهرس المتجهات المحلي في `.megaman/vectors/` مع إعادة الفهرسة التدريجية لملفات `.md` متاح في npm (`Node 22+`). أما CodeGraph SQLite (`codegraph_lookup` و`codegraph_blast_radius`) فهو معاينة لفرع `main` / المصدر ويتطلب `Node 22.13+`.",
            footer: "الأساس Node 22+ · CodeGraph يتطلب Node 22.13+"
          },
          {
            tag: "الضوابط الأمنية",
            title: "واجهة ويب محلية محصّنة ومعاينة HTTP الموثّقة في main",
            body: "ترتبط الواجهة المحلية بـ `127.0.0.1` مع حماية `Host`/`Origin` ضد DNS Rebinding وفحص مسار `.md` وسياسة `CSP` صارمة وبدون CDN خارجي. أما نقل HTTP الموثّق (`6 auth HTTP`) و`SOUL.md` المضمّن فهما معاينة لفرع `main` / المصدر (غير منشورة على npm بعد).",
            footer: "STRIDE · حالات إساءة الاستخدام · OIDC"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp lint",
          "npx @amirreza4710/megaman-mcp handoff"
        ]
      }
    }
  }
};
