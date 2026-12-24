import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { revalidatePostFetchObjectSemantics, validateObjectSemanticsEvidence } from "../../src/sync/object-semantics-evidence.js";

const riskFields = [
  "looseReplaceRefs", "packedReplaceRefs", "grafts", "shallowBoundary",
  "alternateObjectStores", "inheritedObjectSelectors", "promisorMarkers", "partialCloneConfig",
] as const;
const contextFields = [
  "protocolVersion", "phase", "workspaceIdentity", "gitDirectoryIdentity", "objectFormat", "branchRef",
] as const;
function fixture(phase: "pre-fetch" | "post-fetch" = "pre-fetch", format: "sha1" | "sha256" = "sha1") {
  const length = format === "sha1" ? 40 : 64;
  const context = {
    protocolVersion: 1, phase, workspaceIdentity: "workspace:one", gitDirectoryIdentity: "git:two",
    objectFormat: format, branchRef: "refs/heads/main",
  };
  const headOid = "a".repeat(length), targetOid = "b".repeat(length);
  const expected = { ...context, headOid, ...(phase === "post-fetch" ? { targetOid, stagingIdentity: "stage:one" } : {}) };
  const evidence = {
    ...context,
    looseReplaceRefs: "absent", packedReplaceRefs: "absent", grafts: "absent", shallowBoundary: "absent",
    alternateObjectStores: "absent", inheritedObjectSelectors: "absent", promisorMarkers: "absent", partialCloneConfig: "absent",
    replacementInterpretation: "disabled", lazyHydration: "disabled",
    headObject: { oid: headOid, type: "commit" },
    ...(phase === "post-fetch" ? { stagedObject: { oid: targetOid, type: "commit", stagingIdentity: "stage:one" } } : {}),
  };
  return { expected, evidence };
}
const rejected = (reason: string) => ({ status: "rejected", reason });
const consistent = (phase: string) => ({ status: "synthetic-evidence-consistent", phase });
const check = validateObjectSemanticsEvidence;

describe("offline object-semantics evidence v1", () => {
  it("accepts consistent explicit evidence for both phases and formats only as synthetic", () => {
    for (const phase of ["pre-fetch", "post-fetch"] as const) for (const format of ["sha1", "sha256"] as const) {
      const { expected, evidence } = fixture(phase, format);
      const before = JSON.stringify({ expected, evidence });
      const result = check(expected, evidence);
      assert.deepEqual(result, consistent(phase));
      assert.equal(Object.isFrozen(result), true);
      assert.equal(JSON.stringify({ expected, evidence }), before);
      assert.equal(Object.hasOwn(result, "safeObjectSemantics"), false);
      assert.equal(Object.hasOwn(result, "workspaceIdentity"), false);
    }
  });

  it("rejects every explicit risk present or unknown in either phase", () => {
    for (const phase of ["pre-fetch", "post-fetch"] as const) {
      const { expected, evidence } = fixture(phase);
      for (const key of riskFields) for (const status of ["present", "unknown"]) {
        assert.deepEqual(check(expected, { ...evidence, [key]: status }), rejected("object-risk-not-absent"), key);
      }
      for (const key of ["replacementInterpretation", "lazyHydration"]) for (const status of ["enabled", "unknown"]) {
        assert.deepEqual(check(expected, { ...evidence, [key]: status }), rejected("interpretation-not-disabled"), key);
      }
    }
  });

  it("rejects missing, malformed, coerced and extra observation fields", () => {
    const { expected, evidence } = fixture();
    for (const key of [...riskFields, "replacementInterpretation", "lazyHydration"] as const) {
      const missing = { ...evidence }; delete (missing as Record<string, unknown>)[key];
      assert.deepEqual(check(expected, missing), rejected("invalid-evidence"), key);
      for (const value of [null, false, 0, "", "ABSENT", undefined, ["absent"]]) {
        assert.deepEqual(check(expected, { ...evidence, [key]: value }), rejected("invalid-evidence"), key);
      }
    }
    assert.deepEqual(check(expected, { ...evidence, safeObjectSemantics: true }), rejected("invalid-evidence"));
    assert.deepEqual(check(expected, { ...evidence, stagedObject: { oid: "b".repeat(40), type: "commit" } }), rejected("invalid-evidence"));
  });

  it("requires exact version/phase/workspace/.git/format/ref in evidence", () => {
    const { expected, evidence } = fixture();
    const mismatches = [2, "post-fetch", "workspace:other", "git:other", "sha256", "refs/heads/release"];
    contextFields.forEach((key, i) => {
      assert.deepEqual(check(expected, { ...evidence, [key]: mismatches[i] }), rejected("context-mismatch"), key);
    });
  });

  it("rejects invalid expected context and prefetch claims of local target", () => {
    const { expected, evidence } = fixture();
    for (const bad of [
      null, [], { ...expected, phase: "final" }, { ...expected, protocolVersion: "1" },
      { ...expected, branchRef: "main" }, { ...expected, branchRef: "refs/heads/feature" },
      { ...expected, objectFormat: "sha512" }, { ...expected, workspaceIdentity: "" },
      { ...expected, workspaceIdentity: "x\n" }, { ...expected, workspaceIdentity: "x".repeat(129) },
      { ...expected, gitDirectoryIdentity: expected.workspaceIdentity },
      { ...expected, headOid: "abc" }, { ...expected, headOid: "A".repeat(40) },
      { ...expected, headOid: "0".repeat(40) }, { ...expected, headOid: "a".repeat(39) + "\n" },
      { ...expected, headOid: "a".repeat(64) }, { ...expected, targetOid: "b".repeat(40) },
      { ...expected, stagingIdentity: "stage:one" },
    ]) assert.deepEqual(check(bad, evidence), rejected("invalid-expected-context"));
    const post = fixture("post-fetch");
    for (const bad of [{ ...post.expected, targetOid: null }, { ...post.expected, targetOid: "HEAD" },
      { ...post.expected, targetOid: "0".repeat(40) }, { ...post.expected, stagingIdentity: "" }]) {
      assert.deepEqual(check(bad, post.evidence), rejected("invalid-expected-context"));
    }
  });

  it("requires raw full head commit object, no missing or noncommit result", () => {
    for (const format of ["sha1", "sha256"] as const) {
      const { expected, evidence } = fixture("pre-fetch", format);
      const length = expected.headOid.length;
      for (const object of [null, {}, { oid: expected.headOid }, { oid: expected.headOid, type: "tree" },
        { oid: "b".repeat(length), type: "commit" }, { oid: "0".repeat(length), type: "commit" },
        { oid: "a".repeat(length - 1), type: "commit" }, { oid: "A".repeat(length), type: "commit" },
        { oid: expected.headOid, type: "commit", extra: true }]) {
        assert.deepEqual(check(expected, { ...evidence, headObject: object }), rejected("head-object-mismatch"));
      }
    }
  });

  it("requires exact staged target commit OID and staging identity post-fetch", () => {
    const { expected, evidence } = fixture("post-fetch", "sha256");
    for (const changes of [{ oid: expected.headOid }, { oid: "b".repeat(40) }, { type: "tag" },
      { oid: "0".repeat(64) }, { stagingIdentity: "stage:other" }, { stagingIdentity: null }, { extra: true }]) {
      assert.deepEqual(check(expected, { ...evidence, stagedObject: { ...evidence.stagedObject, ...changes } }), rejected("staged-object-mismatch"));
    }
    const missing = { ...evidence }; delete missing.stagedObject;
    assert.deepEqual(check(expected, missing), rejected("invalid-evidence"));
  });

  it("strict own-data records at all levels, never invoke getters or coercion", () => {
    const { expected, evidence } = fixture("post-fetch");
    let invoked = 0;
    const accessor = { ...evidence };
    Object.defineProperty(accessor, "grafts", { enumerable: true, get() { invoked++; return "absent"; } });
    const phaseAccessor = { ...expected };
    Object.defineProperty(phaseAccessor, "phase", { enumerable: true, get() { invoked++; return "post-fetch"; } });
    const hidden = { ...evidence }; Object.defineProperty(hidden, "extra", { value: 1 });
    const nested = { ...evidence.headObject };
    Object.defineProperty(nested, "oid", { enumerable: true, get() { invoked++; return expected.headOid; } });
    const stageAccessor = { ...evidence.stagedObject };
    Object.defineProperty(stageAccessor, "stagingIdentity", { enumerable: true, get() { invoked++; return "stage:one"; } });
    for (const bad of [accessor, Object.create(evidence), hidden, { ...evidence, [Symbol("extra")]: 1 }]) {
      assert.equal(check(expected, bad).status, "rejected");
    }
    assert.deepEqual(check(phaseAccessor, evidence), rejected("invalid-expected-context"));
    assert.deepEqual(check(Object.create(expected), evidence), rejected("invalid-expected-context"));
    assert.deepEqual(check(expected, { ...evidence, headObject: nested }), rejected("head-object-mismatch"));
    assert.deepEqual(check(expected, { ...evidence, stagedObject: stageAccessor }), rejected("staged-object-mismatch"));
    assert.deepEqual(check(expected, { ...evidence, lazyHydration: { toString() { invoked++; return "disabled"; } } }), rejected("invalid-evidence"));
    assert.equal(invoked, 0);
  });

  it("accepts null-prototype exact own data; snapshot result not affected by input mutation", () => {
    const { expected, evidence } = fixture();
    const first = check(Object.assign(Object.create(null), expected), Object.assign(Object.create(null), evidence));
    assert.deepEqual(first, consistent("pre-fetch"));
    evidence.grafts = "present";
    assert.deepEqual(first, consistent("pre-fetch"));
    const denied = check(expected, evidence);
    assert.deepEqual(denied, rejected("object-risk-not-absent"));
    assert.equal(Object.isFrozen(denied), true);
  });

  it("independently revalidates distinct final postfetch evidence and refuses stale logical claims", () => {
    const { expected, evidence } = fixture("post-fetch");
    const final = fixture("post-fetch").evidence;
    assert.deepEqual(revalidatePostFetchObjectSemantics(expected, evidence, final), consistent("post-fetch"));
    assert.deepEqual(revalidatePostFetchObjectSemantics(expected, evidence, evidence), rejected("independent-final-required"));
    for (const changes of [{ grafts: "present" }, { alternateObjectStores: "unknown" }, { lazyHydration: "enabled" },
      { workspaceIdentity: "workspace:changed" }, { headObject: { oid: expected.targetOid, type: "commit" } },
      { stagedObject: { ...evidence.stagedObject, stagingIdentity: "stage:changed" } }]) {
      assert.equal(revalidatePostFetchObjectSemantics(expected, evidence, { ...final, ...changes }).status, "rejected");
      assert.equal(revalidatePostFetchObjectSemantics(expected, { ...evidence, ...changes }, final).status, "rejected");
    }
    const pre = fixture();
    assert.deepEqual(revalidatePostFetchObjectSemantics(pre.expected, pre.evidence, { ...pre.evidence }), rejected("invalid-expected-context"));
  });
});
