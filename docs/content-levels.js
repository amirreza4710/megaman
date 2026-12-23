/* Synced with v0.2.6 release-manifest.json — Unified 3-Level Explorer Hub */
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
        lead: "Keep project conventions in `BOOT.md` and `AGENTS.md` so connected AI tools can read the same canonical instructions on demand.",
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
        headline: "11 MCP Tools, Local RAG, Code Graph & Defense-in-Depth",
        lead: "Built with SSDLC discipline: 11 schema-validated MCP tools, local vector indexing in `.megaman/vectors/`, explicit approval on `sync_megaman_branch`, and OIDC npm provenance.",
        takeaways: [
          "11 Schema-Validated MCP Tools",
          "Local RAG + Code Graph Lookups",
          "STRIDE Threat Model · OIDC Provenance"
        ],
        cards: [
          {
            tag: "11-Tool MCP Suite",
            title: "Complete 11-Tool MCP Surface",
            body: "All capabilities from `release-manifest.json` are exposed as Zod-validated MCP tools (`sync_megaman_branch` requires explicit approval):",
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
            footer: "11 Tools · 1 Approval-Gated"
          },
          {
            tag: "Local RAG & Graph",
            title: "Incremental Local Indexing & Code Graph",
            body: "Local vector index in `.megaman/vectors/` with incremental re-indexing for modified `.md` files, deduplicated neighbors, and auxiliary `codegraph_lookup` / `codegraph_blast_radius`.",
            footer: ".megaman/vectors/ · Local-First"
          },
          {
            tag: "Security Controls",
            title: "Hardened Local WebUI & Approval Boundaries",
            body: "WebUI binds to `127.0.0.1` with dynamic `Host`/`Origin` DNS-rebinding guards, `.md` path-traversal checks, strict `CSP`, and zero external CDNs. Remote HTTP MCP deployments require network access and explicit auth controls.",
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
        lead: "قراردادهای پروژه را در `BOOT.md` و `AGENTS.md` نگه دارید تا ابزارهای متصل در صورت نیاز از یک منبع مرجع بخوانند.",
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
        headline: "۱۱ ابزار MCP، موتور RAG محلی، گراف کد و دفاع چندلایه",
        lead: "طراحی‌شده با استاندارد SSDLC: ۱۱ ابزار MCP اعتبارسنجی‌شده با اسکیما، ایندکس محلی در `.megaman/vectors/`، تأیید صریح روی `sync_megaman_branch` و امضای `OIDC`.",
        takeaways: [
          "۱۱ ابزار MCP معتبر با اسکیما",
          "RAG محلی + پرس‌وجوی گراف کد",
          "مدل تهدید STRIDE · اصالت OIDC"
        ],
        cards: [
          {
            tag: "مجموعه ۱۱ ابزار MCP",
            title: "سطح کامل ۱۱ ابزار MCP",
            body: "تمام ابزارهای ثبت‌شده در `release-manifest.json` با اعتبارسنجی Zod ارائه می‌شوند (`sync_megaman_branch` نیازمند تأیید صریح است):",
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
            footer: "۱۱ ابزار · ۱ ابزار نیازمند تأیید"
          },
          {
            tag: "RAG محلی و گراف کد",
            title: "ایندکس افزایشی محلی و گراف کد",
            body: "ذخیره بردارها در `.megaman/vectors/` با بازایندکس افزایشی فایل‌های `.md` تغییریافته، همسایه‌های بدون تکرار و ابزارهای کمکی `codegraph_lookup` و `codegraph_blast_radius`.",
            footer: ".megaman/vectors/ · محلی‌محور"
          },
          {
            tag: "کنترل‌های امنیتی",
            title: "رابط وب محلی سخت‌سازی‌شده و مرزهای تأیید",
            body: "رابط وب مقید به `127.0.0.1` با محافظ `Host`/`Origin` در برابر DNS Rebinding، محدودیت مسیر `.md`، سیاست سخت‌گیرانه `CSP` و بدون CDN خارجی. استقرار ریموت HTTP نیازمند شبکه و احراز هویت صریح است.",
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
        lead: "احتفظ بقواعد المشروع في `BOOT.md` و`AGENTS.md` حتى تقرأ الأدوات المتصلة نفس التعليمات المرجعية عند الطلب.",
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
        headline: "١١ أداة MCP ومحرك RAG محلي ورسم الشيفرة ودفاع متعدد الطبقات",
        lead: "مصمم بانضباط SSDLC: ١١ أداة MCP محققة بالمخطط، وفهرسة متجهات محلية في `.megaman/vectors/`، وموافقة صريحة على `sync_megaman_branch`، ومصدر موثوق `OIDC`.",
        takeaways: [
          "١١ أداة MCP محققة بالمخطط",
          "RAG محلي + استعلامات رسم الشيفرة",
          "نموذج تهديد STRIDE · موثوقية OIDC"
        ],
        cards: [
          {
            tag: "حزمة ١١ أداة MCP",
            title: "سطح ١١ أداة MCP الكامل",
            body: "جميع الأدوات المعرّفة في `release-manifest.json` متاحة مع تحقق Zod (تتطلب `sync_megaman_branch` موافقة صريحة):",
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
            footer: "١١ أداة · أداة واحدة تتطلب موافقة"
          },
          {
            tag: "RAG محلي ورسم الشيفرة",
            title: "فهرسة محلية تدريجية ورسم الشيفرة",
            body: "فهرس متجهات محلي في `.megaman/vectors/` مع إعادة فهرسة تدريجية لملفات `.md` المعدّلة، وجيران بدون تكرار، وأداتي `codegraph_lookup` و`codegraph_blast_radius`.",
            footer: ".megaman/vectors/ · محلي أولاً"
          },
          {
            tag: "الضوابط الأمنية",
            title: "واجهة ويب محلية محصّنة وحدود الموافقة",
            body: "ترتبط الواجهة بـ `127.0.0.1` مع حماية ديناميكية ضد DNS Rebinding على `Host`/`Origin`، وحماية اجتياز المسار لملفات `.md`، وسياسة `CSP` صارمة، وبدون CDN خارجي. تعتمد عمليات النشر البعيدة عبر HTTP على الشبكة وضوابط المصادقة.",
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
