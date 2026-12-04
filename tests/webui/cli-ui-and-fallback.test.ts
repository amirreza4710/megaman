import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startSecureWebUiServer } from "../../src/webui/server/index.js";

describe("WebUI CLI & Port Fallback", () => {
  const tempDirs: string[] = [];

  function makeTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "megaman-webui-fallback-"));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("spawns `node dist/cli.js ui --port 0`, stays alive, serves GET / and GET /api/health, and terminates cleanly", async () => {
    const cliPath = path.resolve("dist/cli.js");
    const child = spawn(process.execPath, [cliPath, "ui", "--port", "0"], {
      cwd: makeTempDir(),
      stdio: ["ignore", "pipe", "pipe"],
    });

    try {
      const actualPort = await new Promise<number>((resolve, reject) => {
        let stdout = "";
        let stderr = "";
        const timeout = setTimeout(() => {
          reject(new Error(`Timed out waiting for WebUI startup. stdout=${stdout} stderr=${stderr}`));
        }, 10000);

        child.stdout.on("data", (chunk: Buffer) => {
          stdout += chunk.toString("utf8");
          const match = stdout.match(/http:\/\/127\.0\.0\.1:(\d+)/);
          if (match) {
            clearTimeout(timeout);
            resolve(Number(match[1]));
          }
        });

        child.stderr.on("data", (chunk: Buffer) => {
          stderr += chunk.toString("utf8");
        });

        child.once("exit", (code, signal) => {
          clearTimeout(timeout);
          reject(new Error(`CLI exited prematurely with code=${code} signal=${signal}. stdout=${stdout} stderr=${stderr}`));
        });
      });

      expect(actualPort).toBeGreaterThan(0);

      const rootRes = await fetch(`http://127.0.0.1:${actualPort}/`);
      expect(rootRes.status).toBe(200);

      const healthRes = await fetch(`http://127.0.0.1:${actualPort}/api/health`);
      expect(healthRes.status).toBe(200);
      const healthJson = (await healthRes.json()) as { status: string };
      expect(healthJson.status).toBe("ok");
    } finally {
      child.kill();
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null || child.signalCode !== null) {
          resolve();
          return;
        }
        child.once("exit", () => resolve());
      });
    }
  });

  it("falls back cleanly on EADDRINUSE and validates Host/Origin against the fallback port", async () => {
    const blocker = http.createServer();
    await new Promise<void>((resolve) => blocker.listen(0, "127.0.0.1", () => resolve()));
    const occupiedPort = (blocker.address() as { port: number }).port;

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dir = makeTempDir();
    const srv = await startSecureWebUiServer(dir, occupiedPort);

    try {
      expect(srv.port).not.toBe(occupiedPort);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(`Port ${occupiedPort} unavailable (EADDRINUSE). Switched to http://127.0.0.1:${srv.port}`),
      );

      const healthRes = await fetch(`http://127.0.0.1:${srv.port}/api/health`);
      expect(healthRes.status).toBe(200);

      const reindexRes = await fetch(`http://127.0.0.1:${srv.port}/api/reindex`, {
        method: "POST",
        headers: {
          Origin: `http://127.0.0.1:${srv.port}`,
        },
      });
      expect(reindexRes.status).toBe(200);
    } finally {
      await srv.close();
      await new Promise<void>((resolve) => blocker.close(() => resolve()));
    }
  });

  it("falls back cleanly on EACCES and validates Host/Origin against the fallback port", async () => {
    const origListen = http.Server.prototype.listen;
    let firstAttempt = true;
    vi.spyOn(http.Server.prototype, "listen").mockImplementation(function (this: http.Server, ...args: unknown[]) {
      if (firstAttempt) {
        firstAttempt = false;
        const err = Object.assign(new Error("listen EACCES: permission denied"), { code: "EACCES" });
        queueMicrotask(() => {
          this.emit("error", err);
        });
        return this;
      }
      return origListen.apply(this, args as Parameters<typeof origListen>);
    });

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dir = makeTempDir();
    const srv = await startSecureWebUiServer(dir, 4710);

    try {
      expect(srv.port).not.toBe(4710);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(`Port 4710 unavailable (EACCES). Switched to http://127.0.0.1:${srv.port}`),
      );

      const healthRes = await fetch(`http://127.0.0.1:${srv.port}/api/health`);
      expect(healthRes.status).toBe(200);

      const reindexRes = await fetch(`http://127.0.0.1:${srv.port}/api/reindex`, {
        method: "POST",
        headers: {
          Origin: `http://127.0.0.1:${srv.port}`,
        },
      });
      expect(reindexRes.status).toBe(200);
    } finally {
      await srv.close();
    }
  });
});
