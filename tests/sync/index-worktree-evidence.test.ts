import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { revalidatePostFetchIndexWorktree, validateIndexWorktreeEvidence } from "../../src/sync/index-worktree-evidence.js";

const risks = [
  "assumeUnchanged", "skipWorktree", "sparseCheckout", "sparseIndex", "unmergedIndex",
  "operationInProgress", "untrackedEntries", "indexHeadMismatch", "trackedContentMismatch", "unsupportedNormalization",
] as const;
function fixture(phase: "pre-fetch" | "post-fetch" = "pre-fetch", format: "sha1" | "sha256" = "sha1") {
  const length = format === "sha1" ? 40 : 64;
  const expected = {
    protocolVersion: 1, phase, workspaceIdentity: "workspace:one", gitDirectoryIdentity: "git:two",
    objectFormat: format, branchRef: "refs/heads/main", headOid: "a".repeat(length),
    ...(phase === "post-fetch" ? { targetOid: "b".repeat(length), stagingIdentity: "stage:one" } : {}),
  };
  const evidence = {
    ...expected,
    assumeUnchanged: "absent", skipWorktree: "absent", sparseCheckout: "absent", sparseIndex: "absent",
    unmergedIndex: "absent", operationInProgress: "absent", untrackedEntries: "absent", indexHeadMismatch: "absent",
    trackedContentMismatch: "absent", unsupportedNormalization: "absent",
    indexInventory: "complete", worktreeInventory: "complete",
    trackedComparison: "complete-direct-no-filters-no-stat-cache",
    ...(phase === "post-fetch" ? { ignoredOverwriteCollision: "absent" } : {}),
  };
  return { expected, evidence };
}
const denied = (reason: string) => ({ status: "rejected", reason });
const consistent = (phase: string) => ({ status: "synthetic-index-evidence-consistent", phase });
const check = validateIndexWorktreeEvidence;

describe("offline index/worktree evidence v1", () => {
  it("accepts only exact synthetic consistency in both phases and formats, without identity or underlying data output", () => {
    for (const phase of ["pre-fetch", "post-fetch"] as const) for (const format of ["sha1", "sha256"] as const) {
      const { expected, evidence } = fixture(phase, format);
      const before = JSON.stringify({ expected, evidence });
      const result = check(expected, evidence);
      assert.deepEqual(result, consistent(phase));
      assert.equal(Object.isFrozen(result), true);
      assert.equal(JSON.stringify({ expected, evidence }), before);
      assert.deepEqual(Object.keys(result).sort(), ["phase", "status"]);
      assert.equal(Object.hasOwn(result, "safeIndexSemantics"), false);
    }
  });

  it("denies every risk present or unknown despite otherwise complete direct comparison and inventories", () => {
    for (const phase of ["pre-fetch", "post-fetch"] as const) for (const format of ["sha1", "sha256"] as const) {
      const { expected, evidence } = fixture(phase, format);
      for (const key of risks) for (const value of ["present", "unknown"]) {
        assert.deepEqual(check(expected, { ...evidence, [key]: value }), denied("index-worktree-risk-not-absent"), key);
      }
    }
  });

  it("requires both complete inventories and explicit complete direct no-filter no-stat-cache comparison", () => {
    for (const phase of ["pre-fetch", "post-fetch"] as const) {
      const { expected, evidence } = fixture(phase);
      for (const key of ["indexInventory", "worktreeInventory"]) {
        for (const value of ["incomplete", "unknown"]) assert.deepEqual(check(expected, { ...evidence, [key]: value }), denied("inventory-not-complete"));
        for (const value of [true, "present", "Complete", null, []]) assert.deepEqual(check(expected, { ...evidence, [key]: value }), denied("invalid-evidence"));
      }
      for (const value of ["incomplete", "unknown"]) {
        assert.deepEqual(check(expected, { ...evidence, trackedComparison: value }), denied("comparison-not-complete-direct"));
      }
      for (const value of ["status-clean", "stat-cache", "complete-with-filters", true, null]) {
        assert.deepEqual(check(expected, { ...evidence, trackedComparison: value }), denied("invalid-evidence"));
      }
    }
  });

  it("requires every observation; malformed, missing, coercion and extra keys deny", () => {
    const { expected, evidence } = fixture("post-fetch");
    for (const key of [...risks, "indexInventory", "worktreeInventory", "trackedComparison", "ignoredOverwriteCollision"] as const) {
      const missing = { ...evidence }; delete (missing as Record<string, unknown>)[key];
      assert.deepEqual(check(expected, missing), denied("invalid-evidence"), key);
    }
    for (const key of risks) for (const value of [null, false, 0, "", "ABSENT", undefined, ["absent"]]) {
      assert.deepEqual(check(expected, { ...evidence, [key]: value }), denied("invalid-evidence"), key);
    }
    for (const extra of [{ safeIndexSemantics: true }, { filenames: ["private"] }, { bytes: [1] }, { cwd: "/private" }]) {
      assert.deepEqual(check(expected, { ...evidence, ...extra }), denied("invalid-evidence"));
    }
  });

  it("rejects prefetch target/stage/collision claims and requires postfetch absent target-bound collision", () => {
    const pre = fixture();
    for (const extra of [{ targetOid: "b".repeat(40) }, { stagingIdentity: "stage:one" }, { ignoredOverwriteCollision: "absent" }]) {
      assert.deepEqual(check(pre.expected, { ...pre.evidence, ...extra }), denied("invalid-evidence"));
      assert.deepEqual(check({ ...pre.expected, ...extra }, pre.evidence), denied("invalid-expected-context"));
    }
    const post = fixture("post-fetch");
    for (const value of ["present", "unknown"]) {
      assert.deepEqual(check(post.expected, { ...post.evidence, ignoredOverwriteCollision: value }), denied("ignored-collision-not-absent"));
    }
    for (const value of [true, null, "", "clear"]) {
      assert.deepEqual(check(post.expected, { ...post.evidence, ignoredOverwriteCollision: value }), denied("invalid-evidence"));
    }
    assert.deepEqual(check(post.expected, { ...post.evidence, targetOid: post.expected.headOid }), denied("context-mismatch"));
    assert.deepEqual(check(post.expected, { ...post.evidence, stagingIdentity: "stage:two" }), denied("context-mismatch"));
  });

  it("requires exact scope version, phase, workspace, git dir, object format, full ref and head", () => {
    for (const phase of ["pre-fetch", "post-fetch"] as const) {
      const { expected, evidence } = fixture(phase);
      for (const changes of [{ protocolVersion: 2 }, { phase: "final" }, { workspaceIdentity: "workspace:other" },
        { gitDirectoryIdentity: "git:other" }, { objectFormat: "sha256" }, { branchRef: "refs/heads/develop" },
        { headOid: "c".repeat(40) }, { headOid: "a".repeat(39) }, { headOid: "0".repeat(40) }]) {
        assert.deepEqual(check(expected, { ...evidence, ...changes }), denied("context-mismatch"));
      }
    }
  });

  it("rejects malformed expected context and wrong full OIDs or object format", () => {
    const { expected, evidence } = fixture();
    for (const malformed of [null, [], { ...expected, protocolVersion: "1" }, { ...expected, phase: "final" },
      { ...expected, workspaceIdentity: "" }, { ...expected, workspaceIdentity: "w\n" },
      { ...expected, workspaceIdentity: "x".repeat(129) }, { ...expected, gitDirectoryIdentity: expected.workspaceIdentity },
      { ...expected, branchRef: "main" }, { ...expected, branchRef: "refs/heads/feature" }, { ...expected, objectFormat: "sha512" },
      { ...expected, headOid: "abc" }, { ...expected, headOid: "A".repeat(40) }, { ...expected, headOid: "0".repeat(40) },
      { ...expected, headOid: "a".repeat(39) + "\n" }, { ...expected, headOid: "a".repeat(64) }]) {
      assert.deepEqual(check(malformed, evidence), denied("invalid-expected-context"));
    }
    const post = fixture("post-fetch", "sha256");
    for (const changes of [{ targetOid: "b".repeat(40) }, { targetOid: "0".repeat(64) }, { targetOid: "HEAD" },
      { targetOid: "B".repeat(64) }, { stagingIdentity: "" }, { stagingIdentity: null }]) {
      assert.deepEqual(check({ ...post.expected, ...changes }, post.evidence), denied("invalid-expected-context"));
    }
    const missing = { ...post.expected }; delete missing.targetOid;
    assert.deepEqual(check(missing, post.evidence), denied("invalid-expected-context"));
  });

  it("only accepts bounded own enumerable plain data, never invokes accessors/coercion", () => {
    const { expected, evidence } = fixture("post-fetch");
    let invoked = 0;
    const access = { ...evidence };
    Object.defineProperty(access, "skipWorktree", { enumerable: true, get() { invoked++; return "absent"; } });
    const phaseAccess = { ...expected };
    Object.defineProperty(phaseAccess, "phase", { enumerable: true, get() { invoked++; return "post-fetch"; } });
    const hidden = { ...evidence }; Object.defineProperty(hidden, "extra", { value: 1 });
    for (const bad of [access, hidden, Object.create(evidence), { ...evidence, [Symbol("extra")]: true }]) {
      assert.deepEqual(check(expected, bad), denied("invalid-evidence"));
    }
    assert.deepEqual(check(phaseAccess, evidence), denied("invalid-expected-context"));
    assert.deepEqual(check(Object.create(expected), evidence), denied("invalid-expected-context"));
    const hiddenExpected = { ...expected }; Object.defineProperty(hiddenExpected, "headOid", { enumerable: false });
    assert.deepEqual(check(hiddenExpected, evidence), denied("invalid-expected-context"));
    assert.deepEqual(check(expected, { ...evidence, trackedContentMismatch: { toString() { invoked++; return "absent"; } } }), denied("invalid-evidence"));
    assert.equal(invoked, 0);
  });

  it("accepts exact null-prototype data and freezes sanitized result before later mutation", () => {
    const { expected, evidence } = fixture();
    const result = check(Object.assign(Object.create(null), expected), Object.assign(Object.create(null), evidence));
    evidence.skipWorktree = "present";
    expected.headOid = "d".repeat(40);
    assert.deepEqual(result, consistent("pre-fetch"));
    const rejected = check(expected, evidence);
    assert.deepEqual(rejected, denied("context-mismatch"));
    assert.equal(Object.isFrozen(rejected), true);
    assert.deepEqual(Object.keys(rejected).sort(), ["reason", "status"]);
  });

  it("revalidates distinct final postfetch record against same copied context, rejects hidden flag/collision/drift", () => {
    const { expected, evidence } = fixture("post-fetch");
    const final = fixture("post-fetch").evidence;
    assert.deepEqual(revalidatePostFetchIndexWorktree(expected, evidence, final), consistent("post-fetch"));
    assert.deepEqual(revalidatePostFetchIndexWorktree(expected, evidence, evidence), denied("independent-final-required"));
    for (const change of [{ assumeUnchanged: "present" }, { sparseIndex: "unknown" }, { ignoredOverwriteCollision: "present" },
      { trackedContentMismatch: "present" }, { indexInventory: "incomplete" }, { trackedComparison: "unknown" },
      { headOid: expected.targetOid }, { targetOid: expected.headOid }, { stagingIdentity: "stage:other" },
      { gitDirectoryIdentity: "git:other" }]) {
      assert.equal(revalidatePostFetchIndexWorktree(expected, evidence, { ...final, ...change }).status, "rejected");
      assert.equal(revalidatePostFetchIndexWorktree(expected, { ...evidence, ...change }, final).status, "rejected");
    }
    const pre = fixture();
    assert.deepEqual(revalidatePostFetchIndexWorktree(pre.expected, pre.evidence, { ...pre.evidence }), denied("invalid-expected-context"));
  });
});
