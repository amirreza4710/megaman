import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { WHITELISTED_DOCS } from "../../src/security/pathValidator.js";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DOCS_DIR = path.join(ROOT, "docs");

const html = fs.readFileSync(path.join(DOCS_DIR, "index.html"), "utf8");
const css = fs.readFileSync(path.join(DOCS_DIR, "landing.css"), "utf8");
const landingJs = fs.readFileSync(path.join(DOCS_DIR, "landing.js"), "utf8");
const contentLevelsJs = fs.readFileSync(path.join(DOCS_DIR, "content-levels.js"), "utf8");
const releaseUiJs = fs.readFileSync(path.join(DOCS_DIR, "release-ui.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, "release-manifest.json"), "utf8"));

describe("Public Landing Page (docs/)", () => {
  it("includes semantic landmarks, skip-to-content link, and primary/secondary CTAs", () => {
    expect(html).toMatch(/<!DOCTYPE html>/i);
    expect(html).toMatch(/<a[^>]+class="skip-link"[^>]+href="#main-content"/);
    expect(html).toContain("<header class=\"topbar\">");
    expect(html).toMatch(/<nav\b[^>]+aria-label=/);
    expect(html).toMatch(/<main\b[^>]+id="main-content"/);
    expect(html).toContain("<footer>");
    expect(html).toMatch(/class="btn btn-primary"[^>]+href="#quickstart"/);
    expect(html).toMatch(/class="btn btn-secondary"[^>]+href="https:\/\/github\.com\/amirreza4710\/megaman"/);
  });

  it("contains an original inline SVG central-core + satellite architecture diagram with accessible metadata", () => {
    expect(html).toMatch(/<svg\b[^>]*class="arch-svg"[^>]*role="img"[^>]*aria-labelledby="arch-svg-title arch-svg-desc"/);
    expect(html).toContain("<title id=\"arch-svg-title\" data-i18n=\"diagramTitle\">");
    expect(html).toContain("<desc id=\"arch-svg-desc\" data-i18n=\"diagramDesc\">");
    expect(html).toContain("MEGAMAN CORE");
    expect(html).toContain("Cursor");
    expect(html).toContain("Claude Code");
    expect(html).toContain("VS Code");
    expect(html).toContain("Antigravity");
  });

  it("loads zero external CDNs, external fonts, external scripts, or trackers", () => {
    const assetPattern = /<(script|link|img)\b[^>]*(src|href)\s*=\s*["'](https?:|\/\/)/i;
    expect(html).not.toMatch(assetPattern);

    const externalCssPattern = /@import\s+url\(|url\(\s*["']?https?:/i;
    expect(css).not.toMatch(externalCssPattern);

    const cdnDomains = [
      "fonts.googleapis.com",
      "fonts.gstatic.com",
      "cdn.jsdelivr.net",
      "unpkg.com",
      "cdnjs.cloudflare.com",
      "googletagmanager.com",
      "google-analytics.com",
    ];
    for (const bundle of [html, css, landingJs, contentLevelsJs, releaseUiJs]) {
      for (const domain of cdnDomains) {
        expect(bundle).not.toContain(domain);
      }
    }
  });

  it("provides EN, FA, and AR language switches with LTR/RTL direction hooks", () => {
    expect(html).toMatch(/class="lang-btn[^"]*"[^>]+data-lang="en"/);
    expect(html).toMatch(/class="lang-btn[^"]*"[^>]+data-lang="fa"/);
    expect(html).toMatch(/class="lang-btn[^"]*"[^>]+data-lang="ar"/);

    expect(landingJs).toContain('dir: "ltr"');
    expect(landingJs).toContain('dir: "rtl"');
    expect(landingJs).toContain("document.documentElement.lang = lang");
    expect(landingJs).toContain("document.documentElement.dir = t.dir");
  });

  it("preserves release metadata markers, mount points, and manifest tool alignment", () => {
    const vTag = `v${manifest.version}`;
    expect(html).toContain(`<span class="brand-tag">${vTag}</span>`);
    expect(html).toContain("npm (latest)");
    expect(html).toContain('id="levels-showcase"');
    expect(html).toContain('id="live-changelog"');
    expect(html).toContain('id="setup-prompt"');
    expect(html).toContain('id="setup-cli"');
    expect(html).toContain('id="setup-json"');

    for (const tool of manifest.tools as Array<{ name: string }>) {
      expect(contentLevelsJs).toContain(tool.name);
    }
    for (const cmd of manifest.cliCommands as string[]) {
      expect(contentLevelsJs).toContain(`megaman ${cmd}`);
    }
  });

  it("labels the interactive walkthrough as simulated and avoids overclaimed or stale copy", () => {
    expect(html).toContain("Simulated Preview");
    expect(landingJs).toContain("Simulated Preview");
    expect(landingJs).toContain("پیش‌نمایش شبیه‌سازی‌شده");
    expect(landingJs).toContain("معاينة محاكاة");

    for (const bundle of [html, landingJs, contentLevelsJs]) {
      expect(bundle.toLowerCase()).not.toContain("instant sync");
      expect(bundle).not.toContain("Live Synced");
      expect(bundle).not.toContain("get_central_context");
      expect(bundle).not.toContain("open_memory_ui");
    }

    expect(landingJs).not.toMatch(/\.innerHTML\s*=/);
    expect(releaseUiJs).not.toMatch(/\.innerHTML\s*=/);
  });

  it("includes visible focus-visible outlines and reduced-motion media query", () => {
    expect(css).toContain(":focus-visible");
    expect(css).toContain("outline:");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("keeps source versions dynamic and the explicit sync safety floor localized across EN, FA, and AR", async () => {
    expect(landingJs).not.toContain("v0.2.6");
    expect(landingJs).not.toContain("0.2.6");
    expect(landingJs).not.toMatch(/\bv\d+\.\d+\.\d+\b/);

    type FakeEl = {
      tag: string;
      textContent: string;
      attrs: Record<string, string>;
      classes: Set<string>;
      listeners: Record<string, Array<() => void>>;
      getAttribute: (name: string) => string | null;
      setAttribute: (name: string, val: string) => void;
      addEventListener: (event: string, fn: () => void) => void;
      classList: {
        toggle: (cls: string, force?: boolean) => void;
        add: (cls: string) => void;
        remove: (cls: string) => void;
      };
      replaceChildren: (...nodes: unknown[]) => void;
      appendChild: (node: unknown) => void;
    };

    const makeEl = (tag: string, attrs: Record<string, string> = {}, text = ""): FakeEl => {
      const classes = new Set<string>();
      const listeners: Record<string, Array<() => void>> = {};
      return {
        tag,
        textContent: text,
        attrs: { ...attrs },
        classes,
        listeners,
        getAttribute(name: string) {
          return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
        },
        setAttribute(name: string, val: string) {
          this.attrs[name] = String(val);
        },
        addEventListener(event: string, fn: () => void) {
          if (!listeners[event]) listeners[event] = [];
          listeners[event].push(fn);
        },
        classList: {
          toggle(cls: string, force?: boolean) {
            if (force === undefined) {
              if (classes.has(cls)) classes.delete(cls);
              else classes.add(cls);
            } else if (force) {
              classes.add(cls);
            } else {
              classes.delete(cls);
            }
          },
          add(cls: string) {
            classes.add(cls);
          },
          remove(cls: string) {
            classes.delete(cls);
          },
        },
        replaceChildren() {},
        appendChild() {},
      };
    };

    const brandTag = makeEl("span", { class: "brand-tag" }, "v0.3.0");
    const heroBadge = makeEl("span", { "data-i18n": "heroBadge" });
    const footerLicense = makeEl("div", { "data-i18n": "footerLicense" });
    const langBtns = ["en", "fa", "ar"].map((lang) => makeEl("button", { class: "lang-btn", "data-lang": lang }));

    const brand = makeEl("span", { "data-i18n": "brandName" });
    const cta = makeEl("a", { "data-i18n": "ctaSecondary" });
    const safetyNotices = [makeEl("p", { "data-i18n": "syncVersionNotice" }), makeEl("p", { "data-i18n": "syncVersionNotice" })];
    const agentPrompt = makeEl("div", { "data-i18n": "agentPromptText" });
    expect(html.match(/role="note" data-i18n="syncVersionNotice"/g)).toHaveLength(2);
    expect(html).toContain("Do not run rule sync with npm 0.3.0");
    const noticeTexts = ["The source version shown here can differ from the package published on npm. Do not run rule sync with npm 0.3.0; verify the installed package is 0.3.1 or later before syncing.", "نسخهٔ سورس نمایش‌داده‌شده ممکن است با بستهٔ منتشرشده در npm متفاوت باشد. با npm 0.3.0 همگام‌سازی قوانین را اجرا نکنید؛ پیش از همگام‌سازی بررسی کنید نسخهٔ نصب‌شده 0.3.1 یا جدیدتر است.", "قد يختلف إصدار المصدر المعروض عن الحزمة المنشورة على npm. لا تشغّل مزامنة القواعد باستخدام npm 0.3.0؛ تحقّق قبل المزامنة من أن الإصدار المثبّت 0.3.1 أو أحدث."];
    const docStub = {
      documentElement: { lang: "en", dir: "ltr", dataset: { manifest: "./release-manifest.json?v=fixture" } },
      title: "",
      querySelector(selector: string) {
        return selector === ".brand-tag" ? brandTag : null;
      },
      querySelectorAll(selector: string) {
        if (selector === "[data-i18n]") return [heroBadge, footerLicense, brand, cta, ...safetyNotices, agentPrompt];
        if (selector === ".lang-btn") return langBtns;
        return [];
      },
      getElementById() {
        return null;
      },
      createElement(tag: string) {
        return makeEl(tag);
      },
    };

    let resolveFetch!: (val: { ok: boolean; json: () => Promise<{ version: string }> }) => void;
    const fetchPromise = new Promise<{ ok: boolean; json: () => Promise<{ version: string }> }>((resolve) => {
      resolveFetch = resolve;
    });

    let saved = "fa";
    vm.runInNewContext(landingJs, {
      localStorage: {
        getItem: () => saved,
        setItem: (_key: string, value: string) => { saved = value; },
      },
      document: docStub,
      requestAnimationFrame: (cb: () => void) => cb(),
      fetch: (url: string) => {
        expect(url).toBe(docStub.documentElement.dataset.manifest);
        return fetchPromise;
      },
      setTimeout,
    });

    expect(docStub.documentElement.lang).toBe("fa");
    expect(brand.textContent).toBe("مگامن");
    expect(cta.textContent).toBe("مستندات گیت‌هاب");
    for (const [idx, expectedDir] of (["ltr", "rtl", "rtl"] as const).entries()) {
      brand.textContent = "مرکز شهر مگامن";
      cta.textContent = "مستندات گیت‌هاسب";
      langBtns[idx].listeners.click?.forEach((fn) => fn());
      expect(saved).toBe(["en", "fa", "ar"][idx]);
      expect(brand.textContent).toBe(["MegaMan Central Core", "مگامن", "ميغامان"][idx]);
      expect(cta.textContent).toBe(["GitHub docs", "مستندات گیت‌هاب", "وثائق GitHub"][idx]);
      expect(docStub.documentElement.dir).toBe(expectedDir);
      for (const notice of safetyNotices) {
        expect(notice.textContent).toBe(noticeTexts[idx]);
        expect(notice.textContent).toContain("0.3.0");
        expect(notice.textContent).toContain("0.3.1");
        expect(/\p{Script=Arabic}/u.test(notice.textContent)).toBe(idx !== 0);
      }
      expect(agentPrompt.textContent).toContain("0.3.0");
      expect(agentPrompt.textContent).toContain("0.3.1");
      expect(/\p{Script=Arabic}/u.test(agentPrompt.textContent)).toBe(idx !== 0);
      expect(heroBadge.textContent).toContain("v0.3.0");
      expect(heroBadge.textContent).toContain("11 stdio · 6 HTTP");
      expect(footerLicense.textContent).toContain("v0.3.0");
      expect(heroBadge.textContent).not.toContain("{version}");
      expect(footerLicense.textContent).not.toContain("{version}");
    }

    // Also verify runtime release-manifest.json fetch updates version dynamically
    resolveFetch({ ok: true, json: async () => ({ version: "0.4.0" }) });
    await new Promise((r) => setTimeout(r, 0));
    expect(brandTag.textContent).toBe("v0.4.0");
    expect(heroBadge.textContent).toContain("v0.4.0");
    expect(footerLicense.textContent).toContain("v0.4.0");
    expect(footerLicense.textContent).not.toMatch(/npm/i);
  });

  it("keeps read_megaman_doc citations aligned with WHITELISTED_DOCS and excludes AGENTS.md as a read_megaman_doc argument", () => {
    expect(WHITELISTED_DOCS.has("BOOT.md")).toBe(true);
    expect(WHITELISTED_DOCS.has("AGENTS.md")).toBe(false);

    const invalidPatterns = [
      /fetch\s+BOOT\.md\s+or\s+AGENTS\.md\s+[^.]*read_megaman_doc/i,
      /queries\s+AGENTS\.md\s+via\s+read_megaman_doc/i,
      /AGENTS\.md\s+را\s+با\s+read_megaman_doc/i,
      /AGENTS\.md\s+عبر\s+read_megaman_doc/i,
      /BOOT\.md\s+یا\s+AGENTS\.md\s+را\s+با\s+read_megaman_doc/i,
      /BOOT\.md\s+أو\s+AGENTS\.md\s+[^.]*read_megaman_doc/i,
    ];
    for (const bundle of [html, landingJs, contentLevelsJs]) {
      for (const pattern of invalidPatterns) {
        expect(bundle).not.toMatch(pattern);
      }
    }
  });

  it("keeps the three setup prompts and static fallback usable on a clean install", () => {
    const prompts = [...landingJs.matchAll(/agentPromptText:\s*"([^"]+)"/g)].map(match => match[1]);
    expect(prompts).toHaveLength(3);
    expect(html).toContain(prompts[0]);
    expect(WHITELISTED_DOCS.has("SOUL.md")).toBe(true);
    for (const [i, file] of ["README.en.md", "README.md", "README.ar.md"].entries()) {
      const readme = fs.readFileSync(path.join(ROOT, file), "utf8");
      expect(readme).toContain(prompts[i]);
      expect(prompts[i]).toMatch(/read_megaman_doc.*SOUL\.md.*BOOT\.md/);
      expect(readme).toContain("requires_approval");
      for (const tool of manifest.tools) expect(readme).toContain(tool.name);
    }
  });

  it("keeps default stdio and optional HTTP counts independent of the npm latest tag", () => {
    for (const bundle of [html, landingJs, contentLevelsJs]) {
      expect(bundle).toContain("11 stdio · 6 HTTP");
      expect(bundle).toContain("22.13+");
      expect(bundle).toContain("SOUL.md");
      expect(bundle).not.toMatch(/(?:9|۹|٩) (?:npm|tools|ابزار|أدوات)|unreleased on npm|main preview/i);
      expect(bundle).not.toMatch(/\.innerHTML\s*=/);
    }
    const context = { window: { MEGAMAN_LEVELS: {} as Record<string, { levels: { advanced: { headline: string } } }> } };
    vm.runInNewContext(contentLevelsJs, context);
    for (const lang of ["en", "fa", "ar"]) {
      expect(context.window.MEGAMAN_LEVELS[lang].levels.advanced.headline).toBe("11 stdio · 6 HTTP");
    }
    expect(landingJs).not.toMatch(/\{version\}[^"\n]*npm/i);
  });
});

describe("local release timeline", () => {
  const source = fs.readFileSync(path.join(DOCS_DIR, "release-translations.js"), "utf8");
  const context = { window: { MEGAMAN_RELEASE_TEXT: {} as Record<string, Record<string, string>> } };
  vm.runInNewContext(source, context);
  const translations = context.window.MEGAMAN_RELEASE_TEXT;

  it("covers every displayed English bullet and preserves literal code in both translations", () => {
    const displayed = manifest.releases.slice(0, 6) as Array<{ sections: Record<string, string[]> }>;
    const items = displayed.flatMap(release => Object.values(release.sections).flat());
    const literals = (text: string) => text.match(/`[^`]+`/g) ?? [];
    for (const item of items) {
      const english = translations[item]?.en ?? item;
      expect(english).not.toMatch(/\p{Script=Arabic}/u);
      expect(literals(english)).toEqual(literals(item));
      for (const lang of ["fa", "ar"]) {
        const text = translations[item]?.[lang];
        expect(text, item).toMatch(/\p{Script=Arabic}/u);
        expect(text).not.toBe(item);
        expect(literals(text)).toEqual(literals(item));
        expect(text.match(/\d+/g)).toEqual(item.match(/\d+/g));
      }
    }
    expect(html).toContain('src="./release-translations.js?v=');
    expect(html.indexOf("release-translations.js")).toBeLessThan(html.indexOf("release-ui.js"));
    expect(source).not.toContain(".innerHTML");
    expect(source).not.toMatch(/https?:\/\/[^`\s"]*(?:cdn|fonts\.)/i);
    expect(html).toContain('data-i18n="terminalHeader"');
    expect([...landingJs.matchAll(/terminalHeader:\s*"([^"]+)"/g)].map(m => m[1])).toEqual(["Terminal (Node.js 22+)", "ترمینال (Node.js 22+)", "الطرفية (Node.js 22+)"]);
  });

  it("ships the local variable RTL face with its license", () => {
    const fonts = path.join(DOCS_DIR, "assets/fonts");
    expect(css).toContain("--font-rtl: Vazirmatn,");
    expect(css).toContain('url("./assets/fonts/Vazirmatn.woff2")');
    expect(css).toContain("font-display: swap");
    expect(fs.readFileSync(path.join(fonts, "Vazirmatn.woff2")).toString("ascii", 0, 4)).toBe("wOF2");
    expect(fs.readFileSync(path.join(fonts, "OFL.txt"), "utf8")).toContain("SIL Open Font License, Version 1.1");
  });
});

describe("landing language ownership", () => {
  it("opts out of browser translation and marks each language name", () => {
    expect(html).toMatch(/<html[^>]+translate="no"/);
    expect(html).toContain('<meta name="google" content="notranslate"');
    for (const lang of ["en", "fa", "ar"]) {
      expect(html).toContain(`data-lang="${lang}" lang="${lang}"`);
    }
  });

  it("covers static labels, accessible names, scenarios and explorer content in every locale", () => {
    const keys = Array.from(html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g), m => m[1]);
    const start = landingJs.indexOf("const I18N = ");
    const end = landingJs.indexOf("\n  };", start);
    const strings = vm.runInNewContext(landingJs.slice(start, end + 5) + "\nI18N");
    const context = { window: { MEGAMAN_LEVELS: {} as Record<string, unknown> } };
    vm.runInNewContext(contentLevelsJs, context);
    function paths(obj: unknown, prefix = ""): string[] {
      if (typeof obj === "string") {
        expect(obj.trim()).not.toBe("");
        return [prefix];
      }
      return Object.entries(obj as object).flatMap(([k, v]) => paths(v, prefix + "." + k)).sort();
    }
    for (const pack of [strings, context.window.MEGAMAN_LEVELS]) {
      expect(JSON.stringify(pack.en)).not.toMatch(/\p{Script=Arabic}/u);
      for (const lang of ["fa", "ar"]) {
        expect(paths(pack[lang])).toEqual(paths(pack.en));
      }
    }
    for (const key of keys) expect(strings.en[key], key).toBeTruthy();
  });
});

it("uses content revisions for every landing script, stylesheet and both manifest consumers", () => {
  const refs = [...html.matchAll(/(?:src|href|data-manifest)="\.\/([\w-]+\.(?:css|json|js))([^"]*)"/g)];
  expect(refs.map(([, name]) => name).sort()).toEqual([
    "content-levels.js", "landing.css", "landing.js", "release-manifest.json", "release-translations.js", "release-ui.js",
  ]);
  for (const [, name, query] of refs) {
    const content = fs.readFileSync(path.join(DOCS_DIR, name), "utf8").replace(/\r\n/g, "\n");
    const hash = createHash("sha256").update(content).digest("hex");
    expect(query, name).toBe("?v=" + hash.slice(0, 16));
  }
  for (const script of [landingJs, releaseUiJs]) {
    expect(script).toContain("fetch(document.documentElement.dataset.manifest)");
  }
});
