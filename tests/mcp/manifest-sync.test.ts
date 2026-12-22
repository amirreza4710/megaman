import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { registerTools } from "../../src/tools/index.js";

describe("MCP Manifest & Runtime Tools Sync", () => {
  it("exposes all 11 tools in tools/list matching mcp-manifest.json 1-to-1", async () => {
    const manifestPath = path.resolve(process.cwd(), "mcp-manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      tools: Array<{ name: string; requires_approval: boolean }>;
    };
    const manifestNames = manifest.tools.map((t) => t.name).sort();
    expect(manifest.tools.find((t) => t.name === "sync_megaman_branch")?.requires_approval).toBe(true);

    const server = new McpServer({ name: "test-megaman", version: "0.2.1" });
    registerTools(server);

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "1.0.0" });

    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);

    const { tools } = await client.listTools();
    const runtimeNames = tools.map((t) => t.name).sort();

    expect(runtimeNames).toEqual(manifestNames);
    expect(runtimeNames).toHaveLength(11);

    await Promise.all([client.close(), server.close()]);
  });
});
