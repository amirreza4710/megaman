/* MegaMan Central Core — Landing Page Controller (Zero CDN, Zero innerHTML) */
(function () {
  const I18N = {
    en: {
      dir: "ltr",
      title: "Megaman — Shared Local MCP Hub & Rulebook for AI Dev Tools",
      skipLink: "Skip to main content",
      navAria: "Primary navigation",
      langAria: "Language switcher",
      brandName: "Megaman Central Core",
      navWorkflow: "Workflow",
      navExplorer: "Explorer",
      navPreview: "Preview",
      navQuickstart: "Quickstart",
      navReleases: "Releases",
      heroBadge: "Local-First MCP Server + Markdown Rulebook · Published v0.2.6",
      heroTitle: "One Shared Rulebook & Handoff Hub for Your AI Dev Tools",
      heroSubtitle:
        "Connect Cursor, Claude Code, VS Code, or Antigravity to one local MCP server and markdown rulebook. Load rules on demand, hand off Git-backed session state cleanly, and keep mutating sync behind explicit human approval.",
      ctaPrimary: "Get started",
      ctaSecondary: "GitHub & Docs",
      copyBtn: "Copy",
      copiedBtn: "Copied",
      wf1Title: "Read Canonical Rules",
      wf1Desc: "Clients fetch BOOT.md or AGENTS.md on demand via read_megaman_doc.",
      wf2Title: "Create & Resume Handoff",
      wf2Desc: "Capture Git-backed checkpoints with create_handoff and resume_latest_handoff.",
      wf3Title: "Approve Before Sync",
      wf3Desc: "sync_megaman_branch requires explicit human approval before changing state.",
      trust1: "Approval gate on sync_megaman_branch",
      trust2: "Local WebUI bound to 127.0.0.1",
      trust3: "11 MCP tools · Zero external CDN",
      archTitle: "megaman-mcp · Hub & Satellites",
      archBadge: "11 MCP Tools",
      archCaption:
        "Local stdio MCP hub serves markdown rules, local RAG search, code-graph lookups, and Git handoffs to connected IDE clients. Remote HTTP mode is optional and network-dependent.",
      problemsKicker: "Why It Exists",
      problemsHeading: "Three Daily Multi-Agent Frustrations, Addressed",
      prob1Title: "Stop Re-Explaining Rules",
      prob1Desc:
        "Keep project conventions in BOOT.md and AGENTS.md so Cursor, Claude Code, or VS Code can read the same canonical source on demand.",
      prob2Title: "Structured Session Handoffs",
      prob2Desc:
        "Record branch, changed files, failing tests, and open TODOs into a Git-backed handoff brief instead of relying on chat history.",
      prob3Title: "Catch Rule Drift & Conflicts",
      prob3Desc:
        "Run megaman lint and megaman doctor to detect stale adapter copies and contradictory directives before they degrade output.",
      demoKicker: "Simulated Preview",
      demoHeading: "Walk Through a Context Handoff Scenario",
      demoSubtitle:
        "Select a scenario and an AI client below to compare manual repetition against a shared MCP rulebook and handoff workflow.",
      simTag: "Simulated Preview",
      simNotice:
        "Client-side walkthrough illustrating expected workflow behavior — not connected to a live MCP server or repository.",
      syncBadge: "Simulated State",
      coreHint: "Shared rulebook & handoff payload read on demand by connected clients:",
      pickToolHint: "Inspect an example client:",
      toolSynced: "Reads Hub",
      withoutLabel: "Without Megaman (manual copy-paste & drift)",
      withLabel: "With Megaman (on-demand MCP & explicit handoff)",
      soulKicker: "Behavioral Constitution",
      soulHeading: "A Stable Core with Safe Local Customization",
      soulSubtitle:
        "Packaged SOUL.md separates immutable safety boundaries from optional local preferences without replacing repository contracts or handoffs.",
      soulLayer1Title: "Layer 1 — Immutable Moral DNA",
      soulProtected: "Protected",
      soulLayer1Text:
        "Human agency, honesty, privacy, explicit approval, and prompt-injection resistance stay immutable in the packaged SOUL.md.",
      soulLayer2Title: "Layer 2 — Optional Local Profile",
      soulOptional: "Optional",
      soulLayer2Text:
        "Schema-validated workflow preferences live in Git-ignored SOUL.local.json and fall back safely to generic defaults if invalid.",
      mythologyKicker: "Identity Map",
      mythologyHeading: "The Core Behind the Tools",
      mythologySubtitle:
        "A spoiler-free map of Megaman’s culture, naming scale, and two-layer behavioral constitution.",
      mythCoreTitle: "Megaman Core",
      mythCoreText:
        "Variable Weapon System inspiration: pick the right AI tool for each task while keeping one ethical core and human authority.",
      mythScaleTitle: "Megabit → Megabyte → Megarecords",
      mythScaleText:
        "Strategy and critique become executable delivery, then durable shared documentation aligned across your tools.",
      mythTrinityTitle: "The Cultural Trinity",
      mythTrinityText:
        "Arcane bridges craft and technology; One Piece models crews and isolated islands; Naruto points to practice and responsible growth.",
      mythSoulTitle: "Two-Layer SOUL.md",
      mythSoulText:
        "Packaged Layer 1 stays immutable; local Layer 2 uses SOUL.local.json and evolves through Observe → Propose → Confirm.",
      storyHeading: "Why \"Megaman\"?",
      storyText:
        "Like Mega Man swapping weapons for each stage while keeping one core, you can switch between Cursor, Claude Code, and VS Code while referencing one shared local rulebook and handoff hub—keeping human approval in charge.",
      quickKicker: "Quickstart",
      quickHeading: "Choose Your Setup Method",
      quickSubtitle:
        "Requires Node.js 22+. Pick an AI-assisted prompt, a 1-line CLI command, or manual MCP JSON config:",
      setupTabPrompt: "AI-Assisted Prompt",
      setupTabCli: "1-Line Terminal",
      setupTabJson: "Manual JSON Config",
      promptHeader: "Paste into Cursor, Claude Code, Antigravity, or VS Code",
      agentPromptText:
        "Install and configure the @amirreza4710/megaman-mcp MCP server (command: npx -y @amirreza4710/megaman-mcp) for this project, verify Node.js 22+ is available, and read BOOT.md via read_megaman_doc to confirm it works.",
      footerLicense: "MIT Licensed · @amirreza4710/megaman-mcp v0.2.6",
      scenarios: [
        {
          id: "rule",
          label: "Rule Update: TypeScript strict",
          core:
            "AGENTS.md -> rule: \"Always use TypeScript strict mode; reject implicit any.\"\nCLI check: megaman lint && megaman sync (approval-gated for branch sync)",
          tools: {
            Cursor: {
              without:
                "You edit .cursorrules manually and forget CLAUDE.md. Later sessions in another tool generate loose untyped helpers.",
              with:
                "Cursor queries AGENTS.md via read_megaman_doc and megaman sync keeps generated adapter files aligned without silent drift."
            },
            "Claude Code": {
              without:
                "Claude Code misses your .cursorrules update until you remember to paste the rule into chat again.",
              with:
                "Claude Code reads the same canonical rulebook on demand and checks drift with check_rule_drift before editing."
            },
            Antigravity: {
              without:
                "You re-type coding standards at the start of every new session, spending tokens before writing code.",
              with:
                "Antigravity loads the shared rulebook once per session and applies the strict TypeScript rule consistently."
            },
            "VS Code": {
              without:
                "Editor suggestions follow stale local instructions from two weeks ago.",
              with:
                "VS Code connects to the same local MCP server and references the updated canonical rulebook."
            }
          }
        },
        {
          id: "bugfix",
          label: "Handoff: Auth token refresh fix",
          core:
            "create_handoff -> [2026-12-19] Fixed auth refresh race in src/auth/refresh.ts; 14 tests passing; branch: fix/auth-refresh.",
          tools: {
            Cursor: {
              without:
                "A fresh Cursor tab has no record of the fix and proposes reverting or rewriting the refresh handler.",
              with:
                "Cursor calls resume_latest_handoff to inspect the recorded root cause, changed files, and passing tests before editing."
            },
            "Claude Code": {
              without:
                "You spend five minutes summarizing yesterday’s debugging steps so Claude does not undo the fix.",
              with:
                "Claude Code reads the structured handoff brief and flags stale state if HEAD has moved since the checkpoint."
            },
            Antigravity: {
              without:
                "A new agent session re-runs old diagnostics because session context stayed trapped in another tool.",
              with:
                "Antigravity resumes from the documented checkpoint and moves directly to the remaining TODOs."
            },
            "VS Code": {
              without:
                "Chat asks which auth helper you use and suggests incompatible rewrites.",
              with:
                "VS Code reads the same handoff brief and keeps edits aligned with the verified fix."
            }
          }
        },
        {
          id: "switch",
          label: "Tool Switch: Cursor → Claude Code",
          core:
            "BOOT.md + create_handoff -> Stack: Node 22 + MCP SDK; Pending: review docs/index.html; Approval required for sync_megaman_branch.",
          tools: {
            Cursor: {
              without:
                "Your progress stays locked inside Cursor’s local chat history when you hit a limit or switch editors.",
              with:
                "Before switching, you run megaman handoff (or create_handoff) to save a clean Git-backed checkpoint."
            },
            "Claude Code": {
              without:
                "Opening Claude Code feels like onboarding a stranger—you re-explain repo layout and current goals.",
              with:
                "Claude Code calls resume_latest_handoff and read_megaman_doc to pick up the exact pending task."
            },
            Antigravity: {
              without:
                "Returning to Antigravity means reconciling two separate chat histories by hand.",
              with:
                "Antigravity reads the same repository handoff and rulebook without duplicating instructions."
            },
            "VS Code": {
              without:
                "Quick edits in VS Code drift away from architectural decisions made earlier in Claude Code.",
              with:
                "VS Code checks the same local hub, while any branch sync waits for explicit human approval."
            }
          }
        }
      ]
    },

    fa: {
      dir: "rtl",
      title: "مگامن — هاب محلی MCP و دفترچه قوانین مشترک برای ابزارهای AI",
      skipLink: "پرش به محتوای اصلی",
      navAria: "ناوبری اصلی",
      langAria: "انتخاب زبان",
      brandName: "هسته مرکزی مگامن",
      navWorkflow: "جریان کار",
      navExplorer: "کاوشگر",
      navPreview: "پیش‌نمایش",
      navQuickstart: "شروع سریع",
      navReleases: "نسخه‌ها",
      heroBadge: "سرور MCP محلی‌محور + دفترچه قوانین مارک‌داون · نسخه منتشرشده v0.2.6",
      heroTitle: "یک دفترچه قوانین و هاب تحویل کار مشترک برای ابزارهای کدنویسی AI",
      heroSubtitle:
        "ابزارهای Cursor، Claude Code، VS Code و Antigravity را به یک سرور MCP محلی و دفترچه قوانین واحد وصل کنید. قوانین را در صورت نیاز بخوانید، وضعیت جلسه مبتنی بر Git را تمیز تحویل دهید و همگام‌سازی تغییردهنده را پشت تأیید صریح انسان نگه دارید.",
      ctaPrimary: "شروع سریع",
      ctaSecondary: "گیت‌هاب و مستندات",
      copyBtn: "کپی",
      copiedBtn: "کپی شد",
      wf1Title: "خواندن قوانین مرجع",
      wf1Desc: "کلاینت‌ها فایل BOOT.md یا AGENTS.md را با read_megaman_doc در صورت نیاز می‌خوانند.",
      wf2Title: "ثبت و ادامه Handoff",
      wf2Desc: "چک‌پوینت مبتنی بر Git با create_handoff ثبت و با resume_latest_handoff ادامه می‌یابد.",
      wf3Title: "تأیید پیش از همگام‌سازی",
      wf3Desc: "ابزار sync_megaman_branch پیش از اعمال تغییر نیازمند تأیید صریح انسان است.",
      trust1: "دروازه تأیید روی sync_megaman_branch",
      trust2: "رابط وب محلی مقید به 127.0.0.1",
      trust3: "۱۱ ابزار MCP · بدون CDN خارجی",
      archTitle: "megaman-mcp · هسته و ماهواره‌ها",
      archBadge: "۱۱ ابزار MCP",
      archCaption:
        "هاب محلی MCP قوانین مارک‌داون، جستجوی RAG محلی، گراف کد و تحویل Git را به کلاینت‌های IDE ارائه می‌دهد. استقرار ریموت HTTP اختیاری و وابسته به شبکه است.",
      problemsKicker: "چرا مگامن؟",
      problemsHeading: "سه چالش روزمره کار با چند ابزار هوش مصنوعی",
      prob1Title: "پایان تکرار قوانین پایه",
      prob1Desc:
        "قراردادهای پروژه را در BOOT.md و AGENTS.md نگه دارید تا Cursor، Claude Code و VS Code در صورت نیاز از یک منبع مرجع بخوانند.",
      prob2Title: "تحویل ساختارمند بین جلسات",
      prob2Desc:
        "شاخه Git، فایل‌های تغییریافته، تست‌های ناموفق و کارهای باز را به‌جای اتکا به تاریخچه چت، در گزارش handoff ثبت کنید.",
      prob3Title: "کشف انحراف و تعارض قوانین",
      prob3Desc:
        "با megaman lint و megaman doctor کپی‌های قدیمی و دستورات متناقض را پیش از افت کیفیت خروجی شناسایی کنید.",
      demoKicker: "پیش‌نمایش شبیه‌سازی‌شده",
      demoHeading: "مرور یک سناریوی تحویل کانتکست",
      demoSubtitle:
        "یک سناریو و ابزار هوش مصنوعی انتخاب کنید تا تکرار دستی را با جریان کار دفترچه قوانین MCP و handoff مقایسه کنید.",
      simTag: "پیش‌نمایش شبیه‌سازی‌شده",
      simNotice:
        "این بخش یک نمایش تعاملی سمت مرورگر برای توضیح جریان کار است و به سرور MCP یا مخزن زنده متصل نیست.",
      syncBadge: "وضعیت شبیه‌سازی‌شده",
      coreHint: "محتوای مرجع و گزارش handoff که کلاینت‌های متصل در صورت نیاز می‌خوانند:",
      pickToolHint: "بررسی یک کلاینت نمونه:",
      toolSynced: "متصل به هاب",
      withoutLabel: "بدون مگامن (کپی دستی و انحراف قوانین)",
      withLabel: "با مگامن (خواندن درخواستی MCP و handoff صریح)",
      soulKicker: "قانون رفتاری",
      soulHeading: "هسته‌ای پایدار با شخصی‌سازی محلی ایمن",
      soulSubtitle:
        "فایل بسته‌بندی‌شده SOUL.md مرزهای امنیتی تغییرناپذیر را از ترجیحات محلی جدا می‌کند و جایگزین قرارداد مخزن یا handoff نمی‌شود.",
      soulLayer1Title: "لایه ۱ — DNA اخلاقی تغییرناپذیر",
      soulProtected: "محافظت‌شده",
      soulLayer1Text:
        "اختیار انسان، صداقت، حریم خصوصی، تأیید صریح و مقاومت در برابر prompt injection در SOUL.md بسته‌بندی‌شده ثابت می‌مانند.",
      soulLayer2Title: "لایه ۲ — پروفایل محلی اختیاری",
      soulOptional: "اختیاری",
      soulLayer2Text:
        "ترجیحات کاری اعتبارسنجی‌شده با اسکیما در SOUL.local.json (نادیده‌گرفته‌شده در Git) نگهداری می‌شوند و در صورت خطا به پیش‌فرض امن برمی‌گردند.",
      mythologyKicker: "نقشه هویت",
      mythologyHeading: "هسته‌ای که پشت ابزارهاست",
      mythologySubtitle:
        "نقشه‌ای بدون اسپویلر از فرهنگ مگامن، مقیاس نام‌گذاری و قانون رفتاری دولایه.",
      mythCoreTitle: "هسته مگامن",
      mythCoreText:
        "الهام از سیستم سلاح متغیر: برای هر مرحله ابزار مناسب را انتخاب کن، اما هسته اخلاقی و اختیار انسان را ثابت نگه دار.",
      mythScaleTitle: "Megabit ← Megabyte ← Megarecords",
      mythScaleText:
        "استراتژی و نقد به تحویل اجرایی و سپس مستندات مشترک و ماندگار در سراسر ابزارها تبدیل می‌شود.",
      mythTrinityTitle: "مثلث فرهنگی",
      mythTrinityText:
        "Arcane پل مهارت و فناوری است؛ One Piece الگوی خدمه و جزیره‌های ایزوله است؛ Naruto یادآور تمرین و رشد مسئولانه است.",
      mythSoulTitle: "SOUL.md دولایه",
      mythSoulText:
        "لایه ۱ بسته‌بندی‌شده تغییرناپذیر است؛ لایه ۲ محلی از SOUL.local.json استفاده می‌کند و با چرخه Observe → Propose → Confirm تکامل می‌یابد.",
      storyHeading: "چرا «مگامن»؟",
      storyText:
        "درست مثل مگامن که برای هر مرحله سلاح مناسب را انتخاب می‌کند اما هسته واحد را حفظ می‌کند، می‌توانید میان Cursor، Claude Code و VS Code جابه‌جا شوید و به یک دفترچه قوانین محلی و هاب تحویل کار مشترک تکیه کنید—با حفظ کنترل و تأیید انسان.",
      quickKicker: "شروع سریع",
      quickHeading: "روش راه‌اندازی خود را انتخاب کنید",
      quickSubtitle:
        "نیازمند Node.js 22+ است. پرامپت کمکی برای هوش مصنوعی، دستور تک‌خطی ترمینال یا پیکربندی دستی JSON را انتخاب کنید:",
      setupTabPrompt: "پرامپت کمکی AI",
      setupTabCli: "دستور تک‌خطی ترمینال",
      setupTabJson: "پیکربندی دستی JSON",
      promptHeader: "در Cursor، Claude Code، Antigravity یا VS Code جای‌گذاری کنید",
      agentPromptText:
        "سرور MCP پکیج @amirreza4710/megaman-mcp را با دستور npx -y @amirreza4710/megaman-mcp برای این پروژه پیکربندی کن، وجود Node.js 22+ را بررسی کن و برای اطمینان، فایل BOOT.md را از طریق read_megaman_doc بخوان.",
      footerLicense: "مجوز MIT · @amirreza4710/megaman-mcp v0.2.6",
      scenarios: [
        {
          id: "rule",
          label: "تغییر قانون: TypeScript strict",
          core:
            "AGENTS.md -> rule: \"Always use TypeScript strict mode; reject implicit any.\"\nCLI check: megaman lint && megaman sync (approval-gated for branch sync)",
          tools: {
            Cursor: {
              without:
                "فایل .cursorrules را دستی ویرایش می‌کنید و CLAUDE.md از قلم می‌افتد؛ جلسات بعدی در ابزار دیگر کد بدون تایپ می‌نویسند.",
              with:
                "Cursor فایل AGENTS.md را با read_megaman_doc می‌خواند و megaman sync آداپترها را بدون انحراف پنهان هم‌تراز نگه می‌دارد."
            },
            "Claude Code": {
              without:
                "Claude Code تغییر .cursorrules را نمی‌بیند تا زمانی که دوباره قانون را در چت کپی کنید.",
              with:
                "Claude Code همان دفترچه قوانین مرجع را در صورت نیاز می‌خواند و با check_rule_drift انحراف را بررسی می‌کند."
            },
            Antigravity: {
              without:
                "در ابتدای هر جلسه جدید استانداردها را دوباره تایپ می‌کنید و پیش از کدنویسی توکن می‌سوزانید.",
              with:
                "Antigravity دفترچه قوانین مشترک را یک‌بار در جلسه بارگذاری می‌کند و قانون strict را یکپارچه اعمال می‌کند."
            },
            "VS Code": {
              without:
                "پیشنهادهای ادیتور از دستورالعمل محلی قدیمی دو هفته پیش پیروی می‌کنند.",
              with:
                "VS Code به همان سرور محلی MCP متصل می‌شود و به دفترچه قوانین به‌روزشده ارجاع می‌دهد."
            }
          }
        },
        {
          id: "bugfix",
          label: "تحویل کار: رفع باگ رفرش توکن",
          core:
            "create_handoff -> [2026-12-19] Fixed auth refresh race in src/auth/refresh.ts; 14 tests passing; branch: fix/auth-refresh.",
          tools: {
            Cursor: {
              without:
                "تب جدید Cursor اطلاعی از اصلاح قبلی ندارد و پیشنهاد بازنویسی یا برگرداندن آن را می‌دهد.",
              with:
                "Cursor با resume_latest_handoff علت ریشه‌ای، فایل‌های تغییریافته و تست‌های موفق را پیش از ویرایش می‌بیند."
            },
            "Claude Code": {
              without:
                "پنج دقیقه صرف خلاصه‌کردن دیباگ دیروز می‌کنید تا Claude اصلاح قبلی را خراب نکند.",
              with:
                "Claude Code گزارش ساختارمند handoff را می‌خواند و اگر HEAD تغییر کرده باشد وضعیت قدیمی را گزارش می‌دهد."
            },
            Antigravity: {
              without:
                "جلسه جدید بررسی‌های تکراری را از نو اجرا می‌کند چون کانتکست در ابزار قبلی جا مانده است.",
              with:
                "Antigravity از چک‌پوینت ثبت‌شده ادامه می‌دهد و مستقیم سراغ کارهای باقی‌مانده می‌رود."
            },
            "VS Code": {
              without:
                "چت می‌پرسد از چه کمکی احراز هویت استفاده می‌کنید و تغییرات ناسازگار پیشنهاد می‌دهد.",
              with:
                "VS Code همان گزارش handoff را می‌خواند و ویرایش‌ها را با اصلاح تأییدشده همسو نگه می‌دارد."
            }
          }
        },
        {
          id: "switch",
          label: "تغییر ابزار: Cursor ← Claude Code",
          core:
            "BOOT.md + create_handoff -> Stack: Node 22 + MCP SDK; Pending: review docs/index.html; Approval required for sync_megaman_branch.",
          tools: {
            Cursor: {
              without:
                "با رسیدن به محدودیت چت یا تغییر ادیتور، پیشرفت شما داخل تاریخچه محلی Cursor قفل می‌ماند.",
              with:
                "پیش از جابه‌جایی، با megaman handoff (یا create_handoff) یک چک‌پوینت مبتنی بر Git ذخیره می‌کنید."
            },
            "Claude Code": {
              without:
                "باز کردن Claude Code شبیه آموزش دادن به یک همکار جدید است؛ ساختار مخزن و هدف را از نو توضیح می‌دهید.",
              with:
                "Claude Code با resume_latest_handoff و read_megaman_doc دقیقاً ادامه همان تسک را تحویل می‌گیرد."
            },
            Antigravity: {
              without:
                "بازگشت به Antigravity یعنی تطبیق دستی دو تاریخچه چت جداگانه.",
              with:
                "Antigravity همان handoff و دفترچه قوانین مخزن را بدون تکرار دستورالعمل‌ها می‌خواند."
            },
            "VS Code": {
              without:
                "ویرایش‌های سریع در VS Code از تصمیمات معماری ثبت‌شده در Claude Code فاصله می‌گیرند.",
              with:
                "VS Code از همان هاب محلی استفاده می‌کند و هر همگام‌سازی شاخه منتظر تأیید صریح انسان می‌ماند."
            }
          }
        }
      ]
    },

    ar: {
      dir: "rtl",
      title: "ميغامان — مركز MCP محلي ودفتر قواعد مشترك لأدوات تطوير AI",
      skipLink: "انتقل إلى المحتوى الرئيسي",
      navAria: "التنقل الرئيسي",
      langAria: "مبدل اللغة",
      brandName: "النواة المركزية ميغامان",
      navWorkflow: "سير العمل",
      navExplorer: "المستكشف",
      navPreview: "معاينة",
      navQuickstart: "البدء السريع",
      navReleases: "الإصدارات",
      heroBadge: "خادم MCP محلي أولاً + دفتر قواعد ماركداون · الإصدار المنشور v0.2.6",
      heroTitle: "دفتر قواعد ومركز تسليم سياق مشترك لأدوات البرمجة بالذكاء الاصطناعي",
      heroSubtitle:
        "اربط Cursor وClaude Code وVS Code وAntigravity بخادم MCP محلي واحد ودفتر قواعد ماركداون. اقرأ القواعد عند الطلب، وسلّم حالة الجلسة المدعومة بـ Git بوضوح، وأبقِ مزامنة التغييرات خلف موافقة بشرية صريحة.",
      ctaPrimary: "ابدأ الآن",
      ctaSecondary: "GitHub والوثائق",
      copyBtn: "نسخ",
      copiedBtn: "تم النسخ",
      wf1Title: "قراءة القواعد المرجعية",
      wf1Desc: "يجلب العملاء BOOT.md أو AGENTS.md عند الطلب عبر read_megaman_doc.",
      wf2Title: "إنشاء واستئناف التسليم",
      wf2Desc: "سجّل نقاط تفتيش مدعومة بـ Git عبر create_handoff واستأنف بـ resume_latest_handoff.",
      wf3Title: "الموافقة قبل المزامنة",
      wf3Desc: "تتطلب أداة sync_megaman_branch موافقة بشرية صريحة قبل تعديل الحالة.",
      trust1: "بوابة موافقة على sync_megaman_branch",
      trust2: "واجهة ويب محلية مقيدة بـ 127.0.0.1",
      trust3: "١١ أداة MCP · بدون CDN خارجي",
      archTitle: "megaman-mcp · النواة والأقمار",
      archBadge: "١١ أداة MCP",
      archCaption:
        "يخدم مركز MCP المحلي قواعد الماركداون والبحث الدلالي المحلي ورسم الشيفرة وتسليمات Git لعملاء بيئات التطوير. وضع HTTP البعيد اختياري ويعتمد على الشبكة.",
      problemsKicker: "لماذا ميغامان؟",
      problemsHeading: "ثلاث مشكلات يومية مع أدوات الذكاء الاصطناعي المتعددة",
      prob1Title: "توقف عن تكرار القواعد الأساسية",
      prob1Desc:
        "احتفظ بقواعد المشروع في BOOT.md وAGENTS.md ليقرأ Cursor وClaude Code وVS Code من نفس المصدر المرجعي عند الطلب.",
      prob2Title: "تسليم منظم بين الجلسات",
      prob2Desc:
        "وثّق الفرع والملفات المعدّلة والاختبارات الفاشلة والمهام المفتوحة في ملخص تسليم مدعوم بـ Git بدلاً من الاعتماد على سجل الدردشة.",
      prob3Title: "اكتشف انحراف وتعارض القواعد",
      prob3Desc:
        "شغّل megaman lint وmegaman doctor لاكتشاف النسخ القديمة والتوجيهات المتعارضة قبل أن تضعف جودة المخرجات.",
      demoKicker: "معاينة محاكاة",
      demoHeading: "استعرض سيناريو تسليم السياق",
      demoSubtitle:
        "اختر سيناريو وأداة ذكاء اصطناعي أدناه لمقارنة التكرار اليدوي بسير عمل دفتر القواعد والتسليم عبر MCP.",
      simTag: "معاينة محاكاة",
      simNotice:
        "عرض تفاعلي من جانب المتصفح لتوضيح سير العمل المتوقع — غير متصل بخادم MCP مباشر أو مستودع فعلي.",
      syncBadge: "حالة محاكاة",
      coreHint: "حزمة القواعد والتسليم المشتركة التي يقرؤها العملاء المتصلون عند الطلب:",
      pickToolHint: "افحص عميلاً مثالياً:",
      toolSynced: "يقرأ المركز",
      withoutLabel: "بدون ميغامان (نسخ يدوي وانحراف)",
      withLabel: "مع ميغامان (قراءة MCP عند الطلب وتسليم صريح)",
      soulKicker: "الدستور السلوكي",
      soulHeading: "نواة مستقرة مع تخصيص محلي آمن",
      soulSubtitle:
        "يفصل ملف SOUL.md المضمّن الحدود الأخلاقية الثابتة عن التفضيلات المحلية الاختيارية دون استبدال عقود المستودع أو التسليمات.",
      soulLayer1Title: "الطبقة ١ — حمض أخلاقي غير قابل للتغيير",
      soulProtected: "محمي",
      soulLayer1Text:
        "تبقى سلطة الإنسان والصدق والخصوصية والموافقة الصريحة ومقاومة حقن الأوامر ثابتة داخل SOUL.md المضمّن.",
      soulLayer2Title: "الطبقة ٢ — ملف شخصي محلي اختياري",
      soulOptional: "اختياري",
      soulLayer2Text:
        "تُحفظ تفضيلات العمل المحققة بالمخطط في SOUL.local.json المتجاهل في Git وتعود بأمان إلى الإعدادات الافتراضية عند الخطأ.",
      mythologyKicker: "خريطة الهوية",
      mythologyHeading: "النواة خلف الأدوات",
      mythologySubtitle:
        "خريطة خالية من الحرق لثقافة ميغامان ومقياس التسمية والدستور السلوكي ذي الطبقتين.",
      mythCoreTitle: "نواة ميغامان",
      mythCoreText:
        "بإلهام من نظام الأسلحة المتغير: اختر الأداة المناسبة لكل مهمة مع الحفاظ على نواة أخلاقية واحدة وسلطة الإنسان.",
      mythScaleTitle: "Megabit ← Megabyte ← Megarecords",
      mythScaleText:
        "تتحول الاستراتيجية والنقد إلى تنفيذ قابل للتسليم ثم إلى توثيق مشترك مستدام عبر أدواتك.",
      mythTrinityTitle: "الثالوث الثقافي",
      mythTrinityText:
        "Arcane يربط الواقع بالتقنية؛ One Piece يجسد الطواقم والجزر المعزولة؛ Naruto يشير إلى الممارسة والنمو المسؤول.",
      mythSoulTitle: "SOUL.md من طبقتين",
      mythSoulText:
        "الطبقة ١ المضمّنة ثابتة؛ والطبقة ٢ المحلية تستخدم SOUL.local.json وتتطور عبر Observe → Propose → Confirm.",
      storyHeading: "لماذا «ميغامان»؟",
      storyText:
        "تماماً مثل ميغامان الذي يبدّل الأسلحة لكل مرحلة مع الحفاظ على نواة واحدة، يمكنك التنقل بين Cursor وClaude Code وVS Code مع الرجوع إلى دفتر قواعد محلي ومركز تسليم مشترك—مع إبقاء الموافقة البشرية صاحبة القرار.",
      quickKicker: "البدء السريع",
      quickHeading: "اختر طريقة الإعداد المناسبة لك",
      quickSubtitle:
        "يتطلب Node.js 22+. اختر أمراً جاهزاً لوكيل الذكاء الاصطناعي، أو سطراً واحداً في الطرفية، أو إعداد JSON يدوياً:",
      setupTabPrompt: "تثبيت عبر Prompt",
      setupTabCli: "سطر واحد في الطرفية",
      setupTabJson: "إعداد JSON يدوي",
      promptHeader: "انسخ وألصق في Cursor أو Claude Code أو Antigravity أو VS Code",
      agentPromptText:
        "قم بإعداد خادم MCP للحزمة @amirreza4710/megaman-mcp باستخدام الأمر npx -y @amirreza4710/megaman-mcp لهذا المشروع، وتحقق من توفر Node.js 22+، ثم اقرأ ملف BOOT.md عبر read_megaman_doc للتأكد من عمله.",
      footerLicense: "رخصة MIT · @amirreza4710/megaman-mcp v0.2.6",
      scenarios: [
        {
          id: "rule",
          label: "تحديث قاعدة: TypeScript strict",
          core:
            "AGENTS.md -> rule: \"Always use TypeScript strict mode; reject implicit any.\"\nCLI check: megaman lint && megaman sync (approval-gated for branch sync)",
          tools: {
            Cursor: {
              without:
                "تعدّل .cursorrules يدوياً وتنسى CLAUDE.md، فتنتج الجلسات اللاحقة في أداة أخرى شيفرة بدون أنواع صارمة.",
              with:
                "يقرأ Cursor ملف AGENTS.md عبر read_megaman_doc ويبقي megaman sync ملفات المحولات متوافقة دون انحراف."
            },
            "Claude Code": {
              without:
                "لا يرى Claude Code تحديث .cursorrules حتى تتذكر لصق القاعدة في المحادثة مجدداً.",
              with:
                "يقرأ Claude Code نفس دفتر القواعد المرجعي عند الطلب ويفحص الانحراف عبر check_rule_drift قبل التعديل."
            },
            Antigravity: {
              without:
                "تعيد كتابة معايير البرمجة في بداية كل جلسة جديدة وتستهلك الرموز قبل كتابة أي شيفرة.",
              with:
                "يحمل Antigravity دفتر القواعد المشترك مرة واحدة في الجلسة ويطبق قاعدة strict بثبات."
            },
            "VS Code": {
              without:
                "تتبع اقتراحات المحرر تعليمات محلية قديمة منذ أسبوعين.",
              with:
                "يتصل VS Code بنفس خادم MCP المحلي ويعتمد على دفتر القواعد المحدّث."
            }
          }
        },
        {
          id: "bugfix",
          label: "تسليم: إصلاح تحديث رمز المصادقة",
          core:
            "create_handoff -> [2026-12-19] Fixed auth refresh race in src/auth/refresh.ts; 14 tests passing; branch: fix/auth-refresh.",
          tools: {
            Cursor: {
              without:
                "تفتح تبويباً جديداً في Cursor دون سجل للإصلاح، فيقترح إعادة كتابة معالج التحديث.",
              with:
                "يستدعي Cursor أداة resume_latest_handoff لمراجعة السبب الجذري والملفات المعدّلة والاختبارات الناجحة قبل التعديل."
            },
            "Claude Code": {
              without:
                "تقضي خمس دقائق في تلخيص تصحيح الأمس حتى لا يكسر Claude الإصلاح.",
              with:
                "يقرأ Claude Code ملخص التسليم المنظم وينبهك إذا تغير HEAD منذ نقطة التفتيش."
            },
            Antigravity: {
              without:
                "تعيد الجلسة الجديدة فحوصات قديمة لأن السياق بقي محصوراً في أداة أخرى.",
              with:
                "يستأنف Antigravity من نقطة التفتيش الموثقة وينتقل مباشرة إلى المهام المتبقية."
            },
            "VS Code": {
              without:
                "يسألك المحرر عن مكتبة المصادقة ويقترح إعادة كتابة غير متوافقة.",
              with:
                "يقرأ VS Code نفس ملخص التسليم ويبقي التعديلات متوافقة مع الإصلاح المعتمد."
            }
          }
        },
        {
          id: "switch",
          label: "تبديل الأداة: Cursor ← Claude Code",
          core:
            "BOOT.md + create_handoff -> Stack: Node 22 + MCP SDK; Pending: review docs/index.html; Approval required for sync_megaman_branch.",
          tools: {
            Cursor: {
              without:
                "يبقى تقدمك محبوساً داخل سجل محادثات Cursor المحلي عند تبديل المحرر.",
              with:
                "قبل التبديل، تشغّل megaman handoff (أو create_handoff) لحفظ نقطة تفتيش نظيفة مدعومة بـ Git."
            },
            "Claude Code": {
              without:
                "فتح Claude Code يشبه تدريب زميل جديد: تعيد شرح بنية المستودع والهدف الحالي.",
              with:
                "يستدعي Claude Code أداتي resume_latest_handoff وread_megaman_doc لالتقاط المهمة التالية بدقة."
            },
            Antigravity: {
              without:
                "العودة إلى Antigravity تعني مطابقة سجلي محادثة منفصلين يدوياً.",
              with:
                "يقرأ Antigravity نفس التسليم ودفتر القواعد من المستودع دون تكرار التعليمات."
            },
            "VS Code": {
              without:
                "تبتعد التعديلات السريعة في VS Code عن القرارات المعمارية المتخذة في Claude Code.",
              with:
                "يرجع VS Code إلى نفس المركز المحلي، بينما تنتظر أي مزامنة فرع موافقة بشرية صريحة."
            }
          }
        }
      ]
    }
  };

  const TOOL_NAMES = ["Cursor", "Claude Code", "Antigravity", "VS Code"];
  let currentLang = "en";
  let currentScenarioIndex = 0;
  let currentTool = "Cursor";

  const scenarioControls = document.getElementById("scenario-controls");
  const corePayload = document.getElementById("core-payload");
  const toolsRow = document.getElementById("tools-row");
  const compareWithout = document.getElementById("compare-without");
  const compareWith = document.getElementById("compare-with");
  const copyLive = document.getElementById("copy-live-region");

  function announce(msg) {
    if (!copyLive) return;
    copyLive.textContent = "";
    requestAnimationFrame(() => {
      copyLive.textContent = msg;
    });
  }

  function renderDemo(flashCore) {
    if (!scenarioControls || !corePayload || !toolsRow || !compareWithout || !compareWith) return;
    const t = I18N[currentLang];
    const scenario = t.scenarios[currentScenarioIndex];

    const scButtons = t.scenarios.map((sc, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scenario-btn" + (idx === currentScenarioIndex ? " active" : "");
      btn.setAttribute("aria-pressed", String(idx === currentScenarioIndex));
      btn.textContent = sc.label;
      btn.addEventListener("click", () => {
        currentScenarioIndex = idx;
        renderDemo(true);
      });
      return btn;
    });
    scenarioControls.replaceChildren(...scButtons);

    corePayload.textContent = scenario.core;
    if (flashCore) {
      corePayload.classList.remove("flash");
      void corePayload.offsetWidth;
      corePayload.classList.add("flash");
    }

    const toolButtons = TOOL_NAMES.map((toolName) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tool-tab" + (toolName === currentTool ? " active" : "");
      btn.setAttribute("aria-pressed", String(toolName === currentTool));

      const nameSpan = document.createElement("span");
      nameSpan.textContent = toolName;

      const statusSpan = document.createElement("span");
      statusSpan.className = "tool-status";
      statusSpan.textContent = t.toolSynced;

      btn.appendChild(nameSpan);
      btn.appendChild(statusSpan);
      btn.addEventListener("click", () => {
        currentTool = toolName;
        renderDemo(false);
      });
      return btn;
    });
    toolsRow.replaceChildren(...toolButtons);

    const toolData = scenario.tools[currentTool];
    compareWithout.textContent = toolData.without;
    compareWith.textContent = toolData.with;
  }

  function applyLanguage(lang) {
    if (!I18N[lang]) return;
    currentLang = lang;
    const t = I18N[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;
    document.title = t.title;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (t[key] !== undefined) {
        el.textContent = t[key];
      }
    });

    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const key = el.getAttribute("data-i18n-aria");
      if (t[key] !== undefined) {
        el.setAttribute("aria-label", t[key]);
      }
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      const isActive = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    renderDemo(false);
  }

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyLanguage(btn.getAttribute("data-lang"));
    });
  });

  const setupTabs = Array.from(document.querySelectorAll(".tab-btn[data-setup]"));
  function activateSetupTab(btn) {
    const target = btn.getAttribute("data-setup");
    setupTabs.forEach((tab) => {
      const active = tab === btn;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.setAttribute("tabindex", active ? "0" : "-1");
    });
    document.querySelectorAll(".setup-panel").forEach((panel) => {
      const active = panel.id === "setup-" + target;
      panel.classList.toggle("active", active);
      panel.hidden = !active;
    });
  }

  setupTabs.forEach((btn, index) => {
    btn.addEventListener("click", () => activateSetupTab(btn));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const isRtl = document.documentElement.dir === "rtl";
        const step = (e.key === "ArrowRight") === !isRtl ? 1 : -1;
        const next = setupTabs[(index + step + setupTabs.length) % setupTabs.length];
        activateSetupTab(next);
        next.focus();
      }
    });
  });

  document.querySelectorAll(".copy-btn[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy-target");
      const targetEl = document.getElementById(targetId);
      if (!targetEl) return;
      const text = targetEl.textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      const t = I18N[currentLang];
      btn.textContent = t.copiedBtn;
      btn.classList.add("copied");
      announce(t.copiedBtn);
      setTimeout(() => {
        btn.textContent = I18N[currentLang].copyBtn;
        btn.classList.remove("copied");
      }, 1600);
    });
  });

  applyLanguage("en");
})();
