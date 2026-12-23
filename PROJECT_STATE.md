# Project State

> Verified against `main` @ `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f` (tree `d703bd6973a7116efc4c63c30cdcb5caa69c57ec`, PR #40 merged).
> Delivery distinction: **Source merged** on `main` (CI `51217505802`, Security `51217505662`, Pages `51217505683` green) | **npm published** at `v0.2.6` only | **Remote HTTP/SSE** not deployed.

## Active Core Decisions (Authoritative)

- `AGENTS.md` is the repository engineering contract.
- Packaged `SOUL.md` is the immutable authoritative bilingual behavioral constitution; workspace copies are ignored at runtime and excluded from RAG/watcher indexing.
- `SOUL.local.json` is the only optional, ignored-by-Git local personalization mechanism and is strictly schema-validated for compatible Layer 2 preferences. `SOUL.local.md` is unsupported.
- Handoff files remain ephemeral session state and are not duplicated into SOUL.
- Existing approval (`requires_approval: true` on `sync_megaman_branch`), path validation, prompt-injection, and package boundaries remain authoritative.
- The Cultural Trinity is documented through spoiler-free hooks: Arcane (reality ↔ technology), One Piece (crews and islands), and Naruto (practice and responsible growth), with Megaman Variable Weapon nostalgia as the core metaphor.
- `MEGAMAN_CLI_FLAVOR=1` is limited to human-readable handoff, doctor-warning, and sync-approval copy; JSON output, schemas, and exit codes remain unchanged.
- Keep package version (`0.2.6`) and release metadata unchanged until an explicit release task.

## Adopted Source Decisions (Merged on `main`, Unreleased on npm)

The following decisions were previously tracked as local candidates or Draft PRs and are now **merged in `main`**:

1. **Approval-Gated Git Sync Conservative Profile & Config Isolation (PR #27–#30 + `a9cee96`)**
   - Local Git configuration must conform to an explicit safe allowlist before pull; nonstandard/executable config (filters, drivers, helpers, includes) is rejected fail-closed.
   - Host-global and inherited Git config overrides are suppressed per subprocess using a private empty regular config file (portable across POSIX and Windows) without modifying parent Git config or unrelated workspaces.
   - Only standard repository roots, matching checked-out branches, one validated credential-free HTTPS or native absolute local origin, and fast-forward-only updates are permitted; inherited repository/SSH selectors and unsupported transports are rejected.
   - Approval (`requires_approval: true`) is still required for every sync invocation with no automatically inferred grant. Workflows needing SSH, custom auth, global credential helpers, URL rewrites, LFS/checkout filters, or linked worktrees must use separately reviewed manual Git.

2. **Elevation Security Gate Fail-Closed Coverage (PR #29, `bf5b636`)**
   - AC-19 and AC-20 run directly against the root `sync-megaman.ps1` script regardless of working directory and fail closed if the script is absent.

3. **Bounded Local Static Dependency Graph (CodeGraph Phase 1, `8d8c3a0`..`976b783`)**
   - Exposes `codegraph_lookup` and `codegraph_blast_radius` (stdio MCP now has 11 tools total) with descriptor validation before reading bytes. As stated in `AGENTS.md`, CodeGraph is an auxiliary static map only and does not prove safety or authorize changes.

4. **Read-Only Authenticated HTTP/SSE Transport & Workspace Isolation (Phase 2A, `4659ed0`..`67d25ac`)**
   - Authenticated `MEGAMAN_TRANSPORT=http` exposes 6 read-only tools (4 snapshot tools + 2 read-only graph queries); default stdio retains all 11 tools.
   - Startup pins the canonical workspace/graph root and rejects document directories resolving outside it; keep the SQLite graph volume separate (`/var/lib/megaman/codegraph.sqlite`).
   - Root `Dockerfile` and `gerdoo.json` prepare manual private synthetic staging import only (AC-07 generates test credentials at runtime; see `docs/REMOTE_MCP.md`). **Not deployed.**

5. **Checkpoint-Store `saveCheckpoint` Canonical Containment (PR #38 / `MM-STITCH-PILOT-01`, `38a8458`, `dc1caaa`)**
   - `saveCheckpoint` validates `.megaman` and `.megaman/sessions` against the canonical workspace root before non-recursive creation and again before write, rejects symlinks/junctions/dangling links and target collisions with `E_PATH_FORBIDDEN` without leaking host paths, creates files exclusively (`O_WRONLY | O_CREAT | O_EXCL` + portable `O_NOFOLLOW ?? 0`), and closes handles / removes partial newly created files in `finally`.

6. **Handoff `git-collector` Conservative Read-Only Profile (PR #39 & PR #40, `427753b`, `9c1aac3`)**
   - `src/handoff/git-collector.ts` restricts the child environment, isolates global/system Git config via a private empty regular file, disables executable Git config options (`--no-ext-diff`, `--no-textconv`), preflights local config names fail-closed, rejects alternate repository selectors and unsupported profiles, and omits submodule inspection.
   - Do not mutate Git config to bypass this guard; nonstandard workspaces, LFS, or submodules require separately reviewed manual Git. Normal handoff/doctor schemas remain unchanged.

## Explicit Non-Goals & Remaining Trust Boundaries

- **No filesystem sandbox / residual parent TOCTOU:** `O_NOFOLLOW` protects only the final path component on POSIX (unavailable on Windows, fallback `0`); concurrent local parent-directory replacement remains outside this guard.
- **No origin/tip cryptographic binding or race-free Git config:** Origin/SSH authenticity, exact approved commit binding, trusted host executables/filesystem, and concurrent config mutation remain outside the Git sync and collector guards.
- **Single-workspace HTTP model:** All Phase 2A bearer token holders share one workspace; not multi-tenant. Legacy `--http` has no application-level auth.
- **No unapproved external actions:** No merge, npm publish, production deployment, or live Git sync without explicit owner approval.

## Open Items & Proposed Task Queue

- **`P0-03` (In Progress — `MM-STITCH-P0-03-RECONCILE`):** Docs-only reconciliation Draft PR aligning `PROJECT_STATUS.md`, `PROJECT_STATE.md`, `HANDOVER_SYSTEM_TRANSFER.md`, and `CHANGELOG.md` to verified `main` (`9c1aac3b`).
- **`P1-01` (Proposed):** Owner/independent security disposition of remaining Git sync/collector trust boundaries and triage of the pre-existing low-severity transitive advisory.
- **`P1-02` (Proposed):** Scope decision and release preparation for the next npm version beyond `v0.2.6` (after `P0-03` and `P1-01`).
- **`P1-03` (Proposed):** Operator-approved manual private synthetic staging verification of Phase 2A HTTP/SSE on Gerdoo (after `P0-03` and `P1-01`).
