import { describe, expect, it } from "vitest";
import vm from "node:vm";
import { getAppScript } from "../../src/webui/client/app-script.js";

function loadClientHelpers() {
  const script = getAppScript().replace(
    /\}\)\(\);\s*$/,
    "globalThis.__helpers = { parseFrontmatter, renderPropertiesBar, renderMarkdown, cleanTitle }; })();"
  );
  const sandbox: Record<string, unknown> = {
    files: [],
    currentPath: null,
    collapsedCats: new Set(),
    document: {
      querySelectorAll: () => [],
      getElementById: () => ({
        addEventListener: () => {},
        classList: { toggle: () => {}, add: () => {}, remove: () => {} },
        style: {},
      }),
    },
    window: {
      addEventListener: () => {},
    },
    fetch: async () => ({ json: async () => ({ files: [] }) }),
    EventSource: function () { return { addEventListener: () => {} }; },
  };
  vm.runInNewContext(script, sandbox);
  return sandbox.__helpers as {
    parseFrontmatter: (md: string) => { props: Record<string, string>; body: string };
    renderPropertiesBar: (props: Record<string, string>) => string;
    renderMarkdown: (md: string) => string;
    cleanTitle: (raw: string) => string;
  };
}

describe("WebUI client frontmatter & title helpers", () => {
  it("strips UTF-8 BOM and parses Windows CRLF frontmatter into properties", () => {
    const { parseFrontmatter, renderMarkdown } = loadClientHelpers();
    const md =
      "\uFEFF---\r\n" +
      "id: test-doc\r\n" +
      "type: rule\r\n" +
      "priority: critical\r\n" +
      "status: active\r\n" +
      "updated: 2026-12-04\r\n" +
      "---\r\n" +
      "# Heading\r\n" +
      "Body line";

    const parsed = parseFrontmatter(md);
    expect(parsed.props.type).toBe("rule");
    expect(parsed.props.priority).toBe("critical");
    expect(parsed.props.status).toBe("active");
    expect(parsed.props.updated).toBe("2026-12-04");
    expect(parsed.body).toBe("# Heading\nBody line");

    const html = renderMarkdown(md);
    expect(html).toContain('class="props-card"');
    expect(html).toContain('class="prop-chip prop-critical"');
    expect(html).toContain("updated:");
    expect(html).toContain("<h1>Heading</h1>");
    expect(html).not.toContain("id: test-doc");
  });

  it("unescapes Markdown backslash escapes in sidebar titles", () => {
    const { cleanTitle } = loadClientHelpers();
    expect(cleanTitle("ISLAND\\_TEMPLATE.md")).toBe("ISLAND_TEMPLATE.md");
    expect(cleanTitle("\\*Important\\* \\_Doc\\_")).toBe("*Important* _Doc_");
  });
});
