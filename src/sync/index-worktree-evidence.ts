// Standalone offline synthetic evidence consistency only. No Git/host observation.
const RISK_FIELDS = [
  "assumeUnchanged", "skipWorktree", "sparseCheckout", "sparseIndex",
  "unmergedIndex", "operationInProgress", "untrackedEntries", "indexHeadMismatch",
  "trackedContentMismatch", "unsupportedNormalization",
] as const;
const COMMON_CONTEXT = [
  "protocolVersion", "phase", "workspaceIdentity", "gitDirectoryIdentity",
  "objectFormat", "branchRef", "headOid",
] as const;
const POST_CONTEXT = [...COMMON_CONTEXT, "targetOid", "stagingIdentity"] as const;
const COMPARISON_FIELDS = ["indexInventory", "worktreeInventory", "trackedComparison"] as const;

type Phase = "pre-fetch" | "post-fetch";
type Format = "sha1" | "sha256";
type Expected = Readonly<{
  protocolVersion: 1; phase: Phase; workspaceIdentity: string; gitDirectoryIdentity: string;
  objectFormat: Format; branchRef: string; headOid: string;
  targetOid?: string; stagingIdentity?: string;
}>;
type Reason = "invalid-expected-context" | "invalid-evidence" | "context-mismatch" |
  "index-worktree-risk-not-absent" | "inventory-not-complete" |
  "comparison-not-complete-direct" | "ignored-collision-not-absent" | "independent-final-required";

export type IndexWorktreeEvidenceResult =
  | Readonly<{ status: "synthetic-index-evidence-consistent"; phase: Phase }>
  | Readonly<{ status: "rejected"; reason: Reason }>;

function rejected(reason: Reason): IndexWorktreeEvidenceResult {
  return Object.freeze({ status: "rejected", reason });
}

// Exact bounded own-data fields; no getters, coercion, inherited properties
// or unknown metadata. Only trusted ordinary records. Hostile Proxy traps
// are not contained or made safe by this standalone synthetic validator.
function exactRecord(input: unknown, fields: readonly string[]): Record<string, unknown> | null {
  if (input === null || typeof input !== "object") return null;
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Reflect.ownKeys(input);
  if (keys.length !== fields.length || keys.some(key => typeof key !== "string" || !fields.includes(key))) return null;
  const copy: Record<string, unknown> = Object.create(null);
  for (const key of fields) {
    const d = Object.getOwnPropertyDescriptor(input, key);
    if (!d || !d.enumerable || !Object.hasOwn(d, "value")) return null;
    copy[key] = d.value;
  }
  return copy;
}

function identifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 128 &&
    /^[A-Za-z0-9]/u.test(value) && !/[^A-Za-z0-9._:-]/u.test(value);
}

function oid(value: unknown, format: Format): value is string {
  return typeof value === "string" && value.length === (format === "sha1" ? 40 : 64) &&
    !/[^a-f0-9]/u.test(value) && !/^0+$/u.test(value);
}

function parseExpected(input: unknown): Expected | null {
  if (input === null || typeof input !== "object") return null;
  const d = Object.getOwnPropertyDescriptor(input, "phase");
  if (!d || !d.enumerable || !Object.hasOwn(d, "value")) return null;
  const phase = d.value;
  if (phase !== "pre-fetch" && phase !== "post-fetch") return null;
  const v = exactRecord(input, phase === "post-fetch" ? POST_CONTEXT : COMMON_CONTEXT);
  if (!v || v.protocolVersion !== 1 || v.phase !== phase ||
      !identifier(v.workspaceIdentity) || !identifier(v.gitDirectoryIdentity) ||
      v.workspaceIdentity === v.gitDirectoryIdentity ||
      (v.objectFormat !== "sha1" && v.objectFormat !== "sha256") ||
      (v.branchRef !== "refs/heads/main" && v.branchRef !== "refs/heads/develop" && v.branchRef !== "refs/heads/release") ||
      !oid(v.headOid, v.objectFormat)) return null;
  if (phase === "post-fetch" && (!oid(v.targetOid, v.objectFormat) || !identifier(v.stagingIdentity))) return null;
  return Object.freeze({ ...v }) as Expected;
}

function observation(value: unknown): value is "absent" | "present" | "unknown" {
  return value === "absent" || value === "present" || value === "unknown";
}

function evaluate(expected: Expected, supplied: unknown): IndexWorktreeEvidenceResult {
  const context = expected.phase === "post-fetch" ? POST_CONTEXT : COMMON_CONTEXT;
  const fields = [...context, ...RISK_FIELDS, ...COMPARISON_FIELDS,
    ...(expected.phase === "post-fetch" ? ["ignoredOverwriteCollision"] : [])];
  const v = exactRecord(supplied, fields);
  if (!v) return rejected("invalid-evidence");
  for (const key of context) {
    if (v[key] !== expected[key]) return rejected("context-mismatch");
  }
  for (const key of RISK_FIELDS) {
    if (!observation(v[key])) return rejected("invalid-evidence");
    if (v[key] !== "absent") return rejected("index-worktree-risk-not-absent");
  }
  for (const key of ["indexInventory", "worktreeInventory"] as const) {
    if (v[key] !== "complete" && v[key] !== "incomplete" && v[key] !== "unknown") return rejected("invalid-evidence");
    if (v[key] !== "complete") return rejected("inventory-not-complete");
  }
  // A separate explicit declaration; ordinary status, stat-cache shortcuts
  // or executable filters cannot substitute for direct complete comparison.
  if (v.trackedComparison !== "complete-direct-no-filters-no-stat-cache" &&
      v.trackedComparison !== "incomplete" && v.trackedComparison !== "unknown") return rejected("invalid-evidence");
  if (v.trackedComparison !== "complete-direct-no-filters-no-stat-cache") return rejected("comparison-not-complete-direct");
  if (expected.phase === "post-fetch") {
    if (!observation(v.ignoredOverwriteCollision)) return rejected("invalid-evidence");
    if (v.ignoredOverwriteCollision !== "absent") return rejected("ignored-collision-not-absent");
  }
  return Object.freeze({ status: "synthetic-index-evidence-consistent", phase: expected.phase });
}

/** Validate a synthetic evidence record against a separate expected context.
 * Never reads real paths, index/worktree bytes or filenames; does not prove
 * actual cleanliness, completeness, absence, freshness or host authorization. */
export function validateIndexWorktreeEvidence(expected: unknown, evidence: unknown): IndexWorktreeEvidenceResult {
  let context: Expected | null;
  try { context = parseExpected(expected); } catch { return rejected("invalid-expected-context"); }
  if (!context) return rejected("invalid-expected-context");
  try { return evaluate(context, evidence); } catch { return rejected("invalid-evidence"); }
}

/** Revalidate a separate final post-fetch supplied record and the earlier
 * record against the same copied context. Different record references do
 * not prove independence, actual observation or freshness. */
export function revalidatePostFetchIndexWorktree(
  expected: unknown, earlierEvidence: unknown, finalEvidence: unknown,
): IndexWorktreeEvidenceResult {
  let context: Expected | null;
  try { context = parseExpected(expected); } catch { return rejected("invalid-expected-context"); }
  if (!context || context.phase !== "post-fetch") return rejected("invalid-expected-context");
  if (earlierEvidence === finalEvidence) return rejected("independent-final-required");
  try {
    const earlier = evaluate(context, earlierEvidence);
    if (earlier.status === "rejected") return earlier;
    return evaluate(context, finalEvidence);
  } catch {
    return rejected("invalid-evidence");
  }
}
