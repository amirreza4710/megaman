import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { getMarkdownScript } from "../../src/webui/client/markdown-script.js";

function createRenderer(): (md: string) => string {
  const sandbox: { window: Record<string, unknown> } = { window: {} };
  vm.runInNewContext(getMarkdownScript(), sandbox);
  return sandbox.window.megamanRenderMarkdown as (md: string) => string;
}

describe("WebUI client Markdown preview renderer", () => {
  const render = createRenderer();

  it("renders GFM tables into responsive table-wrap with thead and tbody", () => {
    const md = [
      "| Tool | **Purpose** |",
      "| --- | :--- |",
      "| `rag_search` | Semantic *search* |",
    ].join("\n");

    const html = render(md);
    expect(html).toContain('<div class="table-wrap"><table>');
    expect(html).toContain("<thead><tr><th>Tool</th><th><strong>Purpose</strong></th></tr></thead>");
    expect(html).toContain("<tbody><tr><td><code>rag_search</code></td><td>Semantic <em>search</em></td></tr></tbody>");
    expect(html).not.toContain("| Tool |");
    expect(html).not.toContain("| --- |");
  });

  it("renders standard links safely and blocks dangerous protocols", () => {
    const md = [
      "Read [`SECURITY.md`](SECURITY.md) and [MIT](LICENSE) and [`sync-megaman.ps1`](sync-megaman.ps1).",
      "Visit [site](https://amirreza4710.github.io/megaman/).",
      "Bad [xss](javascript:alert(1)) and [data](data:text/html,<script>alert(1)</script>).",
    ].join("\n");

    const html = render(md);
    expect(html).toContain('data-wikilink="SECURITY.md"');
    expect(html).toContain("<code>SECURITY.md</code>");
    expect(html).toContain('class="file-badge" title="LICENSE">MIT</span>');
    expect(html).toContain('class="file-badge" title="sync-megaman.ps1"><code>sync-megaman.ps1</code></span>');
    expect(html).toContain('href="https://amirreza4710.github.io/megaman/"');
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).not.toContain("](");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("data:text/html");
    expect(html).not.toContain("<script>");
  });

  it("renders RTL Arabic/Persian blockquotes with bold and italic formatting", () => {
    const md = [
      "> **مهم:** هذا نص عربي تجريبي مع *تأكيد*.",
      "> سطر دوم نقل‌قول فارسی",
    ].join("\n");

    const html = render(md);
    expect(html).toContain('<blockquote dir="auto">');
    expect(html).toContain("<strong>مهم:</strong>");
    expect(html).toContain("<em>تأكيد</em>");
    expect(html).toContain("<br>");
    expect(html).not.toContain("**");
    expect(html).not.toContain("&gt; **مهم");
  });

  it("strips raw HTML layout wrapper tags without breaking XSS protection", () => {
    const md = [
      '<div align="center">',
      '<p align="center">',
      "# Megaman",
      "</p>",
      "</div>",
      "<script>alert(1)</script>",
      "<img src=x onerror=alert(1)>",
    ].join("\n");

    const html = render(md);
    expect(html).toContain("<h1>Megaman</h1>");
    expect(html).not.toContain('<div align="center">');
    expect(html).not.toContain('<p align="center">');
    expect(html).not.toContain("&lt;div");
    expect(html).not.toContain("&lt;/div&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("keeps literal badge placeholders out of generated tag attributes", () => {
    const html = render('<img alt="synthetic" />\n[Example](https://example.invalid/@@BADGE_0@@)\n[[note@@BADGE_0@@|label]]\n@@MM_BADGE_0_0@@');
    expect(html).toContain('<span class="md-badge">synthetic</span>');
    expect(html).toContain('href="https://example.invalid/@@BADGE_0@@"');
    expect(html).toContain('data-wikilink="note@@BADGE_0@@"');
    expect(html).not.toContain('href="https://example.invalid/<');
    expect(html).toContain("@@MM_BADGE_0_0@@");
  });

  it("does not restore badge markup in attributes or fenced code", () => {
    const html = render('[Example](https://example.invalid/<img alt="synthetic"/>)\n\n```\n<img alt="code" />\n```');
    expect(html).not.toMatch(/(?:href|title|data-wikilink)="[^"]*</);
    expect(html).toContain('&lt;img alt=&quot;code&quot; /&gt;');
    expect(html).not.toContain('<span class="md-badge">code</span>');
  });

  it("renders multiline GitHub README HTML badges as zero-CDN .md-badge pills", () => {
    const md = [
      '<a href="https://github.com/amirreza4710/megaman/actions/workflows/ci.yml">',
      '  <img src="https://img.shields.io/github/actions/workflow/status/amirreza4710/megaman/ci.yml?branch=main"',
      '       alt="CI Status" />',
      "</a>",
      '<img src="https://img.shields.io/badge/Zero-CDN-blue" alt="Zero CDN" />',
      '<a href="javascript:alert(1)"><img src="https://img.shields.io/badge/xss-bad-red" alt="Blocked XSS" /></a>',
    ].join("\n");

    const html = render(md);
    expect(html).toContain(
      '<a class="md-badge" href="https://github.com/amirreza4710/megaman/actions/workflows/ci.yml" target="_blank" rel="noopener noreferrer">CI Status</a>'
    );
    expect(html).toContain('<span class="md-badge">Zero CDN</span>');
    expect(html).toContain('<span class="md-badge">Blocked XSS</span>');
    expect(html).not.toContain("<img ");
    expect(html).not.toContain("img.shields.io");
    expect(html).not.toContain("javascript:");
  });
});
