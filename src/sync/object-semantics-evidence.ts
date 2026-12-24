// Offline synthetic evidence consistency only. No Git/host observation.
const RISK_FIELDS = [
  "looseReplaceRefs", "packedReplaceRefs", "grafts", "shallowBoundary",
  "alternateObjectStores", "inheritedObjectSelectors", "promisorMarkers", "partialCloneConfig",
] as const;
const CONTEXT_FIELDS = [
  "protocolVersion", "phase", "workspaceIdentity", "gitDirectoryIdentity", "objectFormat", "branchRef",
] as const;
const EVIDENCE_FIELDS = [
  ...CONTEXT_FIELDS, ...RISK_FIELDS, "replacementInterpretation", "lazyHydration", "headObject",
] as const;

type Phase = "pre-fetch" | "post-fetch";
type ObjectFormat = "sha1" | "sha256";
type Expected = Readonly<{
  protocolVersion: 1; phase: Phase; workspaceIdentity: string; gitDirectoryIdentity: string;
  objectFormat: ObjectFormat; branchRef: string; headOid: string;
  targetOid?: string; stagingIdentity?: string;
}>;

type Reason =
  | "invalid-expected-context" | "invalid-evidence" | "context-mismatch"
  | "object-risk-not-absent" | "interpretation-not-disabled"
  | "head-object-mismatch" | "staged-object-mismatch" | "independent-final-required";

export type ObjectSemanticsEvidenceResult =
  | Readonly<{ status: "synthetic-evidence-consistent"; phase: Phase }>
  | Readonly<{ status: "rejected"; reason: Reason }>;

function rejected(reason: Reason): ObjectSemanticsEvidenceResult {
  return Object.freeze({ status: "rejected", reason });
}

/** Only trusted ordinary records, never execute getters or coerce values.
 * Reject unknown keys before reading descriptor values. Proxy traps are
 * outside this synthetic boundary, not a sandbox or a hostile object API. */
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

function oid(value: unknown, format: ObjectFormat): value is string {
  return typeof value === "string" && value.length === (format === "sha1" ? 40 : 64) &&
    !/[^a-f0-9]/u.test(value) && !/^0+$/u.test(value);
}

function expectedContext(input: unknown): Expected | null {
  // Select phase only through an own enumerable data descriptor, then
  // enforce the exact keys for that phase (no optional pre-fetch target).
  if (input === null || typeof input !== "object") return null;
  const d = Object.getOwnPropertyDescriptor(input, "phase");
  if (!d || !d.enumerable || !Object.hasOwn(d, "value")) return null;
  const phase = d.value;
  if (phase !== "pre-fetch" && phase !== "post-fetch") return null;
  const keys = phase === "post-fetch"
    ? [...CONTEXT_FIELDS, "headOid", "targetOid", "stagingIdentity"]
    : [...CONTEXT_FIELDS, "headOid"];
  const v = exactRecord(input, keys);
  if (!v || v.protocolVersion !== 1 || v.phase !== phase ||
      !identifier(v.workspaceIdentity) || !identifier(v.gitDirectoryIdentity) ||
      v.workspaceIdentity === v.gitDirectoryIdentity ||
      (v.objectFormat !== "sha1" && v.objectFormat !== "sha256") ||
      (v.branchRef !== "refs/heads/main" && v.branchRef !== "refs/heads/develop" && v.branchRef !== "refs/heads/release") ||
      !oid(v.headOid, v.objectFormat)) return null;
  if (phase === "post-fetch" && (!oid(v.targetOid, v.objectFormat) || !identifier(v.stagingIdentity))) return null;
  // Every accepted field is primitive, copied defensively.
  return Object.freeze({ ...v }) as Expected;
}

function evaluate(expected: Expected, supplied: unknown): ObjectSemanticsEvidenceResult {
  const keys = expected.phase === "post-fetch" ? [...EVIDENCE_FIELDS, "stagedObject"] : EVIDENCE_FIELDS;
  const v = exactRecord(supplied, keys);
  if (!v) return rejected("invalid-evidence");
  for (const key of CONTEXT_FIELDS) {
    if (v[key] !== expected[key]) return rejected("context-mismatch");
  }
  for (const key of RISK_FIELDS) {
    if (v[key] !== "absent" && v[key] !== "present" && v[key] !== "unknown") return rejected("invalid-evidence");
    if (v[key] !== "absent") return rejected("object-risk-not-absent");
  }
  for (const key of ["replacementInterpretation", "lazyHydration"] as const) {
    if (v[key] !== "disabled" && v[key] !== "enabled" && v[key] !== "unknown") return rejected("invalid-evidence");
    if (v[key] !== "disabled") return rejected("interpretation-not-disabled");
  }
  const head = exactRecord(v.headObject, ["oid", "type"]);
  if (!head || !oid(head.oid, expected.objectFormat) || head.oid !== expected.headOid || head.type !== "commit") {
    return rejected("head-object-mismatch");
  }
  if (expected.phase === "post-fetch") {
    const stage = exactRecord(v.stagedObject, ["oid", "type", "stagingIdentity"]);
    if (!stage || !oid(stage.oid, expected.objectFormat) || stage.oid !== expected.targetOid ||
        stage.type !== "commit" || stage.stagingIdentity !== expected.stagingIdentity) {
      return rejected("staged-object-mismatch");
    }
  }
  return Object.freeze({ status: "synthetic-evidence-consistent", phase: expected.phase });
}

/** Validate one ordinary synthetic record against independently supplied
 * expected context. No observation, authorization, object resolution,
 * ancestry proof, freshness guarantee or runtime integration. */
export function validateObjectSemanticsEvidence(expected: unknown, evidence: unknown): ObjectSemanticsEvidenceResult {
  let context: Expected | null;
  try { context = expectedContext(expected); } catch { return rejected("invalid-expected-context"); }
  if (!context) return rejected("invalid-expected-context");
  try { return evaluate(context, evidence); } catch { return rejected("invalid-evidence"); }
}

/** Require a distinct final supplied post-fetch record and independently
 * validate both using the same copied expected context. Distinct record
 * identity is not proof of independent observation or actual freshness. */
export function revalidatePostFetchObjectSemantics(
  expected: unknown, earlierEvidence: unknown, finalEvidence: unknown,
): ObjectSemanticsEvidenceResult {
  let context: Expected | null;
  try { context = expectedContext(expected); } catch { return rejected("invalid-expected-context"); }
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
