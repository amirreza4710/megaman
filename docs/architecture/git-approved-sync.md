# Exact-commit approval gate for Git sync — proposed design

**Status:** design and synthetic acceptance plan only; not implemented or
approved for runtime use. Baseline main
`be91ca0c8dce76f450613592b69953334470b69f` (tree
`3989442dce4bbfc7596ab854f64c192f4cf34b93`). P0-04 remains **open**;
P1-03 remains synthetic recovery/deduplication only, with no operational
daemon. This document neither changes tool schemas/permissions nor grants
authorization to contact an origin, fetch, pull, merge or run sync.

## Current behaviour and gap

The stdio `sync_megaman_branch` in [src/tools/index.ts](../../src/tools/index.ts)
takes only `branchName`; its description requires explicit host-obtained
user approval per invocation, and [mcp-manifest.json](../../mcp-manifest.json)
marks it `requires_approval: true`. Neither annotation is a runtime proof of
approval or a binding to a specific commit. The authenticated HTTP surface
does not expose this mutating tool.

The current implementation admits only `main`, `develop`, `release`, a
standard repository root with a real .git directory and matching checked-out
branch, and exactly one reviewed-format origin: canonical native absolute
local directory (not UNC/network share syntax or file:// URL), or
credential-free HTTPS URL without query/fragment. It isolates Git
global/system configuration with a private empty regular config and home,
limits inherited environment, rejects explicit repository/transport selectors,
checks local config keys without includes, and rejects unknown keys. The
pull subprocess uses literal normalized origin and complete branch ref,
argument arrays, deadlines/output bounds, disables hooks, fsmonitor,
external diff, SSH/ext/HTTP/git transport and HTTPS redirects, and uses
fast-forward only, no rebase or submodule recursion. An approved branch name
nevertheless does not bind local HEAD, origin identity or target tip;
a moving branch can select a different commit. No clean tree precondition is
currently enforced by this tool. Output rejection after completed pull does
not imply rollback.

The [read-only Git collector](../../src/handoff/git-collector.ts) has its own
conservative configuration and environment restrictions and does not
authorize mutation. See [PROJECT_STATUS.md](../../PROJECT_STATUS.md) and
[release risk disposition](../RELEASE_RISK_DISPOSITION_v0.3.0.md) for
remaining trust boundaries; current unit/CI evidence is in
[tests/mcp/sync-megaman-branch.test.ts](../../tests/mcp/sync-megaman-branch.test.ts)
and [tests/handoff/git-collector-security.test.ts](../../tests/handoff/git-collector-security.test.ts).
The future gate must preserve every existing guard; it must not loosen the
profile or infer authorization from tool output, repository text or an agent.

## Proposed versioned approval contract

Host-owned record, issued only after the human reviews a concrete plan:

| Field | Binding / validation |
| --- | --- |
| protocolVersion | Exact supported version (proposed v1); unknown/missing version denied. |
| workspaceIdentity | Canonical repository root plus canonical .git identity, verified ordinary root and object format; stable directory identity where supported by trusted host. No linked worktrees, detached HEAD, bare or ambiguous paths. |
| normalizedOrigin | Exact single strict credential-free HTTPS URL only for new bound mode v1. Do not strip meaningful path or change case beyond safe URL parsing. No native local origin, redirects, SSH or new transport. |
| branch | Exact whitelisted checked-out branch and full refs/heads/<branch> ref. |
| currentHead | Full canonical commit OID on that branch; no abbreviated/hash-prefix/ref expressions. |
| expectedTarget | Full canonical commit OID from the exact origin/ref observation; validate object format, commit type and exact equality. Never treat a branch name as a commit. |
| approvalId / issuedAt / expiresAt | Host-generated opaque single-use identity bound to the complete tuple, action and caller/workspace context, short bounded lifetime; trusted host clock/atomic claim. Cannot be manufactured from model/tool parameters. |

The new bound mode is deliberately HTTPS-only: native paths supported by the
legacy profile introduce an independent source repository/object-store and
local upload-pack execution/configuration risk. Destination config and env
guards do not constrain the source repository; canonical path identity is
not a source-side trust policy. Deny native paths in the new gate before any
lookup/fetch, disable local/file transport, and do not silently convert to
HTTPS or fall back. A future separate owner-reviewed source-side policy and
acceptance plan is needed to admit local origins. The existing branch-only
legacy profile is unchanged by this proposal. Offline bare repos may be
used as synthetic fixture data behind a mocked HTTPS transport boundary,
not as proof that the new production gate accepts local origin paths.

The host displays sanitized workspace, origin, branch, current and expected
commit IDs, proposed effects and expiry, and obtains affirmative approval for
**this** tuple and operation. Credentials and raw untrusted Git output are
never displayed/logged as an authority. Treat approval as a host-enforced
access decision; a boolean flag, client-supplied tuple, unbound token, or
tool-description assertion is not sufficient. Require a separately designed
trusted handoff from host to runtime (or host-controlled execution); if the
host cannot enforce and verify binding, the exact-commit gate remains
unavailable. Do not silently weaken to branch-only mutation.

## State machine and failure boundary

1. **Observe.** Local verification only: existing config/environment/profile
   guards; canonical workspace/.git identity, origin, branch and full HEAD;
   clean tracked/index/untracked state and no ongoing merge/rebase/sequencer
   or ambiguous repository state. Refuse assume-unchanged and skip-worktree
   index flags, sparse checkout/sparse index and comparable hidden-state
   mechanisms (or independently verify complete actual tracked bytes and
   index semantics under a separately reviewed policy; v1 chooses refusal).
   Ordinary status output is not proof of clean state: independently verify
   tracked working-tree content against index/HEAD without executable filters
   or stat-cache shortcuts; reject hidden changes, untracked files and
   ambiguous/unverifiable index entries. Refuse paths requiring nonstandard
   content normalization if a reliable comparison cannot be made. Block
   untrusted filters/hooks, inherited selectors, unsupported profiles and
   unsafe path/checkout collision.
   Deny altered object semantics before any object or ancestry decision:
   refuse refs/replace/* (including packed refs), .git/info/grafts, shallow
   repositories, alternate object stores (.git/objects/info/alternates or
   inherited selectors), promisor/partial-clone object stores, and unsupported
   object formats or metadata. Use replacement-disabled Git probes and
   disable lazy fetch; do not attempt to repair or hydrate missing objects.
   The config allowlist alone does not cover these on-disk mechanisms. Check
   the actual repository metadata and reject ambiguity/unverifiable state;
   recheck object and index semantics at every subsequent local gate.
   Use bounded read-only Git probes under the restricted profile (disable
   optional index refresh writes where supported; do not promise that every
   Git inspection has zero filesystem effects). No remote probe is included
   in a local observation.
2. **Propose.** If target is unknown, a separately authorized, bounded,
   read-only-with-respect-to-checkout remote ref lookup may be considered:
   strict literal normalized origin, exact full branch ref, no credentials,
   prompts, redirects, SSH or ref expressions, one unambiguous full OID,
   no fetch. Without its own unexpired host approval bound to the caller,
   lookup action, normalized origin and exact ref/workspace, there must be
   zero network contact (including DNS, redirects, implicit object hydration
   or credential helper requests). A lookup approval is not mutation approval.
   A network lookup contacts the origin and can disclose request
   metadata; it is not implied by this design or mutation approval. A trusted
   previously authorized observation can instead supply the expected tip.
   Record observation time and origin/ref; it is not proof the ref remains
   unchanged. No such lookup is being performed in this design task.
3. **Confirm and claim.** With the complete tuple displayed, atomically claim
   the unexpired host approval before any fetch; a missing/expired/replayed
   approval, concurrent claim or mismatching caller/action/tuple fails closed.
   Claim must be atomic and at most once; do not reuse lookup approval for
   fetch or mutation approval for an unrelated lookup. Re-read
   workspace/.git identity, HTTPS origin, branch, HEAD, clean state, config,
   restricted environment and object/index semantics; any discrepancy
   consumes/revokes the attempt and stops before fetch. A no-op (HEAD equals expected) must be distinguished
   from actual work; do not assert remote freshness without an independently
   authorized observation.
4. **Fetch staged candidate.** After explicit mutation approval only, fetch
   the exact full branch ref from the literal approved origin with the same
   restricted settings/arguments, no tag/recurse/prune or remote-tracking
   changes intended, no arbitrary refspec, no auto update of working
   branch. Conceptually resolve a per-attempt isolated fetched candidate or
   FETCH_HEAD, not a mutable branch alias. Fetch can alter Git objects,
   FETCH_HEAD or private staging metadata before worktree mutation. Thus
   this phase is **not read-only**; a rejection after fetch does not undo
   such metadata changes. Design a protected per-attempt candidate and
   ensure unambiguous complete OID rather than trusting an unrelated
   FETCH_HEAD entry. Verify exactly expected target, commit object type
   and origin/ref evidence; a new tip, missing/deleted ref, force-moved
   incompatible tip, ambiguity, timeout or parse error stops. No retry,
   no automatic approval of a changed tip.
5. **Gate fast-forward.** Recheck complete tuple (except fetched observation
   time), unexpired claimed authorization, local identity, branch, current
   HEAD, config/environment, object/index semantics and cleanliness immediately before integration;
   require approval HEAD ancestor of expected target, with exact expected
   OID (not fetched branch name or moving ref). Refuse divergence and any
   local modifications or overwrite of untracked/ignored files; check
   collision beforehand and require implementation to avoid overwriting
   ignored files. Use restricted literal OID fast-forward-only integration,
   no rebase/merge commit/force/reset/stash/submodule work, no pushes.
   Serialize cooperating local gate attempts and revalidate state. Do not
   claim checks and Git invocation are one atomic filesystem operation.
6. **Verify and report.** Verify final identity, same branch/origin/profile,
   actual full HEAD equals expected, and expected clean status. A changed
   worktree or post-integration error is a possibly mutated state; report
   observed safe facts and stop for manual inspection. No automatic rollback,
   cleanup of user files or retry. A failure before fetch means no intentional
   repo mutation; after fetch only it means no intended checkout integration,
   not necessarily zero Git metadata changes; after attempted integration
   state may be uncertain. Never expose sensitive paths/URLs or blocked Git
   output. Audit sanitized outcome class, tuple binding/approval identity
   (non-secret identifier), timestamps, actual observed HEAD, and evidence
   boundary; do not store credentials or infer identity from a hash.

Any aborted/failed attempt consumes or revokes the approval. A later
attempt requires a fresh observation and human approval. An approval never
authorizes a future different ref tip, origin or workspace. Exact commit OID
is an object identity, not an authenticated author/signature or proof that
origin/host is trustworthy. Branch movement after the fetched observation
may leave the selected commit no longer the remote tip; the promise is
integration of exactly the approved commit observed on the exact ref,
not permanent equality with a moving remote. If policy requires a fresh
remote check, it needs its own explicit bounded authorization and still
cannot eliminate the remote race.

## Synthetic offline acceptance matrix (planned, not run)

Use ephemeral temporary workspaces and local bare fixtures or deterministic
transport/host fakes; no real remote, credentials, DNS, user workspace or
production git sync. Simulate gate states and assert phase/call boundaries,
before/after HEAD/index/worktree bytes, branch and config, sanitized
outcomes, claim state, bounded set of Git metadata writes. On failures prior
to fetch, assert no fetch/integration; on post-fetch mismatches allow only
expected fetch bookkeeping and assert no integration; after attempted
integration verify observed state rather than assert rollback. For a successful
case, integration of the exact approved OID and no unexpected ref/file change
must be proved. Both Ubuntu and Windows hosted CI required for future code.

| Scenario | Required outcome |
| --- | --- |
| Valid tuple, exact ref resolves to expected descendant | One claimed approval; one bounded fetch; exact OID FF; verify HEAD/branch/clean state; no push. |
| HEAD already equals approved target | Explicit no-op, no integration; no unsupported freshness claim. |
| Missing/forged, expired, reused, concurrent or wrong-version approval; caller/action/tuple mismatch | Reject before fetch; zero network contact on denied invocation; no optional bypass or retry. Test atomic single-use race and cross-action approval reuse. |
| No distinct lookup approval, expired/mismatched lookup approval or mutation approval used for lookup | Zero network/DNS/contact attempts, including implicit lazy object hydration; assert transport mock was not called. Lookup grant cannot authorize fetch/integration. |
| Workspace path alias/replacement, wrong .git identity, linked/bare/subdir/detached checkout | Reject before fetch or after drift; no integration. |
| Origin mismatch, duplicate/missing entry, native local or file:// origin, unsupported HTTPS URL | Reject new gate before lookup/fetch; no SSH/UNC/redirect/proxy/helper fallback or arbitrary refspec. Native source-side config/upload-pack/object-store risk stays outside v1; no legacy change. |
| Wrong/non-whitelisted branch, local HEAD changes before or after fetch | Reject at relevant boundary; no integration. |
| Remote ref moves/force-pushes after approval, missing/ambiguous ref, fetched tip differs from expected | Reject after staged fetch at latest; no worktree/branch change; report possible fetch metadata changes. |
| Target abbreviated, noncommit, wrong object format, ref expression or unrelated/diverged history | Reject; no force/reset/rebase or merge commit. |
| Dirty tracked/index/untracked, operation underway or ignored/untracked overwrite collision | Reject before integration (before fetch if observed locally); preserve user files. |
| assume-unchanged or skip-worktree flag hides actual changed bytes; sparse checkout/index; stale stat cache | Refuse unsupported flags/sparse state even if status is clean; independently detect hidden tracked content drift or unverifiable state before fetch/integration. No file rewrite. |
| refs/replace/* (loose/packed), graft file, shallow boundary, alternates, promisor/partial clone, missing object/unsupported format | Reject object semantics before fetch/ancestry/integration; no lazy fetch, repair or replacement interpretation; fixtures assert exact raw OID/type/ancestry cannot be falsified. Repeat after fetch to catch metadata drift. |
| Local config includes/unknown helpers/filters/worktree extensions, inherited repository or SSH selectors | Existing conservative guard remains fail closed; synthetic executable canary never invoked. |
| Configuration/origin/branch/HEAD changes after fetch or claim expiry | Reject before integration, consume attempt, explicit metadata warning. |
| Fetch timeout, output bound, malformed/secret/blocked output or integration error | Stop, no automatic retry; distinguish pre/post-fetch or possibly mutated state; no blind cleanup. |
| Post-integration verification fails | Report uncertainty, manual inspection; no rollback promise or subsequent mutation. |
| Replay, two concurrent claims, crash between claim/fetch/verify | At most one cooperating attempt per approval; never infer success on recovery, inspect state and require fresh approval. |
| POSIX/Windows destination identity and direct argv HTTPS transport boundary | Equivalent fail-closed supported profile and exact OID; source paths denied in v1; no shell interpolation or external network in fixtures. |

## Migration and limits

This is a proposal, not a schema/manifest/runtime change. New bound mode
intentionally excludes native origins and nonstandard object/index semantics;
this trades compatibility for a smaller trust boundary. No legacy runtime
behavior is changed now. A separate owner decision must approve the exact protocol, host enforcement and migration
before implementation. Keep branch-only conservative profile and reviewed
manual Git guidance as current behavior; do not advertise it as exact-tip
authorization. A future versioned contract must reject unbound/legacy calls
at the new gate; no fallback from an exact-gate failure to legacy sync.
If deployed hosts cannot supply the trusted approval mechanism, require
reviewed manual Git rather than an agent-created approval. Preserve
`requires_approval: true`, HTTP read-only allowlist, SOUL Layer 1 and existing
path/config/env guards. Future implementation needs a separate code review,
synthetic regressions, full test/build/metadata/audit, exact acceptance
receipts and explicit owner authorization for any actual network lookup or
mutation. No release or version bump is implied by the design.

Residuals: trusted host OS, executable/PATH, Git implementation, local
filesystem and owner-approved HTTPS endpoint remain trust boundaries;
SSH remains excluded. Concurrent hostile parent/directory/config/ref or
worktree mutation can race checks and Git subprocesses; a process lock only
serializes cooperating callers, not arbitrary writers. A normalized HTTPS URL
is not cryptographic authentication of host identity, and native local origin
identity is not source-side trust (native paths are excluded in the proposed
bound mode). A commit OID is not proof of code safety, and heuristic scanners are not
complete. This is not a sandbox or a proof of race-free behavior or
production exactly-once execution. P0-04 stays open pending independent
security and owner disposition; P1-03 operational daemon remains unimplemented.

## Offline v1 lifecycle prototype (internal boundary only)

`src/sync/approved-sync-gate.ts` implements only an internal in-memory tuple
and approval lifecycle, not the Git state machine above. The trusted host
must supply ordinary plain data records of already observed canonical
workspace/.git paths and opaque identities, caller/context, format, exact
ref and (commit action only) full current/target OIDs. The class validates a
narrow lexical path/HTTPS subset; it does not call realpath, Git or DNS,
authenticate these supplied values, verify object type or inspect a tree,
or demonstrate a human approved anything. It refuses percent-encoded
origin paths rather than guessing normalization equivalence. The host
would separately need to verify live state, demonstrate actual human
authority, execute the restricted state machine and faithfully enforce the
claim outcome before any remote lookup or mutation.

The host alone owns the clock and ID source, issue/claim calls and IDs;
they must never be exposed as model/tool input or bearer authorization.
Lookup and commit scopes are distinct. The in-process synchronous claim
consumes a known ID before checking scope/time; mismatch, expiry or replay
cannot retry. TTL is positive and at most five minutes, expiry exclusive.
Clock failures/regression disable that instance. At most 1024 issued
records per instance including spent tombstones; no eviction or reuse.
This is not persistent, cross-process, restart-safe or a security boundary
against hostile code inside the same process (including arbitrary Proxy
objects or untrusted host callbacks). A fresh instance does not recover or
invalidate another instance's IDs. Do not use this class as an authorization
service or connect it to current MCP tools. Offline synthetic tests cover
this small primitive only; the remaining Git and host acceptance matrix
is not implemented or verified. No runtime contract, schema, manifest,
permissions, existing sync semantics, release or roadmap status changed.

## Offline synthetic phase harness (internal, no I/O)

`src/sync/approved-sync-state.ts` models the lookup and commit sequence with
trusted synchronous fake adapters only. It extends the internal lifecycle
with a scoped claim callback held under the same instance's exclusive lock;
deadline checks expire when that callback returns and cannot renew a grant.
A failed check is latched; normal callback return also checks the deadline,
so a swallowed denial cannot turn into success.
Known claims are consumed even on failure. Busy/reentrant attempts are denied
before claiming; the host must discard that attempt rather than retry it
implicitly. Cooperating calls through the same gate instance serialize; no
cross-instance, persistent or concurrent real filesystem guarantee is implied.

The harness verifies independently supplied synthetic local scope, HEAD and
explicit safety booleans, mock exact origin/ref lookup, staged candidate OID,
format/type/identity, mock ancestry proof and a combined final local+staged synthetic snapshot
before
literal exact-OID integration callback. The booleans and proof are not proof
about Git, actual file bytes or object semantics. Invalid grants do not call
adapters; a no-op and lookup result explicitly do not guarantee remote
freshness. Failure results distinguish before transport, attempted lookup,
attempted fetch (metadata may have changed) and attempted integration
(checkout may have changed), even on exceptions. No automatic rollback, retry,
fallback or raw exception output. Only trusted synchronous ordinary data and
fake adapters are in scope; a hostile/async real adapter is not made safe by
this prototype. Never wire it to network, filesystem, child process, real Git
or MCP tools without separately designed and approved host/state enforcement. Accidental native rejected Promise returns are
observed solely to suppress unhandled rejection, not awaited or authorized;
callbacks cannot be cancelled by this harness and the host must discard any
failed attempt. The combined snapshot is a mock adapter contract, not an
atomic filesystem or real host guarantee.
The full operational matrix above, P0-04 closure and P1-03 daemon remain open.

## Offline object-semantics evidence consistency (standalone)

`src/sync/object-semantics-evidence.ts` is a standalone v1 synthetic
record validator for Observe §1, Gate fast-forward §5 and the altered-object
matrix row. It compares a separately supplied expected context (phase,
workspace/.git identity, object format, full branch ref and HEAD OID;
post-fetch also expected target OID and staging identity) against exact
own-data observations. Each replace-ref/graft/shallow/alternate/inherited
selector/promisor/partial-clone risk must explicitly be absent; replacement
interpretation and lazy hydration explicitly disabled. HEAD and post-fetch
staged objects must be exact full commit OIDs. Prefetch evidence cannot
assert a local target. A distinct final record is revalidated against the
same copied expected post-fetch context; a different object reference is
**not** proof of independent observation, freshness or a race-free state.

The only success label is synthetic-evidence-consistent; no conversion to
the phase harness's `safeObjectSemantics` flag, no host or runtime wiring,
no object store inspection, Git command, filesystem read, network, DNS,
credentials or actual detection. Static rejected reasons and frozen result
do not echo identities or evidence. This is a consistency check for trusted
ordinary synthetic records, not authentication, an ancestry proof, or a
sandbox for hostile objects/callbacks. Actual observation and authorized
integration remain separately scoped; P0-04/P1-03 stay open.

## Offline index/worktree evidence consistency (standalone)

`src/sync/index-worktree-evidence.ts` is a separate v1 synthetic declaration
validator for Observe §1, Gate fast-forward §5 and the hidden-index and dirty
tree matrix rows. It binds exact phase, workspace/.git identity, object
format, whitelisted branch ref and full HEAD OID to a separately supplied
expected context; post-fetch also binds exact target OID and staging identity.
Each explicit assume-unchanged, skip-worktree, sparse checkout/index,
unmerged index, operation in progress, untracked entries, index/HEAD mismatch,
tracked content mismatch and unsupported normalization risk must be absent.
Missing, unknown, present or malformed entries are rejected. Both index and
worktree inventories must explicitly be complete, and tracked comparison
must separately declare complete direct comparison without executable filters
or stat-cache shortcuts. Prefetch cannot claim target/stage or an ignored
overwrite collision result; post-fetch requires exact target/stage-bound
absent ignored overwrite collision. A distinct final synthetic record is
revalidated against the same copied expected post-fetch context.

The result is only synthetic-index-evidence-consistent or a static frozen
rejection; no paths, filename inventory, bytes, secret or identity echoed.
Declarations are not proof of actual detection, clean state, absence or
freshness; distinct objects do not prove independent observation. Only
trusted ordinary synthetic records are in scope (hostile Proxy objects
excluded). No filesystem read, Git command, host, network or credentials;
no conversion to harness safety flags or MCP/runtime wiring. P0-04 and P1-03
remain open; actual observation and integration need separate design/approval.
