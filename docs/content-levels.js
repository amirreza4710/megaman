/* Synced with v0.2.2 release-manifest.json — Unified 3-Level Explorer Hub */
window.MEGAMAN_LEVELS = {
  en: {
    sectionTitle: "Explore by Level",
    sectionSub: "One shared brain — explained at your exact technical depth.",
    tabs: {
      beginner: "🌱 Beginner (Zero-Code)",
      intermediate: "⚡ Intermediate (Daily AI Dev)",
      advanced: "🛡️ Advanced (Architect & Security)"
    },
    levels: {
      beginner: {
        headline: "One Memory Across Every AI Tool — Zero Coding Needed",
        lead: "Stop repeating your project rules in every chat. Megaman keeps one local brain that every AI assistant reads automatically.",
        takeaways: [
          "100% Local & Offline",
          "Obsidian-Style Visual Vault",
          "Zero External CDN"
        ],
        cards: [
          {
            tag: "Core Idea",
            title: "Shared Brain Across IDEs",
            body: "Write your project context and coding style once. Cursor, Claude, Codex, and Antigravity all read from the exact same source of truth.",
            footer: "1 Source → All AI Tools"
          },
          {
            tag: "Visual Vault",
            title: "Obsidian-Style Local WebUI",
            body: "Browse your project memory, 2D knowledge graph, and markdown notes in a fast local viewer—100% offline with zero cloud lock-in.",
            footer: "megaman ui · 100% Offline"
          },
          {
            tag: "Safety Net",
            title: "Automatic Rule Harmony",
            body: "Never worry about contradictory instructions. Megaman checks your rule files and flags conflicts before they confuse your AI.",
            footer: "Zero Conflicting Rules"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp ui"
        ]
      },
      intermediate: {
        headline: "Daily AI Workflow Control: CLI, Sync & Knowledge Graph",
        lead: "Eliminate prompt drift between tools with a unified 6-command CLI, live rule linting, and instant Git handoff.",
        takeaways: [
          "6 Unified CLI Commands",
          "Multi-IDE Drift & Conflict Control",
          "2D Knowledge Graph + Git Handoff"
        ],
        cards: [
          {
            tag: "Unified CLI",
            title: "megaman + 6 Subcommands",
            body: "Run indexing, launch the local WebUI, sync rules, diagnose setup, lint conflicts, and generate handoffs from one CLI:",
            chips: ["index", "ui", "sync", "doctor", "lint", "handoff"],
            footer: "6 CLI Subcommands"
          },
          {
            tag: "Rule Hygiene",
            title: "Multi-IDE Drift & Conflict Control",
            body: "Detect stale copies and conflicting directives across .cursorrules, CLAUDE.md, and AGENTS.md before they degrade model output.",
            footer: "sync + lint + doctor"
          },
          {
            tag: "Context & Handoff",
            title: "2D Knowledge Graph & Git Handoff",
            body: "Explore linked project decisions visually in the 2D graph and generate clean session handoff summaries directly from Git state.",
            footer: "2D Graph + Git Handoff"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp index",
          "npx @amirreza4710/megaman-mcp doctor",
          "npx @amirreza4710/megaman-mcp sync"
        ]
      },
      advanced: {
        headline: "Local RAG Vector Engine, 9 MCP Tools & Defense-in-Depth",
        lead: "Built for production rigor: local embeddings, deduplicated neighbor retrieval, strict localhost hardening, 68+ tests, and OIDC provenance.",
        takeaways: [
          "9 MCP Tools (Stdio / Local)",
          "Local RAG + Deduplicated Neighbors",
          "68+ Tests · STRIDE + OIDC"
        ],
        cards: [
          {
            tag: "9-Tool MCP Suite",
            title: "Complete 9-Tool MCP Surface",
            body: "Every capability is exposed as a typed, schema-validated MCP tool:",
            chips: [
              "get_central_context",
              "update_central_context",
              "append_session_handoff",
              "sync_project_rules",
              "lint_project_rules",
              "audit_rule_conflicts",
              "index_project_memory",
              "search_project_memory",
              "open_memory_ui"
            ],
            footer: "9 Schema-Validated Tools"
          },
          {
            tag: "Local RAG",
            title: "Local Vector Engine & Deduplicated Neighbors",
            body: "Embeddings stored locally in .megaman/vectors/ with cosine similarity search and deduplicated neighbor expansion—zero external API calls.",
            footer: ".megaman/vectors/ · Offline"
          },
          {
            tag: "Security",
            title: "Defense-in-Depth Local WebUI",
            body: "Bound strictly to 127.0.0.1 with Windows EACCES/EADDRINUSE fallback, dynamic Host/Origin DNS Rebinding guard, .md-only Path Traversal guard, strict CSP, zero-CDN badge renderer, STRIDE + OIDC.",
            footer: "STRIDE · OIDC · 68+ Tests"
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
    sectionTitle: "کاوش بر اساس سطح",
    sectionSub: "یک مغز مشترک — متناسب با سطح دانش فنی شما.",
    tabs: {
      beginner: "🌱 مبتدی (بدون نیاز به کدنویسی)",
      intermediate: "⚡ متوسط (کاربر روزمره AI)",
      advanced: "🛡️ پیشرفته (معمار و امنیت)"
    },
    levels: {
      beginner: {
        headline: "یک حافظه واحد برای همه ابزارهای هوش مصنوعی — بدون کدنویسی",
        lead: "دیگر قوانین پروژه را در هر چت تکرار نکنید. مگامن یک مغز محلی می‌سازد که تمام دستیارهای AI به‌صورت خودکار از آن می‌خوانند.",
        takeaways: [
          "۱۰۰٪ محلی و آفلاین",
          "خزانه بصری شبیه Obsidian",
          "بدون وابستگی به CDN خارجی"
        ],
        cards: [
          {
            tag: "ایده اصلی",
            title: "مغز مشترک بین تمام محیط‌ها",
            body: "زمینه پروژه و سبک کدنویسی را یک‌بار بنویسید. ابزارهای <code dir=\"ltr\" class=\"ltr-inline\">Cursor</code>، <code dir=\"ltr\" class=\"ltr-inline\">Claude</code>، <code dir=\"ltr\" class=\"ltr-inline\">Codex</code> و <code dir=\"ltr\" class=\"ltr-inline\">Antigravity</code> همگی از یک منبع حقیقت می‌خوانند.",
            footer: "۱ منبع حقیقت → همه ابزارهای AI"
          },
          {
            tag: "خزانه بصری",
            title: "رابط وب محلی شبیه Obsidian",
            body: "حافظه پروژه، گراف دانش دوبعدی و یادداشت‌های مارک‌داون را در یک نمایشگر سریع و ۱۰۰٪ آفلاین مرور کنید—بدون قفل ابری.",
            footer: "megaman ui · ۱۰۰٪ آفلاین"
          },
          {
            tag: "تور ایمنی",
            title: "هماهنگی خودکار قوانین",
            body: "نگران دستورالعمل‌های متناقض نباشید. مگامن فایل‌های قوانین را بررسی می‌کند و تعارض‌ها را پیش از گمراه کردن هوش مصنوعی علامت می‌زند.",
            footer: "صفر تعارض در قوانین"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp ui"
        ]
      },
      intermediate: {
        headline: "کنترل جریان کار روزانه AI: خط فرمان، همگام‌سازی و گراف دانش",
        lead: "با یک <code dir=\"ltr\" class=\"ltr-inline\">CLI</code> یکپارچه ۶ فرمانی، بررسی تعارض قوانین و تحویل فوری از طریق <code dir=\"ltr\" class=\"ltr-inline\">Git</code>، انحراف بین ابزارها را حذف کنید.",
        takeaways: [
          "۶ فرمان یکپارچه CLI",
          "کنترل انحراف و تعارض چند محیطی",
          "گراف دانش دوبعدی + تحویل Git"
        ],
        cards: [
          {
            tag: "خط فرمان یکپارچه",
            title: "فرمان megaman با ۶ زیرفرمان",
            body: "ایندکس‌گذاری، اجرای رابط وب محلی، همگام‌سازی قوانین، عیب‌یابی، لینت تعارض و تولید گزارش تحویل از یک <code dir=\"ltr\" class=\"ltr-inline\">CLI</code>:",
            chips: ["index", "ui", "sync", "doctor", "lint", "handoff"],
            footer: "۶ زیرفرمان CLI"
          },
          {
            tag: "بهداشت قوانین",
            title: "کنترل انحراف و تعارض چند محیطی",
            body: "کپی‌های قدیمی و دستورات متناقض را بین <code dir=\"ltr\" class=\"ltr-inline\">.cursorrules</code>، <code dir=\"ltr\" class=\"ltr-inline\">CLAUDE.md</code> و <code dir=\"ltr\" class=\"ltr-inline\">AGENTS.md</code> پیش از افت کیفیت خروجی مدل شناسایی کنید.",
            footer: "sync + lint + doctor"
          },
          {
            tag: "زمینه و تحویل",
            title: "گراف دانش دوبعدی و تحویل Git",
            body: "تصمیمات مرتبط پروژه را در گراف دوبعدی ببینید و خلاصه تمیز تحویل جلسه را مستقیماً از وضعیت <code dir=\"ltr\" class=\"ltr-inline\">Git</code> تولید کنید.",
            footer: "گراف دوبعدی + Git Handoff"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp index",
          "npx @amirreza4710/megaman-mcp doctor",
          "npx @amirreza4710/megaman-mcp sync"
        ]
      },
      advanced: {
        headline: "موتور برداری RAG محلی، ۹ ابزار MCP و دفاع چندلایه",
        lead: "ساخته‌شده برای سخت‌گیری مهندسی: بردارهای محلی، بازیابی همسایه‌های بدون تکرار، امنیت لوکال‌هاست، بیش از ۶۸ تست و اصالت <code dir=\"ltr\" class=\"ltr-inline\">OIDC</code>.",
        takeaways: [
          "۹ ابزار MCP استاندارد",
          "RAG محلی + همسایه‌های بدون تکرار",
          "۶۸+ تست · STRIDE + OIDC"
        ],
        cards: [
          {
            tag: "مجموعه ۹ ابزار MCP",
            title: "پوشش کامل ۹ ابزار MCP",
            body: "تمام قابلیت‌ها به‌صورت ابزارهای تایپ‌شده و اعتبارسنجی‌شده با اسکیما در دسترس هستند:",
            chips: [
              "get_central_context",
              "update_central_context",
              "append_session_handoff",
              "sync_project_rules",
              "lint_project_rules",
              "audit_rule_conflicts",
              "index_project_memory",
              "search_project_memory",
              "open_memory_ui"
            ],
            footer: "۹ ابزار اعتبارسنجی‌شده"
          },
          {
            tag: "RAG محلی",
            title: "موتور برداری محلی و همسایه‌های بدون تکرار",
            body: "ذخیره محلی امبدینگ‌ها در <code dir=\"ltr\" class=\"ltr-inline\">.megaman/vectors/</code> با جستجوی شباهت کسینوسی و گسترش همسایه‌های بدون تکرار—بدون هیچ فراخوانی API خارجی.",
            footer: ".megaman/vectors/ · آفلاین"
          },
          {
            tag: "امنیت",
            title: "رابط وب محلی با دفاع چندلایه",
            body: "محدود به <code dir=\"ltr\" class=\"ltr-inline\">127.0.0.1</code> با جایگزینی خودکار پورت ویندوز (<code dir=\"ltr\" class=\"ltr-inline\">EACCES/EADDRINUSE</code>)، محافظ پویا در برابر <code dir=\"ltr\" class=\"ltr-inline\">DNS Rebinding</code> روی <code dir=\"ltr\" class=\"ltr-inline\">Host/Origin</code>، محدودیت <code dir=\"ltr\" class=\"ltr-inline\">Path Traversal</code> فقط برای <code dir=\"ltr\" class=\"ltr-inline\">.md</code>، سیاست سخت‌گیرانه <code dir=\"ltr\" class=\"ltr-inline\">CSP</code>، رندر نشان بدون <code dir=\"ltr\" class=\"ltr-inline\">CDN</code>، مدل تهدید <code dir=\"ltr\" class=\"ltr-inline\">STRIDE</code> و <code dir=\"ltr\" class=\"ltr-inline\">OIDC</code>.",
            footer: "STRIDE · OIDC · ۶۸+ تست"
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
    sectionTitle: "استكشف حسب المستوى",
    sectionSub: "عقل مشترك واحد — مشروح بالعمق التقني الذي يناسبك.",
    tabs: {
      beginner: "🌱 مبتدئ (بدون برمجة)",
      intermediate: "⚡ متوسط (مطور AI يومي)",
      advanced: "🛡️ متقدم (معماري وأمن)"
    },
    levels: {
      beginner: {
        headline: "ذاكرة واحدة عبر كل أدوات الذكاء الاصطناعي — بدون برمجة",
        lead: "توقف عن تكرار قواعد مشروعك في كل محادثة. يحتفظ ميجامان بعقل محلي واحد تقرأه كل أدوات الذكاء الاصطناعي تلقائياً.",
        takeaways: [
          "محلي ١٠٠٪ بدون إنترنت",
          "خزنة مرئية بأسلوب Obsidian",
          "بدون أي CDN خارجي"
        ],
        cards: [
          {
            tag: "الفكرة الأساسية",
            title: "عقل مشترك عبر بيئات التطوير",
            body: "اكتب سياق مشروعك وأسلوب البرمجة مرة واحدة. تقرأ أدوات <code dir=\"ltr\" class=\"ltr-inline\">Cursor</code> و<code dir=\"ltr\" class=\"ltr-inline\">Claude</code> و<code dir=\"ltr\" class=\"ltr-inline\">Codex</code> و<code dir=\"ltr\" class=\"ltr-inline\">Antigravity</code> من نفس مصدر الحقيقة.",
            footer: "مصدر واحد → كل أدوات AI"
          },
          {
            tag: "خزنة مرئية",
            title: "واجهة ويب محلية بأسلوب Obsidian",
            body: "تصفح ذاكرة المشروع، والرسم البياني المعرفي ثنائي الأبعاد، وملاحظات ماركداون في عارض محلي سريع—يعمل ١٠٠٪ بدون إنترنت.",
            footer: "megaman ui · ١٠٠٪ محلي"
          },
          {
            tag: "شبكة أمان",
            title: "تناغم القواعد تلقائياً",
            body: "لا تقلق بشأن التعليمات المتعارضة. يفحص ميجامان ملفات القواعد وينبهك للتعارضات قبل أن تربك الذكاء الاصطناعي.",
            footer: "صفر تعارض في القواعد"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp ui"
        ]
      },
      intermediate: {
        headline: "التحكم في سير عمل AI اليومي: CLI والمزامنة والرسم المعرفي",
        lead: "اقضِ على انحراف الأوامر بين الأدوات عبر واجهة <code dir=\"ltr\" class=\"ltr-inline\">CLI</code> موحدة بـ ٦ أوامر وفحص مباشر للتعارضات وتسليم <code dir=\"ltr\" class=\"ltr-inline\">Git</code> فوري.",
        takeaways: [
          "٦ أوامر CLI موحدة",
          "التحكم في الانحراف والتعارض",
          "رسم معرفي 2D + تسليم Git"
        ],
        cards: [
          {
            tag: "CLI موحد",
            title: "أمر megaman مع ٦ أوامر فرعية",
            body: "نفّذ الفهرسة، شغّل واجهة الويب المحلية، زامن القواعد، افحص الإعداد، دقّق التعارضات وأنشئ ملخصات التسليم من <code dir=\"ltr\" class=\"ltr-inline\">CLI</code> واحد:",
            chips: ["index", "ui", "sync", "doctor", "lint", "handoff"],
            footer: "٦ أوامر CLI فرعية"
          },
          {
            tag: "نظافة القواعد",
            title: "التحكم في الانحراف والتعارض متعدد البيئات",
            body: "اكتشف النسخ القديمة والتوجيهات المتعارضة بين <code dir=\"ltr\" class=\"ltr-inline\">.cursorrules</code> و<code dir=\"ltr\" class=\"ltr-inline\">CLAUDE.md</code> و<code dir=\"ltr\" class=\"ltr-inline\">AGENTS.md</code> قبل أن تضعف جودة المخرجات.",
            footer: "sync + lint + doctor"
          },
          {
            tag: "السياق والتسليم",
            title: "رسم معرفي ثنائي الأبعاد وتسليم Git",
            body: "استكشف قرارات المشروع المترابطة بصرياً في الرسم ثنائي الأبعاد وأنشئ ملخصات تسليم نظيفة مباشرة من حالة <code dir=\"ltr\" class=\"ltr-inline\">Git</code>.",
            footer: "رسم 2D + Git Handoff"
          }
        ],
        commands: [
          "npx @amirreza4710/megaman-mcp index",
          "npx @amirreza4710/megaman-mcp doctor",
          "npx @amirreza4710/megaman-mcp sync"
        ]
      },
      advanced: {
        headline: "محرك RAG محلي، ٩ أدوات MCP وأمان متعدد الطبقات",
        lead: "مصمم لصرامة الإنتاج: متجهات محلية، استرجاع جيران بدون تكرار، تحصين لوکال هوست، أكثر من ٦٨ اختباراً ومصدر موثوق <code dir=\"ltr\" class=\"ltr-inline\">OIDC</code>.",
        takeaways: [
          "٩ أدوات MCP قياسية",
          "RAG محلي + جيران بدون تكرار",
          "٦٨+ اختبار · STRIDE + OIDC"
        ],
        cards: [
          {
            tag: "حزمة ٩ أدوات MCP",
            title: "مجموعة ٩ أدوات MCP الكاملة",
            body: "كل قدرات النظام متاحة كأدوات <code dir=\"ltr\" class=\"ltr-inline\">MCP</code> موثقة ومحققة بالمخططات:",
            chips: [
              "get_central_context",
              "update_central_context",
              "append_session_handoff",
              "sync_project_rules",
              "lint_project_rules",
              "audit_rule_conflicts",
              "index_project_memory",
              "search_project_memory",
              "open_memory_ui"
            ],
            footer: "٩ أدوات محققة بالمخطط"
          },
          {
            tag: "RAG محلي",
            title: "محرك متجهات محلي وجيران بدون تكرار",
            body: "تخزين المتجهات محلياً في <code dir=\"ltr\" class=\"ltr-inline\">.megaman/vectors/</code> مع بحث تشابه جيب التمام وتوسيع الجيران بدون تكرار—بدون أي استدعاءات خارجية.",
            footer: ".megaman/vectors/ · محلي"
          },
          {
            tag: "الأمان",
            title: "واجهة ويب محلية بدفاع متعدد الطبقات",
            body: "مقيد بـ <code dir=\"ltr\" class=\"ltr-inline\">127.0.0.1</code> مع بديل منافذ ويندوز (<code dir=\"ltr\" class=\"ltr-inline\">EACCES/EADDRINUSE</code>)، وحماية ديناميكية ضد <code dir=\"ltr\" class=\"ltr-inline\">DNS Rebinding</code> على <code dir=\"ltr\" class=\"ltr-inline\">Host/Origin</code>، وحماية <code dir=\"ltr\" class=\"ltr-inline\">Path Traversal</code> لملفات <code dir=\"ltr\" class=\"ltr-inline\">.md</code> فقط، وسياسة <code dir=\"ltr\" class=\"ltr-inline\">CSP</code> صارمة، وعارض شارات بدون <code dir=\"ltr\" class=\"ltr-inline\">CDN</code>، ونموذج <code dir=\"ltr\" class=\"ltr-inline\">STRIDE</code> و<code dir=\"ltr\" class=\"ltr-inline\">OIDC</code>.",
            footer: "STRIDE · OIDC · ٦٨+ اختبار"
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
