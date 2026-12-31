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
