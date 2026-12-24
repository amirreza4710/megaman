import { describe, expect, it } from "vitest";
import { ApprovedSyncGateV1 } from "../../src/sync/approved-sync-gate.js";
import { ApprovedSyncStateHarnessV1, type SyntheticAdapters } from "../../src/sync/approved-sync-state.js";

const from = "a".repeat(40), to = "b".repeat(40), other = "c".repeat(40);
const lookup = {
  protocolVersion: 1, action: "lookup", callerId: "caller", contextId: "context",
  workspaceRoot: "/synthetic/repo", gitDirectory: "/synthetic/repo/.git",
  workspaceIdentity: "root:1", gitDirectoryIdentity: "git:2", pathFlavor: "posix",
  objectFormat: "sha1", normalizedOrigin: "https://example.test/Owner/Repo.git",
  branch: "main", branchRef: "refs/heads/main",
};
const commit = { ...lookup, action: "commit", currentHead: from, expectedTarget: to };
const safety = {
  standardRoot: true, cleanTracked: true, cleanIndex: true, cleanUntracked: true, noOperation: true,
  safeIgnoredCollision: true, safeConfig: true, safeEnvironment: true, safeObjectSemantics: true,
  safeIndexSemantics: true, trackedContentVerified: true,
};
const stage = {
  origin: lookup.normalizedOrigin, ref: lookup.branchRef, objectFormat: "sha1",
  oid: to, unique: true, type: "commit", stagingIdentity: "stage:1",
};
const proof = { from, to, stagingIdentity: "stage:1", fastForward: true };
const denied = (phase: string, metadata = false, checkout = false) =>
  ({ status: "rejected", phase, metadataMayHaveChanged: metadata, checkoutMayHaveChanged: checkout });

function fixture() {
  let time = 1000, count = 0, head = from;
  const calls: string[] = [];
  const gate = new ApprovedSyncGateV1({ now: () => time, newApprovalId: () => `id-${++count}` });
  const facts = () => ({ ...safety, scope: { ...lookup }, head });
  const adapters: SyntheticAdapters = {
    observe: () => { calls.push("observe"); return facts(); },
    lookup: (origin, ref) => { calls.push(`lookup:${origin}:${ref}`); return { origin, ref, objectFormat: "sha1", oid: to, unique: true }; },
    fetch: (origin, ref) => { calls.push(`fetch:${origin}:${ref}`); return { ...stage }; },
    observeFinal: () => { calls.push("final"); return { local: facts(), staged: { ...stage } }; },
    proveFastForward: (a, b, identity) => { calls.push(`proof:${a}:${b}:${identity}`); return { ...proof }; },
    integrateExact: oid => { calls.push(`integrate:${oid}`); head = oid; },
  };
  const harness = new ApprovedSyncStateHarnessV1(gate, adapters);
  return { gate, adapters, harness, calls, facts, setTime: (n: number) => { time = n; }, setHead: (n: string) => { head = n; } };
}

const fetchCall = `fetch:${lookup.normalizedOrigin}:${lookup.branchRef}`;
const lookupCall = `lookup:${lookup.normalizedOrigin}:${lookup.branchRef}`;
const proofCall = `proof:${from}:${to}:stage:1`;
const integrateCall = `integrate:${to}`;

describe("offline exact-sync deterministic phase harness", () => {
  it("separate approved lookup observes exactly one origin/ref and no mutation", () => {
    const f = fixture();
    const id = f.gate.issue(lookup, 50);
    expect(f.harness.run(id, lookup)).toEqual({ status: "lookup-complete", oid: to, remoteFreshnessGuaranteed: false });
    expect(f.calls).toEqual(["observe", lookupCall, "observe"]);
    expect(f.harness.run(id, lookup)).toEqual(denied("before-transport"));
    expect(f.calls).toEqual(["observe", lookupCall, "observe"]);
  });

  it("invalid/expired/mismatched grants make zero adapter calls, including lookup/commit cross-use", () => {
    const f = fixture();
    expect(f.harness.run("unknown", lookup)).toEqual(denied("before-transport"));
    for (const s of [commit, { ...lookup, callerId: "else" }, { ...lookup, contextId: "other" },
      { ...lookup, normalizedOrigin: "https://example.test/Other/Repo.git" }, null]) {
      const id = f.gate.issue(lookup, 50);
      expect(f.harness.run(id, s)).toEqual(denied("before-transport"));
      expect(f.harness.run(id, lookup)).toEqual(denied("before-transport"));
    }
    const id = f.gate.issue(commit, 5);
    f.setTime(1005);
    expect(f.harness.run(id, commit)).toEqual(denied("before-transport"));
    expect(f.calls).toEqual([]);
  });

  it("valid commit visits exact sequence, reobserves and integrates literal expected OID only", () => {
    const f = fixture();
    const id = f.gate.issue(commit, 50);
    expect(f.harness.run(id, commit)).toEqual({ status: "integrated", oid: to, remoteFreshnessGuaranteed: false });
    expect(f.calls).toEqual(["observe", fetchCall, "observe", proofCall, "final", integrateCall, "observe"]);
    expect(f.harness.run(id, commit)).toEqual(denied("before-transport"));
    expect(f.calls).toHaveLength(7);
  });

  it("noop verifies local HEAD without transport, returns no freshness guarantee", () => {
    const f = fixture();
    const scope = { ...commit, expectedTarget: from };
    expect(f.harness.run(f.gate.issue(scope, 50), scope)).toEqual({ status: "no-op", oid: from, remoteFreshnessGuaranteed: false });
    expect(f.calls).toEqual(["observe"]);
  });

  it("independent local drift or any unsafe/missing fact denies prefetch and consumes approval", () => {
    for (const changes of [
      ...Object.keys(safety).map(key => ({ [key]: false })),
      { safeConfig: undefined }, { cleanTracked: "true" }, { head: other },
      { scope: { ...lookup, branch: "release", branchRef: "refs/heads/release" } },
      { scope: { ...lookup, workspaceIdentity: "root:other" } },
      { scope: { ...lookup, normalizedOrigin: "https://example.test/Other.git" } },
      { scope: { ...lookup, callerId: "other" } }, { scope: { ...lookup, contextId: "other" } },
    ]) {
      const f = fixture();
      f.adapters.observe = () => { f.calls.push("observe"); return { ...f.facts(), ...changes }; };
      const id = f.gate.issue(commit, 50);
      expect(f.harness.run(id, commit)).toEqual(denied("before-transport"));
      expect(f.harness.run(id, commit)).toEqual(denied("before-transport"));
      expect(f.calls).toEqual(["observe"]);
    }
  });

  it("lookup invalid observations or malformed/ambiguous/mismatched results do not claim freshness", () => {
    const f = fixture();
    const baseLookup = { origin: lookup.normalizedOrigin, ref: lookup.branchRef, objectFormat: "sha1", oid: to, unique: true };
    for (const changes of [{ unique: false }, { oid: "abc" }, { oid: "0".repeat(40) }, { objectFormat: "sha256" },
      { ref: "refs/heads/other" }, { origin: "https://other.test/r.git" }, { extra: true }]) {
      f.adapters.lookup = () => { f.calls.push("lookup"); return { ...baseLookup, ...changes }; };
      const id = f.gate.issue(lookup, 50);
      expect(f.harness.run(id, lookup)).toEqual(denied("lookup-attempted"));
      expect(f.harness.run(id, lookup)).toEqual(denied("before-transport"));
    }
    expect(f.calls.every(c => c === "observe" || c === "lookup")).toBe(true);
  });

  it("expires after local observation or lookup without any later operation", () => {
    const f = fixture();
    f.adapters.observe = () => { f.calls.push("observe"); f.setTime(1005); return f.facts(); };
    const id = f.gate.issue(lookup, 5);
    expect(f.harness.run(id, lookup)).toEqual(denied("before-transport"));
    expect(f.calls).toEqual(["observe"]);

    const g = fixture();
    g.adapters.lookup = () => { g.calls.push("lookup"); g.setTime(1005); return {
      origin: lookup.normalizedOrigin, ref: lookup.branchRef, objectFormat: "sha1", oid: to, unique: true,
    }; };
    expect(g.harness.run(g.gate.issue(lookup, 5), lookup)).toEqual(denied("lookup-attempted"));
    expect(g.calls).toEqual(["observe", "lookup", "observe"]);
  });

  it("staged fetch mismatches stop before integration and mark metadata possible", () => {
    for (const changes of [{ oid: other }, { oid: "abc" }, { type: "tree" }, { unique: false },
      { origin: "https://other.test/r.git" }, { objectFormat: "sha256" }, { ref: "refs/heads/develop" },
      { stagingIdentity: "" }, { extra: true }]) {
      const f = fixture();
      f.adapters.fetch = () => { f.calls.push("fetch"); return { ...stage, ...changes }; };
      const id = f.gate.issue(commit, 50);
      expect(f.harness.run(id, commit)).toEqual(denied("fetch-attempted", true));
      expect(f.harness.run(id, commit)).toEqual(denied("before-transport"));
      expect(f.calls).toEqual(["observe", "fetch"]);
    }
  });

  it("postfetch drift, unsafe facts and expiry prevent proof or integration", () => {
    for (const drift of ["head", "config", "expiry", "origin"] as const) {
      const f = fixture();
      f.adapters.fetch = () => {
        f.calls.push("fetch");
        if (drift === "head") f.setHead(other);
        if (drift === "expiry") f.setTime(1005);
        if (drift === "config") f.adapters.observe = () => ({ ...f.facts(), safeConfig: false });
        if (drift === "origin") f.adapters.observe = () => ({ ...f.facts(), scope: { ...lookup, normalizedOrigin: "https://other.test/r.git" } });
        return { ...stage };
      };
      expect(f.harness.run(f.gate.issue(commit, 5), commit)).toEqual(denied("fetch-attempted", true));
      expect(f.calls.every(c => c === "observe" || c === "fetch")).toBe(true);
    }
  });

  it("requires exact FF proof, staged identity recheck and final local pre-integration recheck", () => {
    for (const bad of [{ fastForward: false }, { from: other }, { to: other }, { stagingIdentity: "different" }]) {
      const f = fixture();
      f.adapters.proveFastForward = () => ({ ...proof, ...bad });
      expect(f.harness.run(f.gate.issue(commit, 50), commit)).toEqual(denied("fetch-attempted", true));
      expect(f.calls).toEqual(["observe", fetchCall, "observe"]);
    }
    for (const bad of [{ oid: other }, { stagingIdentity: "stage:2" }]) {
      const f = fixture();
      f.adapters.observeFinal = () => ({ local: f.facts(), staged: { ...stage, ...bad } });
      expect(f.harness.run(f.gate.issue(commit, 50), commit)).toEqual(denied("fetch-attempted", true));
      expect(f.calls).toEqual(["observe", fetchCall, "observe", proofCall]);
    }
    const f = fixture();
    f.adapters.observeFinal = () => { f.setHead(other); return { local: f.facts(), staged: { ...stage } }; };
    expect(f.harness.run(f.gate.issue(commit, 50), commit)).toEqual(denied("fetch-attempted", true));
    expect(f.calls).not.toContain(integrateCall);
    const g = fixture();
    g.adapters.proveFastForward = () => { g.setTime(1005); return { ...proof }; };
    expect(g.harness.run(g.gate.issue(commit, 5), commit)).toEqual(denied("fetch-attempted", true));
    expect(g.calls).not.toContain(integrateCall);
  });

  it("adapter throws and wrong final state yield conservative phase-only failures", () => {
    for (const method of ["observe", "fetch", "observeFinal", "proveFastForward", "integrateExact"] as const) {
      const f = fixture();
      Reflect.set(f.adapters, method, () => { throw new Error("private https://example.test/token"); });
      const expected = method === "observe" ? denied("before-transport") :
        method === "integrateExact" ? denied("integration-attempted", true, true) : denied("fetch-attempted", true);
      expect(f.harness.run(f.gate.issue(commit, 50), commit)).toEqual(expected);
    }
    for (const failure of ["wrong-head", "dirty", "expiry", "identity"]) {
      const f = fixture();
      f.adapters.integrateExact = () => {
        if (failure !== "wrong-head") f.setHead(to);
        if (failure === "expiry") f.setTime(1050);
        if (failure === "dirty") f.adapters.observe = () => ({ ...f.facts(), cleanTracked: false });
        if (failure === "identity") f.adapters.observe = () => ({ ...f.facts(), scope: { ...lookup, gitDirectoryIdentity: "git:other" } });
      };
      expect(f.harness.run(f.gate.issue(commit, 50), commit)).toEqual(denied("integration-attempted", true, true));
    }
  });

  it("serializes cooperating attempts, denies reentry with distinct approvals and releases lock on failure", async () => {
    const f = fixture();
    const id = f.gate.issue(commit, 50), otherId = f.gate.issue(lookup, 50);
    const second = new ApprovedSyncStateHarnessV1(f.gate, f.adapters);
    f.adapters.fetch = () => {
      f.calls.push("fetch");
      expect(second.run(otherId, lookup)).toEqual(denied("before-transport"));
      expect(second.run(id, commit)).toEqual(denied("before-transport"));
      throw new Error("mock failure");
    };
    expect(f.harness.run(id, commit)).toEqual(denied("fetch-attempted", true));
    expect(f.calls).toEqual(["observe", "fetch"]);
    const fresh = f.gate.issue(lookup, 50);
    const pair = await Promise.all([Promise.resolve().then(() => f.harness.run(fresh, lookup)),
      Promise.resolve().then(() => second.run(fresh, lookup))]);
    expect(pair.map(r => r.status)).toEqual(["lookup-complete", "rejected"]);
  });

  it("temporary claim check cannot be retained, extended or reused after callback", () => {
    const f = fixture();
    let retained: (() => void) | undefined;
    const id = f.gate.issue(commit, 5);
    expect(() => f.gate.withClaim(id, commit, (_scope, check) => {
      retained = check;
      check();
      f.setTime(1005);
      expect(check).toThrow("E_AUTH_INVALID");
    })).toThrow("E_AUTH_INVALID");
    expect(() => retained?.()).toThrow("E_AUTH_INVALID");
    expect(() => f.gate.withClaim(id, commit, () => undefined)).toThrow("E_AUTH_INVALID");
    const second = f.gate.issue(lookup, 5);
    expect(() => f.gate.withClaim(second, lookup, () => { throw new Error("failure"); })).toThrow("failure");
    expect(() => f.gate.claim(second, lookup)).toThrow("E_AUTH_INVALID");
    expect(f.gate.claim(f.gate.issue(lookup, 5), lookup)).toBe(true);
  });
});
