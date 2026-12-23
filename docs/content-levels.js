/* Source capabilities from release-manifest.json */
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
        headline: "11 stdio · 6 HTTP",
        lead: "11 tools over stdio by default. Enable authenticated HTTP explicitly for 6 read-only tools. The package includes SOUL.md.",
        takeaways: [
          "11 stdio · Node 22+",
          "6 HTTP · Authenticated, read-only",
          "CodeGraph SQLite Requires Node 22.13+"
        ],
        cards: [
          {
            tag: "MCP",
            title: "Default stdio tools",
            body: "The host must approve sync_megaman_branch before each call.",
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
            footer: "11 stdio · 6 HTTP"
          },
          {
            tag: "RAG · CodeGraph",
            title: "CodeGraph SQLite · Node 22.13+",
            body: "Search Markdown locally in .megaman/vectors/. codegraph_lookup · codegraph_blast_radius",
            footer: "Node 22+ Baseline · Node 22.13+ CodeGraph"
          },
          {
            tag: "Security Controls",
            title: "WebUI · HTTP",
            body: "WebUI · 127.0.0.1 · CSP. 11 tools over stdio by default. Enable authenticated HTTP explicitly for 6 read-only tools.",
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
    sectionTitle: "امکانات مگامن را بشناسید",
    sectionSub: "سطح دلخواهتان را انتخاب کنید تا با قواعد مشترک پروژه و سرور محلی MCP آشنا شوید.",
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
          "اجرای محلی stdio و رابط وب",
          "نمایش تصویری یادداشت‌ها مانند Obsidian",
          "تأیید صریح کاربر"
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
        headline: "11 stdio · 6 HTTP",
        lead: "حالت پیش‌فرض stdio دارای 11 ابزار است. با فعال‌سازی اختیاری HTTP و احراز هویت، 6 ابزار فقط‌خواندنی در دسترس‌اند. فایل SOUL.md در بسته قرار دارد.",
        takeaways: [
          "11 stdio · Node 22+",
          "6 HTTP · احراز هویت، فقط‌خواندنی",
          "CodeGraph SQLite نیازمند Node 22.13+"
        ],
        cards: [
          {
            tag: "MCP",
            title: "ابزارهای پیش‌فرض stdio",
            body: "میزبان باید هر فراخوانی sync_megaman_branch را از قبل تأیید کند.",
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
            footer: "11 stdio · 6 HTTP"
          },
          {
            tag: "RAG · CodeGraph",
            title: "CodeGraph SQLite · Node 22.13+",
            body: "جست‌وجوی محلی Markdown در .megaman/vectors/. codegraph_lookup · codegraph_blast_radius",
            footer: "پایه Node 22+ · CodeGraph نیازمند Node 22.13+"
          },
          {
            tag: "کنترل‌های امنیتی",
            title: "WebUI · HTTP",
            body: "WebUI · 127.0.0.1 · CSP. حالت پیش‌فرض stdio دارای 11 ابزار است. با فعال‌سازی اختیاری HTTP و احراز هویت، 6 ابزار فقط‌خواندنی در دسترس‌اند.",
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
        headline: "11 stdio · 6 HTTP",
        lead: "يوفّر stdio افتراضيًا 11 أداة. عند تفعيل HTTP اختياريًا مع المصادقة تتاح 6 أدوات للقراءة فقط. تتضمن الحزمة ملف SOUL.md.",
        takeaways: [
          "11 stdio · Node 22+",
          "6 HTTP · مصادقة، قراءة فقط",
          "CodeGraph SQLite يتطلب Node 22.13+"
        ],
        cards: [
          {
            tag: "MCP",
            title: "أدوات stdio الافتراضية",
            body: "يجب أن يوافق المضيف مسبقًا على كل استدعاء لأداة sync_megaman_branch.",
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
            footer: "11 stdio · 6 HTTP"
          },
          {
            tag: "RAG · CodeGraph",
            title: "CodeGraph SQLite · Node 22.13+",
            body: "ابحث محليًا في Markdown ضمن .megaman/vectors/. codegraph_lookup · codegraph_blast_radius",
            footer: "الأساس Node 22+ · CodeGraph يتطلب Node 22.13+"
          },
          {
            tag: "الضوابط الأمنية",
            title: "WebUI · HTTP",
            body: "WebUI · 127.0.0.1 · CSP. يوفّر stdio افتراضيًا 11 أداة. عند تفعيل HTTP اختياريًا مع المصادقة تتاح 6 أدوات للقراءة فقط.",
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
