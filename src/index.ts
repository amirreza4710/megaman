#!/usr/bin/env node
// src/index.ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools } from "./tools/index.js";
import { logger } from "./security/logger.js";

const pkgPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { name?: string; version?: string };

const server = new McpServer({
  name: pkg.name ?? "megaman-mcp",
  version: pkg.version ?? "0.1.6",
});
registerTools(server);

await server.connect(new StdioServerTransport());
logger.info("megaman-mcp started");
