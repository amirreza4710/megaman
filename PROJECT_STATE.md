# Project State

> Tag [v0.3.0](https://github.com/amirreza4710/megaman/tree/v0.3.0) points to `4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`. [npm 0.3.0](https://www.npmjs.com/package/@amirreza4710/megaman-mcp/v/0.3.0) includes SOUL.md, 11 default stdio tools and 6 opt-in authenticated read-only HTTP tools. [GitHub Release](https://github.com/amirreza4710/megaman/releases/tag/v0.3.0) is published; the npm and GitHub tarballs match byte-for-byte, SBOM and SHA256SUMS verified. [Release workflow](https://github.com/amirreza4710/megaman/actions/runs/51383003589) passed after the first registry propagation timeout. The published archive SHA-256 is `f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2`; both [Published Package Bin Smoke](https://github.com/amirreza4710/megaman/actions/runs/51402618155) and [Published Package Full Smoke](https://github.com/amirreza4710/megaman/actions/runs/51409427666) succeeded on Ubuntu and Windows. The full-smoke jobs (Ubuntu `158849398110`, Windows `158849397832`) verified the actual registry archive: 67 files, 3 bins, discovery of 11 stdio and 6 authenticated read-only HTTP tools with representative calls (not all 17 tools), health `200`, unauthorized `401`, and `approvalPreserved: true`; no real sync, release or deployment was performed. Gerdoo production deployment remains unverified.

> **0.3.1 source candidate (not published by this metadata change):** PR #82 merged at `ec218d7c6d6116aa969c157fe7df40b0a3d0722e`; sync now preserves verified handwritten content or refuses writes, and drift rejects malformed UTF-8. The registry and GitHub release are separate delivery gates; do not use npm 0.3.0 for rule synchronization. See [candidate notes](docs/RELEASE_NOTES_v0.3.1.md). Owner approval of exact tag and hosted candidate gates is still required; no new release is implied.

## Reconciliation snapshot (2026-12-23; after PR #60)

- **Source `main` at recorded snapshot:** `8cb2f6d86bc39562f7ea471360d1dd17b4ef11f5` (tree `0341732a94c805eacbec2df17a992530912c3b0d`). All seven post-merge checks passed: Ubuntu/Windows Build, Test & Metadata (`158895910020`, `158895910727`), Security (`158895911037`, `158895911250`, `158895910601`) and Pages build/deploy (`158895910666`, `158896139906`). This source snapshot is not the immutable published `v0.3.0` archive; the post-release changes in workflows, scripts, tests, landing and docs do not imply a new version or a new runtime/deployment publication.
- **Release verification:** PR #58 hardened bounded registry-propagation retry (no repeat publication); PR #59 added full published smoke; PR #60 reconciled the release guides. `P1-02` is complete for package/release verification only; the local Windows runtime readiness (`P0-01` / `P1-01`) and Gerdoo production deployment remain unverified. See `docs/RELEASE_GATE_NEXT.md` for the distinct candidate, bin-smoke and full-smoke gates.
- **Landing UX:** the requested fixes through PR #57 were merged; recorded live-asset and responsive checks cover English, Persian and Arabic at desktop and 360/390/412/1440px, local Vazirmatn for RTL, and 41 localized release timeline bullets. Actual Android Google Translate behavior was not independently tested. This closes the recorded landing-fix request, not all future UI/UX work.
- **Branch housekeeping:** the recorded owner-approved cleanup of 44 obsolete branches completed. No further deletion or new release is implied.

## Earlier checkpoints (historical, not current pending work)

> Final closure candidate after merged PR #51: hook-path containment, prompt scan budget and model-facing output coverage, conflict-linter resource budget, drift content comparison, CodeGraph schema order, and existing test race correction. Separate release version PR follows.

> WebUI candidate: limit source reads/scans and keep badge expansion out of tag attributes, existing anchors and code. Based on merged PR #50; pending peer review and CI. npm release remains separate.

> **Pending security candidate (2026-12-23):** per-file RAG persisted JSON size bounds based on merged PR #49, main `3c1269295bb9708935015491fb697af1a878f7c1`. Limit local vector/WebUI chunks to 64 MiB, WebUI manifest/graph to 8 MiB each; detect growth and pre-check writes before replacing snapshots. Not a total heap limit or WebUI authenticity guarantee. Pending independent review and Windows CI. No release implied.

> **Pending security candidate (2026-12-23):** local RAG source-derived verification, based on merged PR #48, main `2c3df26ec651cc8d2deab10d5bae16f40ba5f82d`. Re-derive loaded chunks, metadata and vectors despite matching cached hash; drop unreadable sources before query. Lower-level raw loader alone is still structural; disk JSON resource bounds and WebUI index separate. Pending independent review and Windows CI. No release or deployment implied.

> **Pending security candidate (2026-12-23):** local VectorStore cache consistency, based on main after merged PR #47 (`bde7318c848b1a47341dbd10882e10f0c2ffb3cb`). Strictly reconcile file metadata and chunk ownership at load; corrupt cache is discarded and rebuilt from workspace Markdown. Not cache authentication; persisted JSON byte limits and the separate WebUI index are not addressed. Pending Stitch and Windows CI. No release or deployment implied.

> **Pending security candidate (2026-12-23):** WebUI SSE resource bounds, based on merged PR #46, `main` at `0f50153125f706e1738fe2b9950cc9c84e29a8c0` (tree `da1fc9a7526919007a80fa38fb2785610e785820`); related HTTP rate isolation is already merged in PR #45. WebUI now proposes 16 active streams, 429 overflow, backpressure disconnect and shutdown cleanup. Pending independent review and native Windows CI; no release or deployment implied.

> Verified against `main` @ `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f` (tree `d703bd6973a7116efc4c63c30cdcb5caa69c57ec`, PR #40 merged).
> Delivery distinction: **Source `main`** (package config `v0.2.6`: 11 stdio tools, 6 authenticated HTTP tools; CI `51217505802`, Security `51217505662`, Pages `51217505683` green) | **Published npm registry `v0.2.6`** (`gitHead 1929484fe2ff2390deb7eb4095993af3a01d6807`: 9 tools; does **not** include packaged `SOUL.md`, CodeGraph, or authenticated HTTP) | **Remote HTTP/SSE**: production deployment not independently verified.

## Active Core Decisions (Authoritative)

- `AGENTS.md` is the repository engineering contract.
- Packaged `SOUL.md` is the immutable authoritative bilingual behavioral constitution bundled in npm `0.3.0` (not in the historical `0.2.6` tarball); workspace copies are ignored at runtime and excluded from RAG/watcher indexing.
- `SOUL.local.json` is the only optional, ignored-by-Git local personalization mechanism and is strictly schema-validated for compatible Layer 2 preferences. `SOUL.local.md` is unsupported.
- Handoff files remain ephemeral session state and are not duplicated into SOUL.
- Existing approval (`requires_approval: true` on `sync_megaman_branch`), path validation, prompt-injection, and package boundaries remain authoritative.
- The Cultural Trinity is documented through spoiler-free hooks: Arcane (reality ↔ technology), One Piece (crews and islands), and Naruto (practice and responsible growth), with Megaman Variable Weapon nostalgia as the core metaphor.
- `MEGAMAN_CLI_FLAVOR=1` is limited to human-readable handoff, doctor-warning, and sync-approval copy; JSON output, schemas, and exit codes remain unchanged.
- Keep package version and release metadata unchanged outside explicit release tasks.

## Adopted Source Decisions (Included in npm 0.3.0)

The following decisions were previously tracked as local candidates or Draft PRs and are now **merged in `main`** and included in npm `0.3.0`; these features were absent in historical npm `0.2.6`:

1. **Approval-Gated Git Sync Conservative Profile & Config Isolation (PR #27–#30 + `a9cee96`)**
   - Local Git configuration must conform to an explicit safe allowlist before pull; nonstandard/executable config (filters, drivers, helpers, includes) is rejected fail-closed.
   - Host-global and inherited Git config overrides are suppressed per subprocess using a private empty regular config file (portable across POSIX and Windows, replacing the initial Windows null-device approach that failed 10 Windows CI sync tests with `E_INTERNAL`) without modifying parent Git config or unrelated workspaces.
   - Only standard repository roots, matching checked-out branches, one validated credential-free HTTPS or native absolute local origin, and fast-forward-only updates are permitted (direct source pulls may not update remote-tracking refs); inherited repository/SSH selectors and unsupported transports are rejected.
   - Approval (`requires_approval: true`) is still required for every sync invocation with no automatically inferred grant. Workflows needing SSH, custom auth, global credential helpers, URL rewrites, LFS/checkout filters, line endings, `safe.directory`, or linked worktrees must use separately reviewed manual Git.

2. **Elevation Security Gate Fail-Closed Coverage (PR #29, `bf5b636`)**
   - AC-19 and AC-20 run directly against the root `sync-megaman.ps1` script regardless of working directory and fail closed if the script is absent.

3. **Bounded Local Static Dependency Graph (CodeGraph Phase 1, `8d8c3a0`..`976b783`)**
   - Exposes `codegraph_lookup` and `codegraph_blast_radius` (11 stdio tools in npm `0.3.0`; historical `0.2.6` had 9) with descriptor validation before reading bytes. As stated in `AGENTS.md`, CodeGraph is an auxiliary static map only and does not prove safety or authorize changes.

4. **Read-Only Authenticated HTTP/SSE Transport & Workspace Isolation (Phase 2A, `4659ed0`..`67d25ac`)**
   - Authenticated `MEGAMAN_TRANSPORT=http` exposes 6 read-only tools (4 snapshot tools + 2 read-only graph queries); default stdio on `main` retains all 11 tools.
   - Startup pins the canonical workspace/graph root and rejects document directories resolving outside it; keep the SQLite graph volume separate (`/var/lib/megaman/codegraph.sqlite`).
   - Root `Dockerfile` and `gerdoo.json` prepare manual private synthetic staging import (AC-07 generates test credentials at runtime; see `docs/REMOTE_MCP.md`). **Production deployment is not independently verified**; private synthetic staging evidence is kept separate without claiming existence or absence beyond available repository evidence.

5. **Checkpoint-Store `saveCheckpoint` Canonical Containment (PR #38 / `MM-STITCH-PILOT-01`, `38a8458`, `dc1caaa`)**
   - `saveCheckpoint` validates `.megaman` and `.megaman/sessions` against the canonical workspace root before non-recursive creation and again before write, rejects symlinks/junctions/dangling links and target collisions with `E_PATH_FORBIDDEN` without leaking host paths, creates files exclusively (`O_WRONLY | O_CREAT | O_EXCL` + portable `O_NOFOLLOW ?? 0`), and closes handles / removes partial newly created files in `finally`.

6. **Handoff `git-collector` Conservative Read-Only Profile (PR #39 & PR #40, `427753b`, `9c1aac3`)**
   - `src/handoff/git-collector.ts` restricts the child environment, isolates global/system Git config via a private empty regular file, disables executable Git config options (`--no-ext-diff`, `--no-textconv`), preflights local config names fail-closed, rejects alternate repository selectors and unsupported profiles, and omits submodule inspection.
   - Do not mutate Git config to bypass this guard; nonstandard workspaces, LFS, linked worktrees, or submodules require separately reviewed manual Git. Normal handoff/doctor schemas remain unchanged.

## Explicit Non-Goals & Remaining Trust Boundaries

- **No filesystem sandbox / residual parent TOCTOU:** `O_NOFOLLOW` protects only the final path component on POSIX (unavailable on Windows, fallback `0`); concurrent local parent-directory replacement (**parent TOCTOU race**) remains outside this guard.
- **No origin/tip cryptographic binding or race-free Git config:** Origin/SSH authenticity, exact approved commit/tip binding, trusted host executables/filesystem, and concurrent config mutation remain outside the Git sync and collector guards.
- **Open security disposition items (`P0-04`):** Checkpoint read and pre-auth rate-limit fixes merged in #44–#46; residual concurrent mutation, Git trust and heuristic scanner boundaries remain. See `docs/RELEASE_RISK_DISPOSITION_v0.3.0.md`.
- **Single-workspace HTTP model:** All Phase 2A bearer token holders share one workspace; not multi-tenant. Legacy `--http` has no application-level auth. Production deployment is not independently verified.
- **No unapproved external actions:** No merge, npm publish, production deployment, or live Git sync without explicit owner approval.

## Open Items, Proposed Task Queue & Owner Tracks

The established seven proposed roadmap IDs (no invented GitHub issue numbers; full acceptance criteria in `HANDOVER_SYSTEM_TRANSFER.md`):
- **`P0-01` (Baseline Recorded / Runtime Unverified):** Historical Windows baseline / current Windows runtime unverified (no Windows changes).
- **`P0-02` (Observed):** Historical `9c1aac3b` CI (`51217505802`) / Security (`51217505662`) / Pages (`51217505683`) observation retained; the later exact `8cb2f6d` snapshot has all seven post-merge checks green (see above).
- **`P0-03` (Original reconciliation merged — PR #41 (`22ffed6`) / `MM-STITCH-P0-03-RECONCILE`):** Original docs alignment covered `PROJECT_STATUS.md`, `PROJECT_STATE.md`, `HANDOVER_SYSTEM_TRANSFER.md`, and `CHANGELOG.md`; this three-document follow-up aligns their recorded state without altering that acceptance scope.
- **`P0-04` (Open / Partial Evidence Merged):** Git trust boundary / security disposition. PR #38–#40 evidence retained; checkpoint read and pre-auth rate-limit fixes merged in #44–#46, but Git origin/tip binding, trusted host and residual concurrent mutation remain open.
- **`P1-01` (Deferred):** Windows runtime / recovery readiness outside hosted CI.
- **`P1-02` (Completed — package/release verification only):** npm 0.3.0, GitHub assets, bin and full published smoke verified on Ubuntu and Windows; separate local Windows/runtime and production deployment gates are not thereby satisfied.
- **`P1-03` (Proposed):** Durable read-only evidence recovery/deduplication (synthetic mechanics demonstrated, but operational daemon not implemented).
- **Separate Phase 2A Deployment / Gerdoo Validation Track (distinct from `P0-01`..`P1-03`):** Operator-approved validation of Phase 2A HTTP/SSE deployment on Gerdoo; production deployment not independently verified.

**Completed recorded owner tracks:**
- **Landing UX** — fixes through PR #57 merged and recorded verification passed; actual Android Google Translate remains untested.
- **0.3.0 release follow-up** — immutable registry and GitHub assets verified; published bin/full smoke passed on both platforms. No new release or production deployment is implied.
