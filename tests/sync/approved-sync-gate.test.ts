import { describe, expect, it } from "vitest";
import { ApprovedSyncGateV1 } from "../../src/sync/approved-sync-gate.js";

const common = {
  protocolVersion: 1, callerId: "host:caller", contextId: "context-1",
  workspaceRoot: "/fixture/repo", gitDirectory: "/fixture/repo/.git",
  workspaceIdentity: "device:1", gitDirectoryIdentity: "device:2",
  pathFlavor: "posix", objectFormat: "sha1",
  normalizedOrigin: "https://example.test/Owner/Repo.git",
  branch: "main", branchRef: "refs/heads/main",
};
const lookup = { ...common, action: "lookup" };
const commit = { ...common, action: "commit", currentHead: "a".repeat(40), expectedTarget: "b".repeat(40) };
function host(start = 1000) {
  let time = start;
  let counter = 0;
  const gate = new ApprovedSyncGateV1({ now: () => time, newApprovalId: () => `id-${++counter}` });
  return { gate, setTime: (value: number) => { time = value; } };
}

describe("offline v1 approval lifecycle", () => {
  it("claims exact separate actions once and permits an exclusive expiry boundary", () => {
    const { gate, setTime } = host();
    const a = gate.issue(lookup, 10);
    const b = gate.issue(commit, 10);
    setTime(1009);
    expect(gate.claim(a, lookup)).toBe(true);
    expect(gate.claim(b, commit)).toBe(true);
    expect(() => gate.claim(a, lookup)).toThrow("E_AUTH_INVALID");
    expect(() => gate.claim(b, commit)).toThrow("E_AUTH_INVALID");
    const c = gate.issue(commit, 10);
    setTime(1019);
    expect(() => gate.claim(c, commit)).toThrow("E_AUTH_INVALID");
    expect(() => gate.claim(c, commit)).toThrow("E_AUTH_INVALID");
  });

  it("consumes a known approval before mismatched or malformed claims", () => {
    const { gate } = host();
    const wrong = [
      lookup, { ...commit, callerId: "caller-2" }, { ...commit, contextId: "other" },
      { ...commit, workspaceIdentity: "device:3" }, { ...commit, gitDirectoryIdentity: "device:4" },
      { ...commit, workspaceRoot: "/other/repo", gitDirectory: "/other/repo/.git" },
      { ...commit, normalizedOrigin: "https://example.test/Owner/Other.git" },
      { ...commit, normalizedOrigin: "https://example.test/owner/Repo.git" },
      { ...commit, normalizedOrigin: "https://example.test:8443/Owner/Repo.git" },
      { ...commit, branch: "release", branchRef: "refs/heads/release" },
      { ...commit, currentHead: "c".repeat(40) }, { ...commit, expectedTarget: "d".repeat(40) },
      { ...commit, objectFormat: "sha256", currentHead: "a".repeat(64), expectedTarget: "b".repeat(64) },
      { ...commit, protocolVersion: 2 }, null,
    ];
    for (const observed of wrong) {
      const id = gate.issue(commit, 50);
      expect(() => gate.claim(id, observed)).toThrow("E_AUTH_INVALID");
      expect(() => gate.claim(id, commit)).toThrow("E_AUTH_INVALID");
    }
    const id = gate.issue(lookup, 50);
    expect(() => gate.claim(id, commit)).toThrow("E_AUTH_INVALID");
    expect(() => gate.claim(id, lookup)).toThrow("E_AUTH_INVALID");
  });

  it("does not reveal the approved tuple or accept unknown IDs", () => {
    const { gate } = host();
    expect(() => gate.claim("not-issued", commit)).toThrow("Exact-sync approval denied");
    const id = gate.issue(commit, 100);
    expect(typeof id).toBe("string");
    expect(id).not.toContain(commit.normalizedOrigin);
    expect(gate.claim(id, commit)).toBe(true);
  });

  it("defensively snapshots supplied records and never modifies them", () => {
    const { gate } = host();
    const input = { ...commit };
    const id = gate.issue(input, 100);
    input.expectedTarget = "c".repeat(40);
    const observed = Object.freeze({ ...commit });
    expect(gate.claim(id, observed)).toBe(true);
    expect(input.expectedTarget).toBe("c".repeat(40));
    expect(observed).toEqual(commit);
  });

  it("does not call accessor fields or accept inherited, hidden, symbol or extra properties", () => {
    const { gate } = host();
    let reads = 0;
    const accessor = { ...commit };
    Object.defineProperty(accessor, "callerId", { enumerable: true, get() { reads++; return "host:caller"; } });
    const hidden = { ...commit };
    Object.defineProperty(hidden, "extra", { value: 1, enumerable: false });
    for (const input of [accessor, Object.create(commit), hidden, { ...commit, [Symbol("extra")]: true },
      { ...commit, extra: 1 }, { ...lookup, currentHead: commit.currentHead }, [], undefined]) {
      expect(() => gate.issue(input, 50)).toThrow("E_INPUT_INVALID");
    }
    expect(reads).toBe(0);
    const id = gate.issue(commit, 50);
    expect(() => gate.claim(id, accessor)).toThrow("E_AUTH_INVALID");
    expect(reads).toBe(0);
    expect(() => gate.claim(id, commit)).toThrow("E_AUTH_INVALID");
  });

  it("rejects malformed identity, noncanonical paths, branches and full OIDs", () => {
    const { gate } = host();
    const invalid = [
      { ...commit, protocolVersion: "1" }, { ...commit, callerId: "" }, { ...commit, contextId: "x\n" },
      { ...commit, workspaceIdentity: commit.gitDirectoryIdentity },
      { ...commit, workspaceRoot: "relative", gitDirectory: "relative/.git" },
      { ...commit, workspaceRoot: "/a/../b", gitDirectory: "/b/.git" },
      { ...commit, workspaceRoot: "//server/dir", gitDirectory: "//server/dir/.git" },
      { ...commit, gitDirectory: "/fixture/other/.git" },
      { ...commit, workspaceRoot: "/fixture/repo/" },
      { ...commit, pathFlavor: "windows" },
      { ...commit, objectFormat: "unknown" }, { ...commit, branch: "feature", branchRef: "refs/heads/feature" },
      { ...commit, branchRef: "main" }, { ...commit, currentHead: "abc" },
      { ...commit, currentHead: "a".repeat(39) + "\n" }, { ...commit, expectedTarget: "A".repeat(40) },
      { ...commit, currentHead: "0".repeat(40) }, { ...commit, expectedTarget: "HEAD" },
      { ...commit, expectedTarget: "b".repeat(64) },
    ];
    for (const input of invalid) expect(() => gate.issue(input, 50)).toThrow("E_INPUT_INVALID");
  });

  it("accepts canonical Windows and SHA-256 supplied identities without reading filesystem", () => {
    const { gate } = host();
    const win = { ...commit, pathFlavor: "win32", workspaceRoot: "C:\\Fixture\\Repo",
      gitDirectory: "C:\\Fixture\\Repo\\.git", branch: "develop", branchRef: "refs/heads/develop",
      objectFormat: "sha256", currentHead: "a".repeat(64), expectedTarget: "b".repeat(64) };
    expect(gate.claim(gate.issue(win, 10), win)).toBe(true);
    for (const workspaceRoot of ["c:\\Fixture\\Repo", "C:/Fixture/Repo", "C:\\a\\..\\b", "\\\\server\\share",
      "C:\\Fixture\\NUL.txt", "C:\\Fixture\\Repo."]) {
      expect(() => gate.issue({ ...win, workspaceRoot, gitDirectory: workspaceRoot + "\\.git" }, 10))
        .toThrow("E_INPUT_INVALID");
    }
  });

  it("rejects Windows reserved device components including superscript digits and console aliases", () => {
    const { gate } = host();
    const win = { ...commit, pathFlavor: "win32", workspaceRoot: "C:\\Fixture\\Repo",
      gitDirectory: "C:\\Fixture\\Repo\\.git" };
    for (const component of [
      "COM¹", "COM².txt", "COM³", "LPT¹", "LPT²", "lpt³.log", "CONIN$", "conout$.txt",
      "CON .txt", "NUL    .md", "COM1 .git", "LPT²  .md", "CONIN$ .txt", "CONOUT$  .log",
    ]) {
      // Both a final component and an ancestor component must fail.
      for (const workspaceRoot of [`C:\\Fixture\\${component}`, `C:\\${component}\\Repo`]) {
        const input = { ...win, workspaceRoot, gitDirectory: workspaceRoot + "\\.git" };
        expect(() => gate.issue(input, 10), workspaceRoot).toThrow("E_INPUT_INVALID");
      }
    }
    // Similar but ordinary filenames must not be overblocked.
    for (const component of ["COM0", "COM10", "LPT10", "COM¹notes", "CONIN", "CONOUT", "AUXiliary", "notes file.txt"]) {
      const workspaceRoot = `C:\\Fixture\\${component}`;
      const input = { ...win, workspaceRoot, gitDirectory: workspaceRoot + "\\.git" };
      expect(gate.claim(gate.issue(input, 10), input)).toBe(true);
    }
  });

  it("accepts exact canonical HTTPS only, preserving path case and nondefault port", () => {
    const { gate } = host();
    for (const normalizedOrigin of ["https://example.test/Owner/Repo.git", "https://example.test:8443/a.git"]) {
      const s = { ...lookup, normalizedOrigin };
      expect(gate.claim(gate.issue(s, 10), s)).toBe(true);
    }
    for (const normalizedOrigin of [
      "/tmp/source", "file:///tmp/repo", "http://example.test/a", "ssh://example.test/a",
      "https://user@example.test/a", "https://@example.test/a", "https://example.test/a?",
      "https://example.test/a#", "https://example.test/a?token=x", "https://example.test/a#x",
      "https://EXAMPLE.test/a", "HTTPS://example.test/a", "https://example.test:443/a",
      "https://example.test/a/../b", "https://example.test/a%2fb", "https://example.test/a%zz",
      "https://example.test/a%20b", "https://example.test/a\\b", "https://example.test/a b",
      "https://example.test/a\n", "https://example.test//a", "https://example.test/",
    ]) expect(() => gate.issue({ ...lookup, normalizedOrigin }, 10)).toThrow("E_INPUT_INVALID");
  });

  it("rejects invalid TTLs and timestamp overflow", () => {
    const { gate } = host();
    for (const ttl of [0, -1, 1.5, NaN, Infinity, 300001]) expect(() => gate.issue(lookup, ttl)).toThrow("E_INPUT_INVALID");
    expect(() => host(Number.MAX_SAFE_INTEGER).gate.issue(lookup, 1)).toThrow("E_INPUT_INVALID");
    expect(gate.claim(gate.issue(lookup, 300000), lookup)).toBe(true);
  });

  it("denies invalid or regressing trusted clock permanently for the instance", () => {
    for (const bad of [NaN, Infinity, -1, 0.1, Number.MAX_SAFE_INTEGER + 1, 999]) {
      const { gate, setTime } = host();
      const id = gate.issue(commit, 100);
      setTime(bad);
      expect(() => gate.claim(id, commit)).toThrow("E_AUTH_INVALID");
      setTime(1000);
      expect(() => gate.issue(lookup, 100)).toThrow("E_AUTH_INVALID");
      expect(() => gate.claim(id, commit)).toThrow("E_AUTH_INVALID");
    }
    const badClock = new ApprovedSyncGateV1({ now: () => { throw new Error("private clock detail"); }, newApprovalId: () => "id" });
    expect(() => badClock.issue(lookup, 10)).toThrow("Exact-sync approval denied");
  });

  it("rejects duplicate IDs including spent tombstones without replacing approvals", () => {
    const gate = new ApprovedSyncGateV1({ now: () => 1000, newApprovalId: () => "same" });
    const id = gate.issue(lookup, 100);
    expect(() => gate.issue(commit, 100)).toThrow("E_AUTH_INVALID");
    expect(gate.claim(id, lookup)).toBe(true);
    expect(() => gate.issue(lookup, 100)).toThrow("E_AUTH_INVALID");
    expect(() => gate.claim(id, lookup)).toThrow("E_AUTH_INVALID");
    for (const id of ["", "bad\n", "x".repeat(129)]) {
      const bad = new ApprovedSyncGateV1({ now: () => 1, newApprovalId: () => id });
      expect(() => bad.issue(lookup, 10)).toThrow("E_AUTH_INVALID");
    }
  });

  it("bounds total records, never reenables spent IDs by eviction", () => {
    const { gate } = host();
    const first = gate.issue(lookup, 5);
    gate.claim(first, lookup);
    for (let i = 1; i < 1024; i++) {
      const id = gate.issue(lookup, 5);
      gate.claim(id, lookup);
    }
    expect(() => gate.issue(lookup, 5)).toThrow("E_RESOURCE_LIMIT");
    expect(() => gate.claim(first, lookup)).toThrow("E_AUTH_INVALID");
  });

  it("permits only one synchronous claim when promises race in one instance", async () => {
    const { gate } = host();
    const id = gate.issue(commit, 100);
    const results = await Promise.allSettled([
      Promise.resolve().then(() => gate.claim(id, commit)),
      Promise.resolve().then(() => gate.claim(id, commit)),
    ]);
    expect(results.map(r => r.status)).toEqual(["fulfilled", "rejected"]);
  });

  it("blocks reentrant host callbacks rather than granting nested approvals", () => {
    let gate: ApprovedSyncGateV1;
    let nested = false;
    gate = new ApprovedSyncGateV1({ now: () => {
      expect(() => gate.issue(lookup, 10)).toThrow("E_AUTH_INVALID");
      nested = true;
      return 1000;
    }, newApprovalId: () => "id" });
    expect(gate.claim(gate.issue(lookup, 10), lookup)).toBe(true);
    expect(nested).toBe(true);
  });
});
