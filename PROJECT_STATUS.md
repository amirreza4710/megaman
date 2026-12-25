# Project Status

> Tag [v0.3.0](https://github.com/amirreza4710/megaman/tree/v0.3.0) points to `4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`. [npm 0.3.0](https://www.npmjs.com/package/@amirreza4710/megaman-mcp/v/0.3.0) includes SOUL.md, 11 default stdio tools and 6 opt-in authenticated read-only HTTP tools. [GitHub Release](https://github.com/amirreza4710/megaman/releases/tag/v0.3.0) is published; the npm and GitHub tarballs match byte-for-byte, SBOM and SHA256SUMS verified. [Release workflow](https://github.com/amirreza4710/megaman/actions/runs/51383003589) passed after the first registry propagation timeout. The published archive SHA-256 is `f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2`; both [Published Package Bin Smoke](https://github.com/amirreza4710/megaman/actions/runs/51402618155) and [Published Package Full Smoke](https://github.com/amirreza4710/megaman/actions/runs/51409427666) succeeded on Ubuntu and Windows. The full-smoke jobs (Ubuntu `158849398110`, Windows `158849397832`) verified the actual registry archive: 67 files, 3 bins, discovery of 11 stdio and 6 authenticated read-only HTTP tools with representative calls (not all 17 tools), health `200`, unauthorized `401`, and `approvalPreserved: true`; no real sync, release or deployment was performed. Gerdoo production deployment remains unverified.

> **0.3.1 source candidate (not published by this metadata change):** PR #82 merged at `ec218d7c6d6116aa969c157fe7df40b0a3d0722e`; sync now preserves verified handwritten content or refuses writes, and drift rejects malformed UTF-8. The registry and GitHub release are separate delivery gates; do not use npm 0.3.0 for rule synchronization. See [candidate notes](docs/RELEASE_NOTES_v0.3.1.md). Owner approval of exact tag and hosted candidate gates is still required; no new release is implied.

## Reconciliation snapshot (2026-12-23; after PR #60)

- **Source `main` at recorded snapshot:** `8cb2f6d86bc39562f7ea471360d1dd17b4ef11f5` (tree `0341732a94c805eacbec2df17a992530912c3b0d`). All seven post-merge checks passed: Ubuntu/Windows Build, Test & Metadata (`158895910020`, `158895910727`), Security (`158895911037`, `158895911250`, `158895910601`) and Pages build/deploy (`158895910666`, `158896139906`). This source snapshot is not the immutable published `v0.3.0` archive; the post-release changes in workflows, scripts, tests, landing and docs do not imply a new version or a new runtime/deployment publication.
- **Release verification:** PR #58 hardened bounded registry-propagation retry (no repeat publication); PR #59 added full published smoke; PR #60 reconciled the release guides. `P1-02` is complete for package/release verification only; the local Windows runtime readiness (`P0-01` / `P1-01`) and Gerdoo production deployment remain unverified. See `docs/RELEASE_GATE_NEXT.md` for the distinct candidate, bin-smoke and full-smoke gates.
- **Landing UX:** the requested fixes through PR #57 were merged; recorded live-asset and responsive checks cover English, Persian and Arabic at desktop and 360/390/412/1440px, local Vazirmatn for RTL, and 41 localized release timeline bullets. Actual Android Google Translate behavior was not independently tested. This closes the recorded landing-fix request, not all future UI/UX work.
- **Branch housekeeping:** the recorded owner-approved cleanup of 44 obsolete branches completed. No further deletion or new release is implied.

## Earlier checkpoints (historical, not current pending work)

> **Final security closure candidate (2026-12-23):** PR #51 merged at `6cb94f9baeb05be86b3f20e9bd2c0cc12968d951` (tree `f081671415fe3b06654f979a7f64291a67a9b3c8`), Stitch APPROVE and 8/8 PR gates. Remaining verified findings grouped before the separate v0.3.0 release metadata PR; pending independent review and native Windows CI. See `docs/RELEASE_RISK_DISPOSITION_v0.3.0.md`.

> **Pending WebUI security candidate (2026-12-23):** PR #50 merged at `d2db6a0f6345a6f5f6fb5c2603e1cf3f623c7ac8` with `f29ee43ad03ae4b097b02a1afb789002994c3f04` tree; Stitch R2 APPROVE and 8/8 PR gates. Candidate bounds Markdown source reads/scans and fixes unsafe badge placeholder restoration. No new release or deployment implied. Pending independent review and cross-platform CI.

> **Pending security candidate (2026-12-23):** per-file RAG persisted JSON size bounds based on merged PR #49, main `3c1269295bb9708935015491fb697af1a878f7c1`. Limit local vector/WebUI chunks to 64 MiB, WebUI manifest/graph to 8 MiB each; detect growth and pre-check writes before replacing snapshots. Not a total heap limit or WebUI authenticity guarantee. Pending independent review and Windows CI. No release implied.

> **Pending security candidate (2026-12-23):** local RAG source-derived verification, based on merged PR #48, main `2c3df26ec651cc8d2deab10d5bae16f40ba5f82d`. Re-derive loaded chunks, metadata and vectors despite matching cached hash; drop unreadable sources before query. Lower-level raw loader alone is still structural; disk JSON resource bounds and WebUI index separate. Pending independent review and Windows CI. No release or deployment implied.

> **Pending security candidate (2026-12-23):** local VectorStore cache consistency, based on main after merged PR #47 (`bde7318c848b1a47341dbd10882e10f0c2ffb3cb`). Strictly reconcile file metadata and chunk ownership at load; corrupt cache is discarded and rebuilt from workspace Markdown. Not cache authentication; persisted JSON byte limits and the separate WebUI index are not addressed. Pending Stitch and Windows CI. No release or deployment implied.

> **Pending security candidate (2026-12-23):** WebUI SSE resource bounds, based on merged PR #46, `main` at `0f50153125f706e1738fe2b9950cc9c84e29a8c0` (tree `da1fc9a7526919007a80fa38fb2785610e785820`); related HTTP rate isolation is already merged in PR #45. WebUI now proposes 16 active streams, 429 overflow, backpressure disconnect and shutdown cleanup. Pending independent review and native Windows CI; no release or deployment implied.

## Historical Repository Snapshot (PR #40; pre-0.3.0)

- **Verified base `main` commit:** `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f` (tree `d703bd6973a7116efc4c63c30cdcb5caa69c57ec`, PR #40 merged)
- **Post-merge workflow evidence on `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f`:**
  - CI (`51217505802`, `ubuntu-24.04` + `windows-latest`): **green**
  - Security (`51217505662`, CodeQL + `npm audit` + Gitleaks): **green**
  - GitHub Pages (`51217505683`, `build` + `deploy`): **green**
- **Package / registry distinction:**
  - **Published npm registry `v0.2.6`** (`@amirreza4710/megaman-mcp@0.2.6`, `gitHead 1929484fe2ff2390deb7eb4095993af3a01d6807`): **9 tools**; does **not** include packaged `SOUL.md`, CodeGraph, or authenticated HTTP.
  - **Source `main` package configuration `v0.2.6`** (`package.json`, `server.json`, `mcp-manifest.json`): **11 stdio MCP tools** and **6 authenticated HTTP tools** (`sync_megaman_branch` retains `requires_approval: true`), plus unpublished `main` feature and security changes.

## Historical Delivery State Matrix (before 0.3.0)

| Surface | Status | Verified Details |
|---|---|---|
| **Source (`main`)** | **Merged (unpublished on npm)** | `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f` has local `main` package configuration `v0.2.6` (11 stdio tools, 6 authenticated HTTP tools) and includes local `main` packaged `SOUL.md`, RAG/WebUI/Telemetry/Rule-Sync/Doc-Read containment, Git sync hardening (#27–#30 + conservative profile), CodeGraph MVP, Phase 2A authenticated HTTP/SSE + workspace boundary + Gerdoo staging config, PR #38 (`saveCheckpoint` containment), and PR #39/#40 (`git-collector` hardening). |
| **Published npm Registry (`@amirreza4710/megaman-mcp@0.2.6`)** | **Published at `v0.2.6` (`1929484f`)** | Published tarball (`gitHead 1929484fe2ff2390deb7eb4095993af3a01d6807`) exposes **9 tools** and does **not** include packaged `SOUL.md`, CodeGraph, or authenticated HTTP. All post-`1929484f` commits on `main` remain unpublished on npm until an explicit release task is executed. |
| **GitHub Pages (`docs/`)** | **Deployed** | Static landing/docs site built and deployed from `main` via workflow run `51217505683`. |
| **Remote Runtime Deployment (HTTP/SSE / Gerdoo)** | **Production deployment not independently verified** | Source, `Dockerfile`, `gerdoo.json`, and manual synthetic staging guidance (`docs/REMOTE_MCP.md`) are merged on `main`. Production deployment is not independently verified; private synthetic staging evidence is tracked separately without claiming existence or absence beyond available repository evidence. |

## Merged Milestones & Historical Verification Evidence

All items below are **merged on `main`** (historical pre-merge verification counts, skips, and compatibility notes are retained for traceability; none remain unmerged local candidates):

1. **Immutable Packaged SOUL & Narrative/Demo Alignment** (`c88cd20`, `eaa3e0a`, `c9310ec`, `62f707d`) — **Merged on `main`; included in npm 0.3.0**
   - Packaged `SOUL.md` is the immutable bilingual behavioral constitution bundled in npm `0.3.0` (absent from historical npm `0.2.6`); workspace `SOUL.md` copies are ignored at runtime and `SOUL.md` is excluded from RAG collection and watcher indexing.
   - `SOUL.local.json` is the only optional local Layer 2 override (excluded from package and Git); `SOUL.local.md` is unsupported.
   - Descriptor-based bounded SOUL reads, MCP integration tests, render deduplication, spoiler-free mythology/trilingual demo cards, and opt-in `MEGAMAN_CLI_FLAVOR=1` human-readable footers are merged without altering JSON schemas, exit codes, or `requires_approval: true`.
   - Historical milestone validation: build, metadata sync, `npm audit --audit-level=high`, and `git diff --check` passed (**31 test files passed with 1 skipped file, 165 tests passed with 2 skipped**).

2. **Workspace Containment & Symlink Hardening (Telemetry, Rule Sync, Vector Store, Doc Read, WebUI, RAG)** (`2cf5701`, `546055f`, `d9c6ee2`, `5bbf296`, `fb07fbd`, `53bc16a`, `6e88788`, `525d5ef`, `969829c`, `f1cd417`) — **Merged on `main`**
   - Enforced symlink-safe canonical workspace containment across `TelemetryEventBus`, rule sync, `read_megaman_doc`, WebUI file API (also rejecting secrets and `.git` paths), and RAG stores, plus serialized Windows vector store commits and Windows-compatible `ftruncateSync` truncation.

3. **Approval-Gated Git Sync Hardening Chain (PR #27, #28, #29, #30 & Conservative Profile)** (`2f0cfcf`, `25f7f01`, `bf5b636`, `48f21cb`, `44f329b`, `a9cee96`) — **Merged on `main`**
   - **PR #27 follow-up (`2f0cfcf`, `25f7f01`):** Benign local filter canary reproduced execution despite original overrides; preflights repository-local Git configuration keys, rejects nonstandard/executable config (filters, drivers, helpers, includes) before pull, and clarifies that blocked output is not rollback. Historical verification: **8 focused sync regressions and 180 full-suite tests passed (2 known elevation-path skips)**, build, and metadata check passed.
   - **AC-19/AC-20 fail-closed coverage (`bf5b636`, PR #29):** Runs AC-19 and AC-20 against the root `sync-megaman.ps1` script regardless of working directory and fails closed if missing (intentional missing-file test failed both checks before restoring script unchanged). Historical verification: **34 test files / 182 tests passed, 0 skips**, build, and metadata passed.
   - **Inherited Git config isolation (`48f21cb`, `44f329b`, PR #30 / `P0-04`):** Isolates Git sync subprocesses from inherited global/system/env Git config using a private empty regular config file per invocation for POSIX and Windows compatibility. Historical note: **initial PR #30 Windows CI failed in 10 sync tests with `E_INTERNAL` when using the Windows null-device path** before switching to the private empty regular config file. Historical verification: **11 focused tests and 185 full-suite tests passed (34 files, 0 skips)**, build, metadata, audit (0 vulnerabilities), and diff check passed; a two-workspace fixture verified no change to manual Git config or unrelated workspace.
   - **Conservative sync profile (`a9cee96`):** Restricts approval-gated sync to standard repository roots, matching checked-out branches, one validated credential-free HTTPS or native absolute local origin, and fast-forward-only updates (direct source pulls may not update remote-tracking refs), while preserving the public schema and `requires_approval: true`.

4. **Bounded Local Static Dependency Graph MVP (CodeGraph Phase 1)** (`8d8c3a0`, `4483c9c`, `d016679`, `976b783`) — **Merged on `main`; included in npm 0.3.0**
   - Adds `megaman-codegraph-index` CLI and read-only MCP tools `codegraph_lookup` and `codegraph_blast_radius` (bringing source `main` stdio MCP total to 11 tools; not present in published npm registry `v0.2.6`), with descriptor validation before reading bytes and Windows canonical fixture paths.

5. **Read-Only Remote MCP HTTP/SSE Transport & Gerdoo Staging Prep (Phase 2A)** (`7bd7088`, `4659ed0`, `71c3e77`, `71ac91f`, `67d25ac`) — **Merged in source; production deployment not independently verified**
   - Legacy `--http` loopback snapshot (4 read-only tools) and Phase 2A authenticated `MEGAMAN_TRANSPORT=http` HTTP/SSE transport (6 read-only tools: 4 snapshot + 2 codegraph queries) are merged in source (not in published npm registry `v0.2.6`); default stdio on `main` retains all 11 tools.
   - Startup pins the canonical workspace/graph root and rejects document directories resolving outside it; SQLite graph volume remains separate (`docs/REMOTE_MCP.md`).
   - Root `Dockerfile`, `gerdoo.json`, and runtime-generated AC-07 redaction fixtures prepare manual private synthetic staging import; private synthetic staging evidence is kept separate from production deployment status.

6. **PR #38 — Checkpoint-Store `saveCheckpoint` Canonical Containment (`MM-STITCH-PILOT-01`)** (`38a8458`, `dc1caaa`) — **Merged on `main` (2026-12-23)**
   - Validates `.megaman` and `.megaman/sessions` against the canonical workspace root before non-recursive creation and again before exclusive write (`O_WRONLY | O_CREAT | O_EXCL` + portable `O_NOFOLLOW ?? 0`), rejects symlinks/junctions/dangling links and target collisions with structured `E_PATH_FORBIDDEN`, and closes handles / cleans up partial newly created files in `finally`.
   - Includes Windows 8.3 short-path test canonicalization (`dc1caaa`). Historical verification: **3 focused handoff files (23 tests, 0 skips)**, **43 files / 265 tests passed (0 skips)**, build, metadata sync, `npm audit --audit-level=high` (0 high/critical; 1 pre-existing low), and `git diff --check` passed.

7. **PR #39 & PR #40 — Handoff `git-collector` Hardening & Conservative Read-Only Profile** (`427753b`, `9c1aac3`) — **Merged on `main` (2026-12-23)**
   - PR #39 (`427753b`) disabled executable Git config options and inherited global/system config in `src/handoff/git-collector.ts` and added `--no-ext-diff --no-textconv`.
   - PR #40 (`9c1aac3`) closed remaining local/inherited clean-filter canary paths by restricting the child environment, preflighting local config names before `status`/`diff`, rejecting alternate repository selectors and unsupported profiles, and omitting submodule inspection.
   - Historical PR #40 verification: **29 focused handoff tests**, **44 files / 271 tests passed (0 skips)** (initial run hit an inaccessible default npm cache; rerun with private workspace cache passed all tests), build, metadata (`v0.2.6` / 11 tools), and high-severity audit (1 pre-existing low) passed; post-merge CI (`51217505802`), Security (`51217505662`), and Pages (`51217505683`) are all green on `9c1aac3b9c74b361e4ecfe7ae89463d5529f386f`.

## Remaining Risks, Compatibility Trade-Offs & Open Trust Boundaries

- **Not a filesystem or OS sandbox / residual races:** Path containment (`saveCheckpoint`, RAG/WebUI/doc-read) is defense-in-depth for trusted local workspaces, not an OS/filesystem sandbox. `O_NOFOLLOW` guards only the final path component on POSIX (and falls back to `0` on Windows); concurrent local parent-directory replacement (**parent TOCTOU race**) remains outside this guard.
- **Git sync & collector compatibility trade-offs and open trust boundaries (`P0-04`):** Conservative profiles intentionally reject nonstandard local Git config, inherited repository/SSH selectors, **linked worktrees**, **global credential helpers**, **URL rewrites**, **LFS**, **checkout filters/settings**, **line endings**, **`safe.directory`**, and SSH/custom auth, and **omit submodule inspection**; direct source pulls may not update remote-tracking refs. Workflows requiring those must use separately reviewed manual Git. Origin/SSH authenticity, exact approved commit/tip binding, trusted host executables/filesystem, and concurrent config mutation remain outside this guard.
- **Security disposition (`P0-04`):** Checkpoint read and pre-auth rate-limit fixes merged in #44–#46; residual concurrent mutation, Git trust and heuristic scanner boundaries remain. See `docs/RELEASE_RISK_DISPOSITION_v0.3.0.md`.
- **Remote HTTP/SSE boundaries:** Single-workspace / single-corpus model (not multi-tenant; all token holders share one workspace). Legacy `--http` has no application-level auth; Phase 2A requires host-injected `MEGAMAN_AUTH_TOKEN`, TLS termination, and a separate read-only SQLite volume. Heuristic secret and prompt-injection scanners are not a substitute for manual review. Production deployment is not independently verified.
- **Windows runtime baseline:** Current Windows runtime outside CI remains unverified (`P0-01` / deferred `P1-01`). Published npm `0.3.0` bundles SOUL/CodeGraph and authenticated HTTP; the release-gate audit found zero vulnerabilities. Both published-package smoke workflows passed on hosted Windows and Ubuntu; this does not verify the current Windows runtime outside CI.

## Next Step (Proposed Roadmap & Open Owner Tracks)

See the dependency-aware proposed task list (**`P0-01` through `P0-04`**, **`P1-01` through `P1-03`**, plus the separate **Phase 2A deployment / Gerdoo validation** track) in `HANDOVER_SYSTEM_TRANSFER.md`.
- **Active documentation task:** align canonical status/state/handover with the recorded post-release snapshot; preserve immutable npm `0.3.0` and historical checkpoints. Original `P0-03` reconciliation PR #41 was merged (`22ffed6`); this follow-up does not alter its acceptance criteria.
- **Completed owner tracks:** recorded landing fixes through PR #57 and `0.3.0` package/release verification (`P1-02`, including full published smoke on both hosted platforms).
- **Remaining tracks:** `P0-04` Git trust/residual races remain open despite merged checkpoint-read and rate-limit fixes; `P1-01` Windows local runtime/recovery remains deferred; `P1-03` synthetic recovery/deduplication mechanics only, operational daemon not implemented; separate Phase 2A production/Gerdoo validation remains unverified.
