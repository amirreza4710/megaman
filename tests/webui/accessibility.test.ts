import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { getAppScript } from "../../src/webui/client/app-script.js";
import { getGraphScript } from "../../src/webui/client/graph-script.js";
import { getMarkdownScript } from "../../src/webui/client/markdown-script.js";
import { renderWebUiHtml } from "../../src/webui/client/render-html.js";
import { getWebUiStyles } from "../../src/webui/client/styles.js";

interface MockElement {
  tagName: string;
  id: string;
  type?: string;
  className: string;
  textContent: string;
  innerHTML: string;
  hidden: boolean;
  dataset: Record<string, string>;
  attrs: Map<string, string>;
  children: MockElement[];
  onclick: ((ev?: unknown) => unknown) | null;
  classList: {
    add: (cls: string) => void;
    remove: (cls: string) => void;
    toggle: (cls: string, force?: boolean) => void;
    contains: (cls: string) => boolean;
  };
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  appendChild: (child: MockElement) => MockElement;
  addEventListener: (type: string, fn: (ev: unknown) => void) => void;
  listeners: Map<string, Array<(ev: unknown) => void>>;
}

function createMockElement(tagName: string, id = ""): MockElement {
  const attrs = new Map<string, string>();
  const children: MockElement[] = [];
  const listeners = new Map<string, Array<(ev: unknown) => void>>();
  const el: MockElement = {
    tagName: tagName.toUpperCase(),
    id,
    className: "",
    textContent: "",
    innerHTML: "",
    hidden: false,
    dataset: {},
    attrs,
    children,
    onclick: null,
    listeners,
    classList: {
      add(cls: string) {
        const set = new Set(el.className.split(/\s+/).filter(Boolean));
        set.add(cls);
        el.className = Array.from(set).join(" ");
      },
      remove(cls: string) {
        const set = new Set(el.className.split(/\s+/).filter(Boolean));
        set.delete(cls);
        el.className = Array.from(set).join(" ");
      },
      toggle(cls: string, force?: boolean) {
        const set = new Set(el.className.split(/\s+/).filter(Boolean));
        const shouldHave = force !== undefined ? force : !set.has(cls);
        if (shouldHave) set.add(cls);
        else set.delete(cls);
        el.className = Array.from(set).join(" ");
      },
      contains(cls: string) {
        return el.className.split(/\s+/).filter(Boolean).includes(cls);
      },
    },
    setAttribute(name: string, value: string) {
      attrs.set(name, String(value));
    },
    getAttribute(name: string) {
      return attrs.get(name) ?? null;
    },
    appendChild(child: MockElement) {
      children.push(child);
      return child;
    },
    addEventListener(type: string, fn: (ev: unknown) => void) {
      const list = listeners.get(type) ?? [];
      list.push(fn);
      listeners.set(type, list);
    },
  };
  return el;
}

describe("WebUI Keyboard & Graph Accessibility", () => {
  it("renders #stat-conflicts, graph canvas ARIA, pan/zoom controls, and Node List panel in HTML", () => {
    const html = renderWebUiHtml();

    expect(html).toContain('<button id="stat-conflicts" type="button" class="stat-pill clickable"');
    expect(html).not.toContain('<span id="stat-conflicts"');

    expect(html).toContain('<canvas id="graph-canvas" role="img" aria-label="2D Knowledge Graph (Global mode, 0 nodes, 0 edges)"></canvas>');

    expect(html).toContain('<button id="graph-node-list-toggle" type="button" class="btn btn-sm" aria-expanded="false" aria-controls="graph-node-list">Node List</button>');
    expect(html).toContain('<div id="graph-node-list" class="graph-node-list" hidden role="region" aria-label="Graph Node List"></div>');

    for (const [id, label] of [
      ["graph-pan-left", "Pan Left"],
      ["graph-pan-right", "Pan Right"],
      ["graph-pan-up", "Pan Up"],
      ["graph-pan-down", "Pan Down"],
      ["graph-zoom-in", "Zoom In"],
      ["graph-zoom-out", "Zoom Out"],
      ["graph-fit-btn", "Fit View"],
    ]) {
      expect(html).toContain(`id="${id}" type="button"`);
      expect(html).toContain(`aria-label="${label}"`);
    }
  });

  it("renders [[target]] and ghost wikilinks as semantic <button type=\"button\"> elements", () => {
    const sandbox: { window: Record<string, unknown> } = {
      window: {
        megamanNoteExists: (target: string) => target === "existing-note",
      },
    };
    vm.runInNewContext(getMarkdownScript(), sandbox);
    const render = sandbox.window.megamanRenderMarkdown as (md: string) => string;

    const html = render("See [[existing-note|Existing Note]] and [[missing-note|Missing Note]].");
    expect(html).toContain('<button type="button" class="wikilink" data-wikilink="existing-note">Existing Note</button>');
    expect(html).toContain('<button type="button" class="wikilink wikilink-ghost" data-wikilink="missing-note" aria-label="Create note Missing Note">+ Missing Note</button>');
    expect(html).not.toContain('<span class="wikilink"');
  });

  it("renders explorer categories and tree items as buttons with aria-expanded, aria-controls, and aria-current", () => {
    const script = getAppScript();
    const fnMatch = script.match(/function renderTree\(\) \{[\s\S]*?\n      \}/);
    expect(fnMatch).not.toBeNull();

    const treeEl = createMockElement("div", "file-tree");
    const opened: string[] = [];
    const sandbox = {
      treeEl,
      files: [
        { path: "rules/net.md", title: "Network Rule", type: "rule" },
        { path: "docs/guide.md", title: "User Guide", type: "doc" },
      ],
      currentPath: "rules/net.md",
      collapsedCats: new Set<string>(),
      CAT_META: [
        { name: "Rules", color: "#a78bfa" },
        { name: "Core & Docs", color: "#60a5fa" },
      ],
      categorizeFile: (f: { type: string }) => (f.type === "rule" ? "Rules" : "Core & Docs"),
      cleanTitle: (s: string) => s,
      escHtml: (s: string) => s,
      openFile: (p: string) => opened.push(p),
      document: { createElement: (tag: string) => createMockElement(tag) },
    };

    vm.runInNewContext(`${fnMatch![0]}\nrenderTree();`, sandbox);

    expect(treeEl.children).toHaveLength(2);
    const rulesGroup = treeEl.children[0];
    const hdr = rulesGroup.children[0];
    const list = rulesGroup.children[1];

    expect(hdr.tagName).toBe("BUTTON");
    expect(hdr.type).toBe("button");
    expect(hdr.getAttribute("aria-expanded")).toBe("true");
    expect(hdr.getAttribute("aria-controls")).toBe(list.id);
    expect(list.id).toBe("cat-items-rules");

    // Toggle category updates aria-expanded
    hdr.onclick?.();
    expect(hdr.getAttribute("aria-expanded")).toBe("false");
    expect(rulesGroup.classList.contains("collapsed")).toBe(true);
    hdr.onclick?.();
    expect(hdr.getAttribute("aria-expanded")).toBe("true");

    // Active tree item has semantic button + aria-current="page"
    const activeItem = list.children[0];
    expect(activeItem.tagName).toBe("BUTTON");
    expect(activeItem.type).toBe("button");
    expect(activeItem.getAttribute("aria-current")).toBe("page");
    activeItem.onclick?.();
    expect(opened).toEqual(["rules/net.md"]);

    // Inactive item does not have aria-current
    const inactiveItem = treeEl.children[1].children[1].children[0];
    expect(inactiveItem.tagName).toBe("BUTTON");
    expect(inactiveItem.getAttribute("aria-current")).toBeNull();
  });

  it("renders connections without innerHTML += so outbound link handlers remain attached", () => {
    const script = getAppScript();
    expect(script).not.toContain("connEl.innerHTML +=");

    const fnMatch = script.match(/function renderConnections\(links, neighbors\) \{[\s\S]*?\n      \}/);
    expect(fnMatch).not.toBeNull();

    const connEl = createMockElement("div", "connections-list");
    const openOrCreate = vi.fn();
    const openFile = vi.fn();
    const sandbox = {
      connEl,
      document: { createElement: (tag: string) => createMockElement(tag) },
      escHtml: (s: string) => s,
      openOrCreate,
      openFile,
    };

    vm.runInNewContext(
      `${fnMatch![0]}\nrenderConnections([{ target: "arch.md", alias: "Architecture" }], [{ chunk: { filePath: "docs/a.md", heading: "Intro" }, score: 0.91 }]);`,
      sandbox,
    );

    const buttons = connEl.children.filter((el) => el.tagName === "BUTTON");
    expect(buttons).toHaveLength(2);
    expect(buttons[0].type).toBe("button");
    expect(buttons[0].className).toBe("conn-item");
    expect(buttons[1].type).toBe("button");
    expect(buttons[1].className).toBe("conn-item");

    buttons[0].onclick?.();
    expect(openOrCreate).toHaveBeenCalledWith("arch.md", "Architecture");

    buttons[1].onclick?.();
    expect(openFile).toHaveBeenCalledWith("docs/a.md");
  });

  it("renders search results and conflict alerts as semantic buttons and calls e.preventDefault() on wikilink clicks", () => {
    const script = getAppScript();
    expect(script).toMatch(/previewEl\.addEventListener\("click",[\s\S]*?e\.preventDefault\(\);/);
    expect(script).toMatch(/runSearch[\s\S]*?document\.createElement\("button"\)[\s\S]*?btn\.type = "button";[\s\S]*?btn\.className = "search-item"/);
    expect(script).toMatch(/loadConflicts[\s\S]*?document\.createElement\("button"\)[\s\S]*?btn\.type = "button";[\s\S]*?btn\.className = "conn-item"/);
  });

  it("wires graph canvas dynamic aria-label, directional pan buttons, and Node List toggle/activation", async () => {
    const elements = new Map<string, MockElement>();
    for (const id of [
      "graph-canvas",
      "graph-node-list-toggle",
      "graph-node-list",
      "graph-pan-left",
      "graph-pan-right",
      "graph-pan-up",
      "graph-pan-down",
      "graph-zoom-in",
      "graph-zoom-out",
      "graph-fit-btn",
    ]) {
      const el = createMockElement(id === "graph-canvas" ? "canvas" : id === "graph-node-list" ? "div" : "button", id);
      if (id === "graph-node-list") el.hidden = true;
      elements.set(id, el);
    }

    const canvas = elements.get("graph-canvas")! as MockElement & {
      width: number;
      height: number;
      style: Record<string, string>;
      parentElement: { getBoundingClientRect: () => { width: number; height: number } };
      getContext: () => Record<string, unknown>;
    };
    canvas.width = 400;
    canvas.height = 300;
    canvas.style = {};
    canvas.parentElement = { getBoundingClientRect: () => ({ width: 400, height: 340 }) };
    canvas.getContext = () => ({
      setTransform: () => {},
      clearRect: () => {},
      save: () => {},
      restore: () => {},
      translate: () => {},
      scale: () => {},
      beginPath: () => {},
      arc: () => {},
      fill: () => {},
      stroke: () => {},
      moveTo: () => {},
      lineTo: () => {},
      closePath: () => {},
      setLineDash: () => {},
      fillRect: () => {},
      fillText: () => {},
      measureText: () => ({ width: 40 }),
    });

    const openFile = vi.fn();
    const openOrCreate = vi.fn();
    const windowObj: Record<string, unknown> = {
      devicePixelRatio: 1,
      addEventListener: () => {},
      megamanOpenFile: openFile,
      megamanOpenOrCreate: openOrCreate,
      megamanResolveNodePath: (id: string) => (id === "net" ? ".megaman/rules/net.md" : ""),
    };

    const sandbox = {
      window: windowObj,
      document: {
        getElementById: (id: string) => elements.get(id) ?? null,
        querySelectorAll: () => [],
        createElement: (tag: string) => createMockElement(tag),
      },
      requestAnimationFrame: () => 0,
      fetch: vi.fn(async () => ({
        json: async () => ({
          nodes: [
            { id: "net", title: "Network Rule", type: "rule", priority: "critical", ghost: false, degree: 1 },
            { id: "ghost-node", title: "Ghost Note", type: "doc", priority: "low", ghost: true, degree: 1 },
          ],
          edges: [{ source: "net", target: "ghost-node", kind: "wikilink" }],
        }),
      })),
    };

    vm.runInNewContext(getGraphScript(), sandbox);
    await new Promise((r) => setTimeout(r, 0));

    // Dynamic canvas aria-label
    expect(canvas.getAttribute("aria-label")).toBe("2D Knowledge Graph (Global mode, 2 nodes, 1 edges)");

    // Node List toggle
    const toggleBtn = elements.get("graph-node-list-toggle")!;
    const listEl = elements.get("graph-node-list")!;
    expect(listEl.hidden).toBe(true);
    toggleBtn.onclick?.();
    expect(listEl.hidden).toBe(false);
    expect(toggleBtn.getAttribute("aria-expanded")).toBe("true");
    toggleBtn.onclick?.();
    expect(listEl.hidden).toBe(true);
    expect(toggleBtn.getAttribute("aria-expanded")).toBe("false");

    // Node List items render as semantic buttons and open/create on click
    const nodeButtons = listEl.children.filter((c) => c.tagName === "BUTTON");
    expect(nodeButtons).toHaveLength(2);
    expect(nodeButtons[0].type).toBe("button");
    expect(nodeButtons[1].type).toBe("button");

    await nodeButtons[0].onclick?.();
    expect(openFile).toHaveBeenCalledWith(".megaman/rules/net.md");

    await nodeButtons[1].onclick?.();
    expect(openOrCreate).toHaveBeenCalledWith("ghost-node.md", "Ghost Note");

    // Directional pan buttons have click handlers attached
    expect(typeof elements.get("graph-pan-left")!.onclick).toBe("function");
    expect(typeof elements.get("graph-pan-right")!.onclick).toBe("function");
    expect(typeof elements.get("graph-pan-up")!.onclick).toBe("function");
    expect(typeof elements.get("graph-pan-down")!.onclick).toBe("function");
  });

  it("includes button resets and high-contrast :focus-visible styling in styles.ts", () => {
    const css = getWebUiStyles();
    expect(css).toContain(":focus-visible");
    expect(css).toContain("outline: 2px solid var(--accent)");
    expect(css).toContain("outline-offset: 2px");
    expect(css).toContain("width: 100%; background: transparent;");
    expect(css).toContain(".graph-node-list");
  });
});
