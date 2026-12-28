import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { afterEach, describe, expect, it } from "vitest";
import { startSecureWebUiServer } from "../../src/webui/server/index.js";
import { getAppScript } from "../../src/webui/client/app-script.js";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Connections Tab Regression Tests", () => {
  it("GET /api/file excludes self-match and deduplicates semantic neighbors by filePath", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-conn-"));
    tempDirs.push(dir);
    fs.mkdirSync(path.join(dir, ".megaman", "rules"), { recursive: true });

    const targetRel = ".megaman/rules/security-local-ui.md";
    fs.writeFileSync(
      path.join(dir, targetRel),
      [
        "---",
        "title: Local WebUI Security",
        "type: rule",
        "---",
        "# Local WebUI Security",
        "Local WebUI binds to 127.0.0.1 and validates Host and Origin headers.",
        "## Path Traversal Guard",
        "Local WebUI Security ensures only markdown files are served.",
      ].join("\n"),
      "utf8"
    );

    fs.writeFileSync(
      path.join(dir, ".megaman", "rules", "neighbor-one.md"),
      [
        "---",
        "title: Neighbor One",
        "type: rule",
        "---",
        "# Local WebUI Security",
        "Local WebUI Security details for chunk one.",
        "## Second Section",
        "Local WebUI Security details for chunk two.",
      ].join("\n"),
      "utf8"
    );

    fs.writeFileSync(
      path.join(dir, ".megaman", "rules", "neighbor-two.md"),
      [
        "---",
        "title: Neighbor Two",
        "type: rule",
        "---",
        "# Local WebUI",
        "Local WebUI Security overview.",
      ].join("\n"),
      "utf8"
    );

    const server = await startSecureWebUiServer(dir, 0);
    try {
      const res = await fetch(`http://127.0.0.1:${server.port}/api/file?path=${encodeURIComponent(targetRel)}`);
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        neighbors: Array<{ chunk: { filePath: string }; score: number }>;
      };

      const paths = data.neighbors.map((n) => n.chunk.filePath.replace(/\\/g, "/"));
      expect(paths).not.toContain(targetRel);
      expect(new Set(paths).size).toBe(paths.length);
    } finally {
      await server.close();
    }
  });

  it("renderConnections formats object link entries cleanly without [object Object]", () => {
    const script = getAppScript();
    const fnMatch = script.match(/function renderConnections\(links, neighbors\) \{[\s\S]*?\n      \}/);
    expect(fnMatch).not.toBeNull();

    const appended: Array<{ className: string; textContent: string; innerHTML: string }> = [];
    const connEl = {
      innerHTML: "",
      appendChild(el: { className: string; textContent: string; innerHTML: string }) {
        appended.push(el);
      },
    };
    const sandbox = {
      connEl,
      document: {
        createElement() {
          return { className: "", textContent: "", innerHTML: "", onclick: null };
        },
      },
      escHtml: (s: string) => String(s),
      openOrCreate: () => {},
      openFile: () => {},
    };

    vm.runInNewContext(
      `${fnMatch![0]}\nrenderConnections([{ target: "arch.md", alias: "Architecture" }, { target: "notes/todo.md" }, "plain-link"], []);`,
      sandbox
    );

    const connItems = appended.filter((x) => x.className === "conn-item");
    expect(connItems.map((x) => x.textContent)).toEqual([
      "Architecture",
      "notes/todo.md",
      "plain-link",
    ]);
    expect(connItems.some((x) => x.textContent.includes("[object Object]"))).toBe(false);
  });
});
