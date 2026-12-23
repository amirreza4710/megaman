# Project Status

## Verified Repository Snapshot (`main`)

- **Verified base `main` commit:** `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f` (tree `d703bd6973a7116efc4c63c30cdcb5caa69c57ec`, PR #40 merged)
- **Post-merge workflow evidence on `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f`:**
  - CI (`51217505802`, `ubuntu-24.04` + `windows-latest`): **green**
  - Security (`51217505662`, CodeQL + `npm audit` + Gitleaks): **green**
  - GitHub Pages (`51217505683`, `build` + `deploy`): **green**
- **Package / manifest baseline:** `@amirreza4710/megaman-mcp` `v0.2.6` (`package.json`, `server.json`, `mcp-manifest.json`; 11 stdio MCP tools; `sync_megaman_branch` retains `requires_approval: true`)

## Delivery State Matrix (Source Merged vs. Package Published vs. Deployment)

| Surface | Status | Verified Details |
|---|---|---|
| **Source (`main`)** | **Merged** | `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f` includes immutable packaged SOUL, RAG/WebUI/Telemetry/Rule-Sync/Doc-Read containment, Git sync hardening (#27–#30 + conservative profile), CodeGraph MVP, Phase 2A authenticated HTTP/SSE + workspace boundary + Gerdoo staging prep, PR #38 (`saveCheckpoint` containment), and PR #39/#40 (`git-collector` hardening). |
| **npm Package (`@amirreza4710/megaman-mcp`)** | **Published at `v0.2.6` only** | Latest tagged and published npm version is `v0.2.6`. All post-`v0.2.6` commits on `main` are **unreleased on npm** until an explicit release task is executed. |
| **GitHub Pages (`docs/`)** | **Deployed** | Static landing/docs site built and deployed from `main` via workflow run `51217505683`. |
| **Remote Runtime Deployment (HTTP/SSE / Gerdoo)** | **Not deployed** | Source, `Dockerfile`, `gerdoo.json`, and manual synthetic staging guidance (`docs/REMOTE_MCP.md`) are merged in `main`, but no production or live remote deployment exists and no live Git sync has been run. |

## Merged Milestones & Historical Verification Evidence

All items below are **merged on `main`** (historical pre-merge verification evidence is retained for traceability; none remain unmerged local candidates):

1. **Immutable Packaged SOUL & Narrative/Demo Alignment** (`c88cd20`, `eaa3e0a`, `c9310ec`, `62f707d`) — **Merged**
   - Packaged `SOUL.md` is the immutable bilingual behavioral constitution included in the npm package; workspace `SOUL.md` copies are ignored at runtime and `SOUL.md` is excluded from RAG collection and watcher indexing.
   - `SOUL.local.json` is the only optional local Layer 2 override (excluded from npm and Git); `SOUL.local.md` is unsupported.
   - Descriptor-based bounded SOUL reads, MCP integration tests, render deduplication, spoiler-free mythology/trilingual demo cards, and opt-in `MEGAMAN_CLI_FLAVOR=1` human-readable footers are merged without altering JSON schemas, exit codes, or `requires_approval: true`.
   - Historical milestone validation: build, metadata sync, `npm audit --audit-level=high`, and `git diff --check` passed (31 test files / 165 tests passed at that milestone).

2. **Workspace Containment & Symlink Hardening (Telemetry, Rule Sync, Vector Store, Doc Read, WebUI, RAG)** (`2cf5701`, `546055f`, `d9c6ee2`, `5bbf296`, `fb07fbd`, `53bc16a`, `6e88788`, `525d5ef`, `969829c`, `f1cd417`) — **Merged**
   - Enforced symlink-safe canonical workspace containment across `TelemetryEventBus`, rule sync, `read_megaman_doc`, WebUI file API (also rejecting secrets and `.git` paths), and RAG stores, plus serialized Windows vector store commits and Windows-compatible `ftruncateSync` truncation.

3. **Approval-Gated Git Sync Hardening Chain (PR #27, #28, #29, #30 & Conservative Profile)** (`2f0cfcf`, `25f7f01`, `bf5b636`, `48f21cb`, `44f329b`, `a9cee96`) — **Merged**
   - Preflights repository-local Git configuration keys and rejects nonstandard/executable config (filters, drivers, helpers, includes) before pull; clarifies that blocked output is not rollback (`2f0cfcf`, `25f7f01`).
   - Runs AC-19 and AC-20 against the root `sync-megaman.ps1` script regardless of working directory and fails closed if missing (`bf5b636`).
   - Isolates Git sync subprocesses from inherited global/system/env Git config using a private empty regular config file per invocation for both POSIX and Windows compatibility (`48f21cb`, `44f329b`; replacing the initial Windows null-device approach that failed Windows CI).
   - Restricts approval-gated sync to standard repository roots, matching checked-out branches, one validated credential-free HTTPS or native absolute local origin, and fast-forward-only updates, while preserving the public schema and `requires_approval: true` (`a9cee96`).

4. **Bounded Local Static Dependency Graph MVP (CodeGraph Phase 1)** (`8d8c3a0`, `4483c9c`, `d016679`, `976b783`) — **Merged**
   - Adds `megaman-codegraph-index` CLI and read-only MCP tools `codegraph_lookup` and `codegraph_blast_radius` (bringing stdio MCP total to 11 tools), with descriptor validation before reading bytes and Windows canonical fixture paths.

5. **Read-Only Remote MCP HTTP/SSE Transport & Gerdoo Staging Prep (Phase 2A)** (`7bd7088`, `4659ed0`, `71c3e77`, `71ac91f`, `67d25ac`) — **Merged in source; not deployed**
   - Legacy `--http` loopback snapshot (4 read-only tools) and Phase 2A authenticated `MEGAMAN_TRANSPORT=http` HTTP/SSE transport (6 read-only tools: 4 snapshot + 2 codegraph queries) are merged in source; default stdio retains all 11 tools.
   - Startup pins the canonical workspace/graph root and rejects document directories resolving outside it; SQLite graph volume remains separate (`docs/REMOTE_MCP.md`).
   - Root `Dockerfile`, `gerdoo.json`, and runtime-generated AC-07 redaction fixtures prepare manual private synthetic staging import only (no deployment).

6. **PR #38 — Checkpoint-Store `saveCheckpoint` Canonical Containment (`MM-STITCH-PILOT-01`)** (`38a8458`, `dc1caaa`) — **Merged (2026-12-23)**
   - Validates `.megaman` and `.megaman/sessions` against the canonical workspace root before non-recursive creation and again before exclusive write (`O_WRONLY | O_CREAT | O_EXCL` + portable `O_NOFOLLOW ?? 0`), rejects symlinks/junctions/dangling links and target collisions with structured `E_PATH_FORBIDDEN`, and closes handles / cleans up partial newly created files in `finally`.
   - Includes Windows 8.3 short-path test canonicalization (`dc1caaa`). Historical PR verification: 3 focused handoff files (23 tests), 43 files / 265 tests full suite, build, metadata sync, and high-severity audit passed.

7. **PR #39 & PR #40 — Handoff `git-collector` Hardening & Conservative Read-Only Profile** (`427753b`, `9c1aac3`) — **Merged (2026-12-23)**
   - PR #39 (`427753b`) disabled executable Git config options and inherited global/system config in `src/handoff/git-collector.ts` and added `--no-ext-diff --no-textconv`.
   - PR #40 (`9c1aac3`) closed remaining local/inherited clean-filter canary paths by restricting the child environment, preflighting local config names before `status`/`diff`, rejecting alternate repository selectors and unsupported profiles, and omitting submodule inspection.
   - Historical PR #40 verification: 29 focused handoff tests, 44 files / 271 tests full suite, build, metadata (`v0.2.6` / 11 tools), and high-severity audit passed; post-merge CI (`51217505802`), Security (`51217505662`), and Pages (`51217505683`) are all green on `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f`.

## Remaining Risks & Open Trust Boundaries

- **Not a filesystem or OS sandbox:** Path containment (`saveCheckpoint`, RAG/WebUI/doc-read) is defense-in-depth for trusted local workspaces. `O_NOFOLLOW` guards only the final path component on POSIX (and falls back to `0` on Windows); concurrent local parent-directory replacement (parent TOCTOU race) remains outside this guard.
- **Git sync & collector boundaries:** Conservative profiles intentionally reject nonstandard local Git config, inherited repository/SSH selectors, linked worktrees, LFS/checkout filters, global credential helpers/URL rewrites, and omit submodule inspection; workflows requiring those must use separately reviewed manual Git. Origin/SSH authenticity, exact approved commit/tip binding, trusted host executables/filesystem, and concurrent config mutation remain outside this guard.
- **Remote HTTP/SSE boundaries:** Single-workspace / single-corpus model (not multi-tenant; all token holders share one workspace). Legacy `--http` has no application-level auth; Phase 2A requires host-injected `MEGAMAN_AUTH_TOKEN`, TLS termination, and a separate read-only SQLite volume. Heuristic secret and prompt-injection scanners are not a substitute for manual review.
- **Unpublished source & dependency advisory:** Post-`v0.2.6` fixes are merged on `main` but not yet published to npm. `npm audit --audit-level=high` passes with 0 high/critical issues; 1 pre-existing low-severity advisory remains to be triaged before the next release.

## Next Step (Proposed Roadmap)

See the dependency-aware proposed task list (`P0-01` through `P1-03`) in `HANDOVER_SYSTEM_TRANSFER.md`. Active task: **`P0-03` (`MM-STITCH-P0-03-RECONCILE`)** — docs-only reconciliation Draft PR awaiting independent MegaMan review (no merge, release, publish, or deployment).
