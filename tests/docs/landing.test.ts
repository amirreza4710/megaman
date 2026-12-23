import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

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
    expect(html).toContain("<title id=\"arch-svg-title\">");
    expect(html).toContain("<desc id=\"arch-svg-desc\">");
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
    expect(html).toContain(`npm (${vTag})`);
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
});
