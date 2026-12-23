# Project Status

## Current milestone

Megaman v0.2.6 is the baseline. The SOUL architecture milestone provides an immutable packaged bilingual behavioral constitution, optional validated local Layer 2 preferences, and safe loader tests without changing public API or package versions.

## Verification evidence

- Baseline branch: `main`
- `requires_approval: true` for `sync_megaman_branch`: preserved
- Package dependency versions: unchanged
- `SOUL.md` is excluded from RAG collection and watcher indexing.
- The authoritative `SOUL.md` is included in the npm package; `SOUL.local.json` remains excluded.
- Workspace `SOUL.md` copies are ignored at runtime and cannot override the packaged constitution.
- Descriptor-based bounded SOUL reads, MCP integration tests, and render deduplication are implemented.
- Final validation: build passed; ۳۱ test files passed with ۱ skipped file, ۱۶۵ tests passed with ۲ skipped; metadata sync, `npm audit --audit-level=high`, and `git diff --check` passed.
- Narrative audit completed: `SOUL.local.json` is explicitly the only runtime local override; `SOUL.local.md` is unsupported. Core mythology, naming scale, spoiler-free newcomer hooks, active-language token notes, trilingual README guidance, responsive three-language demo cards, and bounded CLI/MCP flavor copy are synchronized.

## Next step

Open the PR review for the narrative/demo completion while preserving package version `0.2.6` and all MCP/CLI security contracts.

## Post-merge #27 follow-up (local candidate)

- Base `2f0cfcf`: benign local filter canary reproduced execution despite the original overrides. The candidate preflights local configuration keys, rejects nonstandard configuration before pull, and clarifies that blocked output is not rollback. Local Linux verification: 8 focused sync regressions and 180 full-suite tests passed (2 known elevation-path skips); build and metadata check passed. Windows and independent CI for this candidate remain unverified; no release or merge.

## Security regression coverage candidate — 2026-12-21

- Reapplied the AC-19/AC-20 path correction on merged PR #28 base `25f7f01`; the tests resolve the root PowerShell script independently of the working directory.
- Local cloud Linux: 34 test files / 182 tests passed, no skips; the intentional missing-file test failed both checks, then the original script was restored unchanged. Build and metadata passed. This remains an unmerged candidate pending independent CI.

## P0-04 inherited Git config candidate — 2026-12-21

- Base: merged #29 `bf5b636`. Two synthetic local marker tests failed on
  the baseline, then passed after isolating global/config-env sources.
- Initial PR #30 Windows CI failed in 10 sync tests with E_INTERNAL when using the Windows null-device path. The candidate now uses a private empty regular config file per invocation; Windows re-verification is required. Local Linux verification: 11 focused tests and 185 full-suite tests (34 files, no skips), build, metadata, audit (0 vulnerabilities) and diff check passed.
- The existing local allowlist and per-invocation approval contract remain.
  Local only; no live sync, remote change, Windows validation or release.
- Independent review: confirm compatibility trade-off for repositories using
  global credential helpers/URL rewrites, LFS and checkout settings; a two-workspace fixture verifies no change to manual Git config or unrelated workspace. Origin/SSH and concurrent mutation
  remain open trust boundaries.


**Phase 2A (local review)** — [Authenticated HTTP/SSE](docs/REMOTE_MCP.md) exposes four snapshot tools and two read-only graph queries. Default stdio retains all 11 tools. No deployment.

**HTTP workspace isolation (local review)** — The authenticated service pins the graph root at startup and rejects document directories outside it. Keep the SQLite volume separate. See [deployment guidance](docs/REMOTE_MCP.md).


## Conservative sync profile (isolated candidate)

The follow-up rejects inherited Git repository/transport selectors and unsupported origins, requires the checked-out branch to match, and permits only fast-forward-only updates from the validated direct source. The public schema and approval flag are unchanged. Independent Windows and Code Scanning checks, host compatibility and owner review are required before adoption. No actual remote sync or release.

**Gerdoo import** — Build the private synthetic staging image from the root Dockerfile. AC-07 generates test credentials at runtime. See [manual setup](docs/REMOTE_MCP.md).

## Checkpoint-store save containment candidate (MM-STITCH-PILOT-01)

- Base: `67d25ac8efc3a7b3acadd76782f337a25a65131d` (`main`). Reproduced symlink escape in a disposable synthetic fixture where linked `.megaman` or `.megaman/sessions` caused `saveCheckpoint` to create directories or write files outside the workspace.
- Fix scoped strictly to `src/handoff/checkpoint-store.ts` `saveCheckpoint`: validates each parent directory before non-recursive creation and again before write against the canonical workspace root, rejects symlinks/junctions/dangling links and file/target collisions with structured `E_PATH_FORBIDDEN`, creates checkpoints exclusively (`O_WRONLY | O_CREAT | O_EXCL`, plus `O_NOFOLLOW` on POSIX with `0` fallback on Windows), and closes handles / cleans up partial newly created files in `finally`.
- Local Linux verification: 3 focused handoff test files (23 tests, 0 skips), `npm run build`, full suite `npm test` (43 test files / 265 tests passed, 0 skips), `npm run sync:meta:check`, `npm audit --audit-level=high` (0 high/critical; 1 pre-existing low), and `git diff --check` passed.
- Residual risk: defense-in-depth, not a filesystem sandbox; `O_NOFOLLOW` does not protect parent directory components against concurrent local parent replacement. Independent Windows/Ubuntu CI and CodeQL code-scanning checks are required before marking the Draft PR ready.

## PR #39 independent security follow-up (isolated candidate)

Merged PR #39 blocks several executable Git config paths but the exact merged
source still ran local and inherited-config synthetic clean-filter canaries.
Candidate restricts the child environment, preflights local config names before
status/diff, rejects alternate repository selectors and unsupported profiles,
and avoids submodule inspection. No live Git sync or target-host change.
Local build, focused handoff (29/29), full suite (271/271, 44 files),
metadata (v0.2.6 / 11 tools) and high-severity audit passed. The full suite
initially hit an inaccessible default npm cache; rerun with private workspace
cache passed all tests. One existing low advisory remains. Independent Windows
CI and Code Scanning are still required; this is a candidate, not a shipped fix.
