// Deterministic offline host-internal harness only. No Git, FS or transport I/O.
import { ApprovedSyncGateV1, type ApprovalScope, equalScope, fullOid, ownData, parseScope, rejectAsyncReturn } from "./approved-sync-gate.js";

type LookupScope = Extract<ApprovalScope, { action: "lookup" }>;
type CommitScope = Extract<ApprovalScope, { action: "commit" }>;

export interface SyntheticAdapters {
  // Trusted fakes return ordinary records. The observation's lookup-form
  // tuple and head are independently supplied, not just the requested commit.
  observe(): unknown;
  lookup(origin: string, ref: string): unknown;
  fetch(origin: string, ref: string): unknown;
  // One trusted synthetic snapshot of final local facts AND staged proof.
  // No separate adapter call between these observations.
  observeFinal(): unknown;
  proveFastForward(from: string, to: string, stagingIdentity: string): unknown;
  integrateExact(oid: string): void;
}

type Phase = "before-transport" | "lookup-attempted" | "fetch-attempted" | "integration-attempted";
export type SyntheticOutcome =
  | Readonly<{ status: "rejected"; phase: Phase; metadataMayHaveChanged: boolean; checkoutMayHaveChanged: boolean }>
  | Readonly<{ status: "lookup-complete"; oid: string; remoteFreshnessGuaranteed: false }>
  | Readonly<{ status: "no-op"; oid: string; remoteFreshnessGuaranteed: false }>
  | Readonly<{ status: "integrated"; oid: string; remoteFreshnessGuaranteed: false }>;

function fail(): never { throw new Error("Synthetic exact-sync gate rejected"); }

function fields(input: unknown, keys: readonly string[]): Record<string, unknown> {
  rejectAsyncReturn(input);
  const record = ownData(input);
  if (Object.keys(record).length !== keys.length || keys.some(key => !Object.hasOwn(record, key))) fail();
  return record;
}

function localScope(scope: ApprovalScope): LookupScope {
  if (scope.action === "lookup") return scope;
  const { currentHead: _head, expectedTarget: _target, ...rest } = scope;
  return parseScope({ ...rest, action: "lookup" }) as LookupScope;
}

const SAFETY = [
  "standardRoot", "cleanTracked", "cleanIndex", "cleanUntracked", "noOperation",
  "safeIgnoredCollision", "safeConfig", "safeEnvironment", "safeObjectSemantics",
  "safeIndexSemantics", "trackedContentVerified",
] as const;

function observedFacts(input: unknown, scope: ApprovalScope, expectedHead?: string): string {
  const value = fields(input, ["scope", "head", ...SAFETY]);
  const observed = parseScope(value.scope);
  if (observed.action !== "lookup" || !equalScope(localScope(scope), observed) ||
      !fullOid(value.head, scope.objectFormat) || SAFETY.some(key => value[key] !== true) ||
      (expectedHead !== undefined && value.head !== expectedHead)) fail();
  return value.head;
}

function observe(adapters: SyntheticAdapters, scope: ApprovalScope, expectedHead?: string): string {
  return observedFacts(adapters.observe(), scope, expectedHead);
}

function lookupResult(input: unknown, scope: LookupScope): string {
  const value = fields(input, ["origin", "ref", "objectFormat", "oid", "unique"]);
  if (value.origin !== scope.normalizedOrigin || value.ref !== scope.branchRef ||
      value.objectFormat !== scope.objectFormat || value.unique !== true ||
      !fullOid(value.oid, scope.objectFormat)) fail();
  return value.oid;
}

function staged(input: unknown, scope: CommitScope): string {
  const value = fields(input, ["origin", "ref", "objectFormat", "oid", "unique", "type", "stagingIdentity"]);
  if (value.origin !== scope.normalizedOrigin || value.ref !== scope.branchRef ||
      value.objectFormat !== scope.objectFormat || value.unique !== true ||
      value.type !== "commit" || value.oid !== scope.expectedTarget ||
      typeof value.stagingIdentity !== "string" || value.stagingIdentity.length < 1 ||
      value.stagingIdentity.length > 128 || /[^A-Za-z0-9._:-]/u.test(value.stagingIdentity)) fail();
  return value.stagingIdentity;
}

function prove(input: unknown, scope: CommitScope, stagingIdentity: string): void {
  const value = fields(input, ["from", "to", "stagingIdentity", "fastForward"]);
  if (value.from !== scope.currentHead || value.to !== scope.expectedTarget ||
      value.stagingIdentity !== stagingIdentity || value.fastForward !== true) fail();
}

function rejected(phase: Phase): SyntheticOutcome {
  return Object.freeze({
    status: "rejected", phase,
    metadataMayHaveChanged: phase === "fetch-attempted" || phase === "integration-attempted",
    checkoutMayHaveChanged: phase === "integration-attempted",
  });
}

/**
 * Offline, synchronous, trusted synthetic adapters only. The authority gate's
 * exclusive callback serializes cooperating attempts sharing its instance.
 * No IO, actual authentication, ancestry/cleanliness proof, persistence or
 * cross-process locking is provided. Never connect to real transport or Git.
 */
export class ApprovedSyncStateHarnessV1 {
  readonly #gate: ApprovedSyncGateV1;
  readonly #adapters: SyntheticAdapters;

  constructor(gate: ApprovedSyncGateV1, adapters: SyntheticAdapters) {
    this.#gate = gate;
    this.#adapters = adapters;
  }

  run(id: unknown, requestedScope: unknown): SyntheticOutcome {
    let phase: Phase = "before-transport";
    let result: SyntheticOutcome | undefined;
    try {
      this.#gate.withClaim(id, requestedScope, (scope, assertLive) => {
        const adapters = this.#adapters;
        if (scope.action === "lookup") {
          const head = observe(adapters, scope);
          assertLive();
          phase = "lookup-attempted";
          const oid = lookupResult(adapters.lookup(scope.normalizedOrigin, scope.branchRef), scope);
          observe(adapters, scope, head);
          assertLive();
          result = Object.freeze({ status: "lookup-complete", oid, remoteFreshnessGuaranteed: false });
          return;
        }

        observe(adapters, scope, scope.currentHead);
        assertLive();
        if (scope.currentHead === scope.expectedTarget) {
          result = Object.freeze({ status: "no-op", oid: scope.currentHead, remoteFreshnessGuaranteed: false });
          return;
        }

        // Mark before invocation: even a failing staged fetch can mutate metadata.
        phase = "fetch-attempted";
        const stage = staged(adapters.fetch(scope.normalizedOrigin, scope.branchRef), scope);
        observe(adapters, scope, scope.currentHead);
        assertLive();
        prove(adapters.proveFastForward(scope.currentHead, scope.expectedTarget, stage), scope, stage);
        // One trusted combined snapshot, not two callbacks that can
        // observe inconsistent staged/local facts. Validate into primitives.
        const final = fields(adapters.observeFinal(), ["local", "staged"]);
        observedFacts(final.local, scope, scope.currentHead);
        if (staged(final.staged, scope) !== stage) fail();
        assertLive();
        // Mark before calling; an exception cannot prove no checkout mutation.
        phase = "integration-attempted";
        const integration = adapters.integrateExact(scope.expectedTarget);
        rejectAsyncReturn(integration);
        if (integration !== undefined) fail();
        observe(adapters, scope, scope.expectedTarget);
        assertLive();
        result = Object.freeze({ status: "integrated", oid: scope.expectedTarget, remoteFreshnessGuaranteed: false });
      });
      return result ?? rejected(phase);
    } catch {
      // Static phase only, no raw exceptions, origin, credentials or paths.
      return rejected(phase);
    }
  }
}
