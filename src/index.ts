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

const authenticated = process.env.MEGAMAN_TRANSPORT === "http";
const snapshot = process.argv.includes("--http");

async function startRemote() {
  if (authenticated) {
    if (snapshot) throw new Error("Conflicting transport options");
    const { startAuthenticatedHttp } = await import("./mcp/authenticated-http.js");
    return startAuthenticatedHttp(identity);
  }
  const { startHttpServer, httpOptionsFromEnv } = await import("./mcp/http-server.js");
  return startHttpServer(httpOptionsFromEnv(identity));
}

if (authenticated || snapshot) {
  try {
    const http = await startRemote();
    const shutdown = () => {
      http.close();
      http.closeAllConnections();
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch {
    logger.error("HTTP startup failed. Check transport settings and host secrets.");
    process.exitCode = 1;
  }
} else {
  const server = new McpServer(identity);
  registerTools(server);
  await server.connect(new StdioServerTransport());
  logger.info("megaman-mcp started");
}
