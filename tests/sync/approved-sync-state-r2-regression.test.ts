import { describe, expect, it } from "vitest";
import { ApprovedSyncGateV1 } from "../../src/sync/approved-sync-gate.js";
import { ApprovedSyncStateHarnessV1, type SyntheticAdapters } from "../../src/sync/approved-sync-state.js";

const from = "a".repeat(40), to = "b".repeat(40), moved = "c".repeat(40);
const lookup = {
  protocolVersion: 1, action: "lookup", callerId: "caller", contextId: "context",
  workspaceRoot: "/synthetic/repo", gitDirectory: "/synthetic/repo/.git",
  workspaceIdentity: "root:1", gitDirectoryIdentity: "git:2", pathFlavor: "posix",
  objectFormat: "sha1", normalizedOrigin: "https://example.test/Owner/Repo.git",
  branch: "main", branchRef: "refs/heads/main",
};
const commit = { ...lookup, action: "commit", currentHead: from, expectedTarget: to };
const facts = {
  scope: lookup, head: from, standardRoot: true, cleanTracked: true, cleanIndex: true,
  cleanUntracked: true, noOperation: true, safeIgnoredCollision: true, safeConfig: true,
  safeEnvironment: true, safeObjectSemantics: true, safeIndexSemantics: true, trackedContentVerified: true,
};
const stage = {
  origin: lookup.normalizedOrigin, ref: lookup.branchRef, objectFormat: "sha1",
  oid: to, unique: true, type: "commit", stagingIdentity: "stage:1",
};

function fixture() {
  let time = 1000, count = 0, head = from, actualStaged = to, inspected = false;
  const calls: string[] = [];
  const gate = new ApprovedSyncGateV1({ now: () => time, newApprovalId: () => `id-${++count}` });
  const snapshotLocal = () => ({ ...facts, head });
  // Include both adapter generations solely so identical regression tests can
  // execute against the exact R1 tree as well as R2.
  const adapters = {
    observe: () => { calls.push("observe"); if (inspected) actualStaged = moved; return snapshotLocal(); },
    lookup: () => { calls.push("lookup"); return { origin: stage.origin, ref: stage.ref, objectFormat: "sha1", oid: to, unique: true }; },
    fetch: () => { calls.push("fetch"); return { ...stage, oid: actualStaged }; },
    proveFastForward: () => { calls.push("proof"); return { from, to, stagingIdentity: stage.stagingIdentity, fastForward: true }; },
    inspectStaged: () => { calls.push("inspect"); inspected = true; return { ...stage, oid: actualStaged }; },
    observeFinal: () => {
      calls.push("final"); inspected = true;
      // Drift during local observation must be reflected in the combined
      // synthetic snapshot, not hidden behind a stale earlier inspection.
      const local = adapters.observe();
      return { local, staged: { ...stage, oid: actualStaged } };
    },
    integrateExact: (oid: string) => { calls.push("integrate"); head = oid; },
  };
  const harness = new ApprovedSyncStateHarnessV1(gate, adapters as unknown as SyntheticAdapters);
  return { gate, adapters, harness, calls, setTime: (n: number) => { time = n; } };
}

describe("offline state R2 regressions", () => {
  it("cannot swallow an expired lease and return successful callback completion", () => {
    const f = fixture();
    const id = f.gate.issue(commit, 5);
    expect(() => f.gate.withClaim(id, commit, (_scope, check) => {
      f.setTime(1005);
      try { check(); } catch { /* intentional swallowed denial */ }
    })).toThrow("E_AUTH_INVALID");
    expect(() => f.gate.claim(id, commit)).toThrow("E_AUTH_INVALID");
  });

  it("terminal lease check denies expiry without an explicit check and retains clock failure", () => {
    const f = fixture();
    const id = f.gate.issue(commit, 5);
    expect(() => f.gate.withClaim(id, commit, () => { f.setTime(1005); })).toThrow("E_AUTH_INVALID");
    const g = fixture();
    expect(() => g.gate.withClaim(g.gate.issue(commit, 5), commit, (_scope, check) => {
      g.setTime(999);
      try { check(); } catch { /* intentional swallowed regression */ }
      g.setTime(1000);
    })).toThrow("E_AUTH_INVALID");
  });

  it("combined final trusted snapshot catches staged drift during local observation", () => {
    const f = fixture();
    expect(f.harness.run(f.gate.issue(commit, 50), commit)).toEqual({
      status: "rejected", phase: "fetch-attempted",
      metadataMayHaveChanged: true, checkoutMayHaveChanged: false,
    });
    expect(f.calls).not.toContain("integrate");
  });

  it("observes accidental native rejected Promises without awaiting or authorizing continuation", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => { unhandled.push(reason); };
    process.on("unhandledRejection", onUnhandled);
    try {
      const f = fixture();
      let retained: (() => void) | undefined;
      const id = f.gate.issue(commit, 50);
      expect(() => f.gate.withClaim(id, commit, (_scope, check) => {
        retained = check;
        return Promise.reject(new Error("private callback error"));
      })).toThrow("E_AUTH_INVALID");
      expect(() => retained?.()).toThrow("E_AUTH_INVALID");
      expect(() => f.gate.claim(id, commit)).toThrow("E_AUTH_INVALID");

      for (const method of ["observe", "lookup", "fetch", "proveFastForward", "observeFinal", "integrateExact"] as const) {
        const g = fixture();
        // Remove the deliberate staged drift for the integration case.
        g.adapters.observeFinal = () => ({ local: { ...facts }, staged: { ...stage } });
        Reflect.set(g.adapters, method, () => Promise.reject(new Error("private adapter error")));
        const scope = method === "lookup" ? lookup : commit;
        const result = g.harness.run(g.gate.issue(scope, 50), scope);
        const expectedPhase = method === "observe" ? "before-transport" :
          method === "lookup" ? "lookup-attempted" :
            method === "integrateExact" ? "integration-attempted" : "fetch-attempted";
        expect(result).toEqual({
          status: "rejected", phase: expectedPhase,
          metadataMayHaveChanged: expectedPhase === "fetch-attempted" || expectedPhase === "integration-attempted",
          checkoutMayHaveChanged: expectedPhase === "integration-attempted",
        });
      }

      await new Promise<void>(resolve => setImmediate(resolve));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});
