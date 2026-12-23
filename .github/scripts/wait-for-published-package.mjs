import { spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const name = "@amirreza4710/megaman-mcp";
const transient = new Set(["E408", "E429", "E500", "E502", "E503", "E504",
  "EAI_AGAIN", "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "FETCH_ERROR"]);

function run(args, timeout) {
  // The publish job runs on Ubuntu. Bound the entire CLI, including DNS and body reads.
  return spawnSync("npm", args, { encoding: "utf8", timeout, killSignal: "SIGKILL" });
}

export async function waitForPackage(version, destination, {
  execute = run, now = () => performance.now(), pause = sleep,
} = {}) {
  if (!/^\d+\.\d+\.\d+$/.test(version) || !destination) throw new Error("Expected stable version and destination");
  const deadline = now() + 240_000;
  const spec = name + "@" + version;
  let delay = 5000;
  let reason = "not visible";
  let stage = "view";

  while (now() < deadline) {
    const timeout = Math.min(20_000, Math.floor(deadline - now()));
    if (timeout <= 0) break;
    const args = stage === "view" ? ["view", spec, "name", "version"]
      : ["pack", spec, "--ignore-scripts", "--pack-destination", destination];
    const result = execute([...args, "--json", "--registry=https://registry.npmjs.org",
      "--prefer-online", "--fetch-retries=0", "--fetch-timeout=" + timeout], timeout);
    if (result.status === 0) {
      let data;
      try { data = JSON.parse(result.stdout); } catch { throw new Error("Invalid npm JSON"); }
      const meta = stage === "view" ? data : Array.isArray(data) && data.length === 1 && data[0];
      if (meta?.name !== name || meta.version !== version) throw new Error("Unexpected npm package metadata");
      if (stage === "pack") {
        if (now() >= deadline) break;
        return;
      }
      stage = "pack";
      continue;
    }

    // Never log raw npm output. Retry only known propagation or transport failures.
    let code = result.error?.code;
    if (!code) {
      try { code = JSON.parse(result.stdout).error?.code; } catch { /* Some npm errors are stderr only. */ }
      code ??= /^npm (?:error|ERR!) code (\S+)$/m.exec(result.stderr)?.[1];
    }
    if (code === "E404" || code === "ETARGET") reason = "not visible";
    else if (transient.has(code)) reason = "network/registry unavailable";
    else throw new Error("Non-retryable npm " + stage + " failure");
    console.warn("npm " + stage + ": " + reason + " (" + code + ")");
    const remaining = Math.floor(deadline - now());
    if (remaining <= 0) break;
    await pause(Math.min(delay, remaining));
    delay = Math.min(delay * 2, 20_000);
  }
  throw new Error("npm " + stage + " verification deadline exceeded: " + reason);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await waitForPackage(process.argv[2], process.argv[3]);
}
