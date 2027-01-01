import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("README MCP host setup", () => {
  for (const file of ["README.md", "README.en.md", "README.ar.md"]) {
    it(`${file} checks the actual local stdio workspace before onboarding`, () => {
      const text = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
      const setup = text.match(/^### [^\n]*\(Workspace root\)\n([\s\S]*?)(?=^#{2,3} |$(?![\s\S]))/m)?.[1];
      expect(setup).toBeDefined();
      expect(setup).toContain("get_project_status");
      expect(setup).toContain("cwd");
      expect(setup).toContain("stdio");
      expect(text.indexOf("(Workspace root)")).toBeLessThan(text.indexOf("```text"));
    });
    it(`${file} documents the local stdio status activity file and Git visibility`, () => {
      const text = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
      const setup = text.match(/^### [^\n]*\(Workspace root\)\n([\s\S]*?)(?=^#{2,3} |$(?![\s\S]))/m)?.[1];
      expect(setup).toBeDefined();
      expect(setup).toContain("get_project_status");
      expect(setup).toContain(".megaman/activity.jsonl");
      expect(setup).toContain("git status --short");
    });
    it(`${file} documents a pinned, audited consumer install before quick start`, () => {
      const text = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
      const setup = text.match(/^### [^\n]*\(Verified install\)\n([\s\S]*?)(?=^#{2,3} |$(?![\s\S]))/m)?.[1];
      expect(setup).toBeDefined();
      expect(setup).toContain("npm pkg set private=true --json");
      expect(setup).toContain("npm install --ignore-scripts --save-exact --audit=false --fund=false --registry=https://registry.npmjs.org @amirreza4710/megaman-mcp@0.3.1");
      expect(setup).toContain("npm audit signatures --registry=https://registry.npmjs.org");
      expect(setup).toContain("npm audit --omit=dev --registry=https://registry.npmjs.org");
      expect(setup).toContain("package-lock.json");
      expect(setup).toContain("npm ci --ignore-scripts --registry=https://registry.npmjs.org");
      expect(setup).toContain("node_modules/@amirreza4710/megaman-mcp/package.json");
      expect(setup).toContain("node_modules/@amirreza4710/megaman-mcp/dist/index.js");
      expect(setup).toContain("get_project_status");
      expect(setup).toContain("cwd");
      expect(setup).toContain("https://docs.npmjs.com/viewing-package-provenance/");
      expect(text.indexOf("(Verified install)")).toBeLessThan(text.indexOf("```text"));
    });
    it(`${file} distinguishes the optional floating pre-commit hook from audited local execution`, () => {
      const text = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
      const setup = text.match(/^### [^\n]*\(Verified install\)\n([\s\S]*?)(?=^#{2,3} |$(?![\s\S]))/m)?.[1];
      expect(setup).toBeDefined();
      expect(setup).toContain("--install-pre-commit-hook");
      expect(setup).toContain("npx -y @amirreza4710/megaman-mcp doctor --pre-commit");
      expect(setup).toContain("node_modules/@amirreza4710/megaman-mcp/dist/cli.js");
      expect(setup).toContain("doctor --pre-commit");
    });
    it(`${file} distinguishes native Copilot setup from the legacy VS Code format`, () => {
      const text = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
      const section = text.match(/^### VS Code[^\n]*\n([\s\S]*?)(?=^#{2,3} |$(?![\s\S]))/m)?.[1];
      expect(section).toBeDefined();
      expect(section).toContain("Chat: Open Customizations");
      expect(section).toContain("Copilot Global");
      expect(section).toContain("get_project_status");
      expect(section).toContain("https://code.visualstudio.com/docs/agents/reference/mcp-configuration");
      expect(section).toContain(".vscode/mcp.json");
      const example = section!.match(/```json\n([\s\S]*?)\n```/)?.[1];
      expect(example).toBeDefined();
      expect(JSON.parse(example!)).toEqual({
        servers: { megaman: { type: "stdio", command: "npx", args: ["-y", "@amirreza4710/megaman-mcp"] } },
      });
      expect(text).not.toContain("Claude Desktop / Cursor / VS Code");
    });
  }
});
