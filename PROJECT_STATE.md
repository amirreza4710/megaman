# Project State

## Active decisions

- `AGENTS.md` is the repository engineering contract.
- Packaged `SOUL.md` is the immutable authoritative bilingual behavioral constitution; workspace copies are ignored at runtime.
- `SOUL.local.json` is the only optional, ignored-by-Git local personalization mechanism and is limited to compatible Layer 2 preferences.
- Handoff files remain session state and are not duplicated into SOUL.
- Existing approval, path validation, prompt-injection, and package boundaries remain authoritative.
- `SOUL.local.md` is not a runtime format; structured `SOUL.local.json` remains the only local override because strict schema validation enforces Layer 2 isolation.
- The Cultural Trinity is documented through spoiler-free hooks: Arcane (reality ↔ technology), One Piece (crews and islands), and Naruto (practice and responsible growth), with Megaman Variable Weapon nostalgia as the core metaphor.
- `MEGAMAN_CLI_FLAVOR=1` is limited to human-readable handoff, doctor-warning, and sync-approval copy; JSON output, schemas, and exit codes remain unchanged.

## Open items

- Remediation validation completed; preserve the immutable packaged-SOUL decision.
- Localized README and responsive three-language demo cards are aligned with the mythology and two-layer SOUL model.
- Keep package version and release metadata unchanged until an explicit release task.

## Git sync follow-up candidate

- Local config must be in an explicit safe profile; legitimate nonstandard configurations require human-reviewed manual Git. The local preflight is not a sandbox for global config or concurrent changes.
- Approval is still required for every sync invocation. No automatically inferred grant.

## Elevation-test candidate (local branch)

- AC-19/AC-20 must fail closed when the root PowerShell source is absent. No change to the script, the sync runtime, permissions, dependency versions, or release metadata.

## P0-04 candidate decision (not adopted)

- Suppress host-global and inherited Git config overrides with an empty private regular config file within the tool's
  subprocess only. This may reject workflows depending on global auth,
  URL rewrites, LFS/checkout filters, line endings or safe-directory settings; use separately reviewed manual Git. The tool does not modify the parent Git configuration or other workspaces.
- Preserve approval and local preflight. Do not claim origin or SSH authenticity,
  race-free config or general process sandboxing. Independent Windows CI and
  owner review remain outstanding.


**Phase 2A (local review)** — [Authenticated HTTP/SSE](docs/REMOTE_MCP.md) exposes four snapshot tools and two read-only graph queries. Default stdio retains all 11 tools. No deployment.

**HTTP workspace isolation (local review)** — The authenticated service pins the graph root at startup and rejects document directories outside it. Keep the SQLite volume separate. See [deployment guidance](docs/REMOTE_MCP.md).


## Proposed conservative sync decision

Standard repository roots only; one credential-free HTTPS or native absolute local origin. SSH/custom authentication, linked worktrees and unsupported transports require separately reviewed manual Git; direct source pulls may not update remote-tracking refs. The child environment is restricted and branch must match. Origin identity, exact approved commit, trusted executable/filesystem and concurrent mutation remain outside this guard.

**Gerdoo import** — Build the private synthetic staging image from the root Dockerfile. AC-07 generates test credentials at runtime. See [manual setup](docs/REMOTE_MCP.md).

## Checkpoint-store save containment (MM-STITCH-PILOT-01 — Draft PR candidate)

- `saveCheckpoint` must keep writes strictly inside the canonical workspace's `.megaman/sessions/` directory: validate `.megaman` and `.megaman/sessions` before creation and again before write, reject symlinks/junctions/dangling links and target collisions with `E_PATH_FORBIDDEN` without leaking host paths, open exclusively (`O_WRONLY | O_CREAT | O_EXCL` + portable `O_NOFOLLOW ?? 0`), and close handles / remove partial newly created files in `finally`.
- Existing normal CLI/MCP handoff contracts, SOUL, stdio 11 / HTTP 6 tools, `promptScanner`, `requires_approval: true`, and package/dependency versions remain unchanged.
- Residual trust boundary: `O_NOFOLLOW` only covers the final path component on POSIX (not parent directories and not available on Windows); concurrent parent-directory replacement by a local process remains outside this guard and this is not a sandbox. Independent Windows/Ubuntu CI and CodeQL checks remain required before review readiness.

## Git collector conservative profile (candidate)

Remain fail-closed for unknown local Git config and inherited repository
selectors. Do not mutate Git config to bypass this check. The host may use
reviewed manual Git for nonstandard workspaces, LFS or submodules. Normal
handoff/doctor schemas and sync approval remain unchanged; no claim of race-free
filesystem containment or complete sandboxing.
