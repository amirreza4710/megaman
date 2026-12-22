import { symlinkSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, it, expect } from "vitest";
import { isSecretFile, assertNotSecret } from "../../src/security/secretBlocker.js";
import { SecurityError } from "../../src/security/errors.js";
import { redact } from "../../src/security/logger.js";
import { registerTools, resolveDocPath } from "../../src/tools/index.js";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("Secrets (AC-05..07)", () => {
  it("AC-05 blocks .env", () => {
    expect(isSecretFile(".env")).toBe(true);
    expect(() => assertNotSecret(".env")).toThrowError(/E_SECRET_BLOCKED/);
  });
  it("AC-06 blocks *.pem and *.key", () => {
    expect(isSecretFile("server.pem")).toBe(true);
    expect(isSecretFile("id_rsa.key")).toBe(true);
    expect(() => assertNotSecret("server.pem")).toThrowError(/E_SECRET_BLOCKED/);
  });
  it("AC-07 redacts tokens in logs", () => {
    // Construct synthetic inputs only at runtime. No token-shaped literals in source.
    const github = "ghp_" + "a1".repeat(12);
    const apiKey = "sk-" + "b2".repeat(10);
    expect(redact(`Bearer ${github}`)).toBe("Bearer [REDACTED]");
    expect(redact("Bearer " + "x".repeat(24))).toBe("[REDACTED]");
    expect(redact(`token=${github}`)).toBe("token=[REDACTED]");
    expect(redact(`key=${apiKey}`)).toBe("key=[REDACTED]");
  });

  it("blocks whitelisted doc symlink pointing to .env inside workspace with E_SECRET_BLOCKED", async () => {
    const workspace = await mkdtemp(path.join(os.tmpdir(), "megaman-secret-symlink-"));
    tempDirs.push(workspace);
    const envFile = path.join(workspace, ".env");
    await writeFile(envFile, "API_SECRET=CANARY_ENV_SECRET_5512\n", "utf8");
    symlinkSync(envFile, path.join(workspace, "BOOT.md"), "file");

    expect(() => resolveDocPath("BOOT.md", workspace)).toThrowError(SecurityError);
    try {
      resolveDocPath("BOOT.md", workspace);
    } catch (err) {
      expect((err as SecurityError).code).toBe("E_SECRET_BLOCKED");
      expect((err as SecurityError).message).not.toContain(workspace);
    }

    const originalCwd = process.cwd();
    process.chdir(workspace);
    const server = new McpServer({ name: "test-megaman", version: "0.2.6" });
    registerTools(server);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "1.0.0" });
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const response = await client.callTool({
        name: "read_megaman_doc",
        arguments: { docName: "BOOT.md" },
      });
      const text = (response.content[0] as { type: "text"; text: string }).text;
      expect(response.isError).toBe(true);
      expect(text).not.toContain("CANARY_ENV_SECRET_5512");
      expect(text).not.toContain(workspace);
      expect(JSON.parse(text).error.code).toBe("E_SECRET_BLOCKED");
    } finally {
      await Promise.all([client.close(), server.close()]);
      process.chdir(originalCwd);
    }
  });

  it("blocks whitelisted doc symlink pointing to key file inside workspace with E_SECRET_BLOCKED", async () => {
    const workspace = await mkdtemp(path.join(os.tmpdir(), "megaman-key-symlink-"));
    tempDirs.push(workspace);
    await mkdir(path.join(workspace, "certs"), { recursive: true });
    const keyFile = path.join(workspace, "certs", "server.key");
    await writeFile(keyFile, "PRIVATE_KEY_CANARY_9090\n", "utf8");
    symlinkSync(keyFile, path.join(workspace, "README.md"), "file");

    try {
      resolveDocPath("README.md", workspace);
      expect.unreachable("Expected SecurityError");
    } catch (err) {
      expect(err).toBeInstanceOf(SecurityError);
      expect((err as SecurityError).code).toBe("E_SECRET_BLOCKED");
      expect((err as SecurityError).message).not.toContain(workspace);
    }
  });
});
