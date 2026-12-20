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

const identity = { name: pkg.name ?? "megaman-mcp", version: pkg.version ?? "0.0.0" };

if (process.argv.includes("--http")) {
  try {
    const { startHttpServer, httpOptionsFromEnv } = await import("./mcp/http-server.js");
    const http = await startHttpServer(httpOptionsFromEnv(identity));
    const shutdown = () => {
      http.close();
      http.closeAllConnections();
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch {
    logger.error("HTTP startup failed: check MEGAMAN_HTTP_ACCESS, MEGAMAN_HTTP_PORT, MEGAMAN_HTTP_DOCS_DIR and MEGAMAN_HTTP_DOCS");
    process.exitCode = 1;
  }
} else {
  const server = new McpServer(identity);
  registerTools(server);
  await server.connect(new StdioServerTransport());
  logger.info("megaman-mcp started");
}
