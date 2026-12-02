#!/usr/bin/env node
// src/index.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools } from "./tools/index.js";
import { logger } from "./security/logger.js";

const server = new McpServer({ name: "megaman-mcp", version: "0.1.0" });
registerTools(server);

await server.connect(new StdioServerTransport());
logger.info("megaman-mcp started");
