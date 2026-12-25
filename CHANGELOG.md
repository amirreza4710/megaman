# Changelog

All notable changes to `megaman-mcp` are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Full release notes (auto-generated from commits) are available on
[GitHub Releases](https://github.com/amirreza4710/megaman/releases).

## [Unreleased]

## [0.3.1] - 2026-12-26

### Fixed
- Rule synchronization refuses handwritten, edited or unverifiable targets before changing any rule file; a verified managed CLAUDE.md block may be replaced while valid UTF-8 text outside it is retained byte-for-byte.
- Reject ambiguous markers or footers and invalid UTF-8; doctor rejects malformed canonical input and reports malformed targets as drifted, not healthy.
- Sync rechecks target bytes and identity before writes, refuses to overwrite a newly created target, and reports any completed targets after a late conflict. This is not a multi-file transaction or a guarantee against arbitrary concurrent writes.
- `megaman sync --help`, `-h`, unknown options and invalid target values do not write files; `--dry-run` only previews.
- Bound the CLI update-checker response read by its timeout and validate cached timestamps; validate persisted telemetry event shapes and WebUI search and activity input limits.

### Changed
- New generated rules preserve the complete LF-normalized canonical body, including trailing whitespace, and the existing SHA-256 convention. Exact current legacy renders can migrate; unverifiable legacy renders are refused. SHA-256 checks consistency, not authenticity.
- Replaced deprecated MCP tool registration with `registerTool()` without changing the tool list or approval declarations.
- Added offline exact-commit approval models and evidence validators; these are not wired into live Git synchronization.
- Expanded installed-package verification of handoffs, CodeGraph, read-only HTTP, RAG cache, WebUI and rule governance; bounded the post-publish registry verification retry.
- Updated repository documentation and the trilingual landing page, including local Vazirmatn, language-specific release notes and revisioned assets.

## [0.3.0] - 2026-12-23

### Added
- Added a bilingual `SOUL.md` behavioral constitution with immutable Layer 1, adaptive Layer 2, Observe → Propose → Confirm evolution, and an optional ignored `SOUL.local.json` override.
- Added spoiler-free Megaman mythology guidance: Variable Weapon System nostalgia, the Megabit → Megabyte → Megarecords naming scale, and Arcane / One Piece / Naruto newcomer hooks across the core docs and trilingual demo.
- Added a safe, read-only Soul loader with workspace-boundary, regular-file, size, secret, and prompt-injection guards, plus Vitest coverage.
- Added `AGENTS.md`, project status/state records, a backward-compatible BOOT contract, localized README references, and an interactive demo card for the two-layer SOUL model.
- Added regression coverage for RAG exclusion, packaged SOUL resolution, MCP integration, prompt-injection handling, and Layer 1 rendering.
- Added a bounded local static dependency graph MVP (CodeGraph Phase 1) with `megaman-codegraph-index` CLI and read-only `codegraph_lookup` / `codegraph_blast_radius` MCP tools (11 stdio tools in npm 0.3.0), including descriptor validation before reading bytes.
- Added opt-in read-only Streamable HTTP transport (`--http`, 4 snapshot tools) and Phase 2A authenticated read-only HTTP/SSE transport (`MEGAMAN_TRANSPORT=http`, 6 read-only tools: 4 snapshot + 2 codegraph queries) with startup workspace-root boundary pinning, separate SQLite volume guidance, and manual private synthetic Gerdoo staging setup (`Dockerfile`, `gerdoo.json`, `docs/REMOTE_MCP.md`; source merged, production deployment not independently verified).

### Changed
- Added opt-in `MEGAMAN_CLI_FLAVOR=1` one-line narrative footers only to human-readable handoff creation, doctor warning, and `sync_megaman_branch` approval copy; JSON outputs, schemas, and exit codes remain unchanged.
- Excluded `SOUL.md` from RAG/vector-memory indexing, hardened Loader reads with bounded file descriptors, configured the authoritative `SOUL.md` as a bundled npm 0.3.0 artifact, and removed duplicate Layer 1 rendering.
- Generated AC-07 redaction test credentials at runtime and removed external font CDN dependencies from the demo page.

### Fixed
- Bound checkpoint reads to the validated workspace descriptor and prevent linked checkpoint path escapes.
- Separate rejected authentication/preflight request budget from authenticated HTTP MCP rate budget; upgrade transitive Hono to 4.13.26.
- Require two-OS exact package smoke and reproducible release artifact checks, pin publish tooling, and never auto-push release metadata directly to main.
- Close the remaining release-review findings in the explicit hook installer, model-facing prompt scan budget and outputs, rule-conflict resource budget, managed rule drift verification, and CodeGraph SQLite trusted-schema ordering. Keep worktree/submodule hook installation manual.
- Bound WebUI Markdown source reads and full-workspace tree/reindex scans; preflight proposed edits against limits and restore HTML badges only in safe text context.
- Bound persisted RAG JSON cache reads before allocation and on growth (64 MiB vector/chunks; 8 MiB manifest/graph); reject oversize serialized writes before replacing prior files.
- Re-derive disk-loaded RAG chunks, metadata and vectors from readable Markdown before local MCP queries, even on a matching claimed source hash; replace forged entries and drop unverifiable source records.
- Reject structurally inconsistent local RAG vector caches, including orphaned, duplicate or missing chunks, clear stale cache data on failed load, and rebuild from workspace Markdown.
- Bound loopback WebUI SSE to 16 active streams, reject excess clients with HTTP 429, disconnect backpressured clients, and close streams on shutdown.
- Enforced symlink-safe canonical workspace containment across `TelemetryEventBus` (with Windows-compatible `ftruncateSync`), rule sync, `read_megaman_doc`, WebUI file API (rejecting symlinks, secrets, and `.git` paths), and RAG stores, plus serialized Windows vector store commits.
- Restrict approval-gated sync to ordinary repository roots, matching checked-out branches, one validated credential-free HTTPS or native absolute local origin, and fast-forward-only updates (direct source pulls may not update remote-tracking refs). Reject inherited repository/SSH selectors, linked worktrees, and unsupported transports; private/custom profiles require separately reviewed manual Git.
- Isolate sync from inherited global and injected Git configuration with a temporary empty regular config file (POSIX and Windows compatible, replacing the initial Windows null-device approach that failed Windows CI); global credential helpers, URL rewrites, LFS/checkout filters, line-ending settings, and `safe.directory` no longer apply to the tool. Nonstandard/auth-dependent workflows require a reviewed manual flow; ordinary Git configuration is not changed.
- Reject nonstandard repository-local Git configuration before an approval-gated sync, including executable filters, drivers, helpers, and config includes; suppress unsafe pull output while acknowledging possible workspace changes.
- Run AC-19 and AC-20 against the root PowerShell sync script; fail closed if the script is missing instead of silently skipping the security gate.
- Harden `saveCheckpoint` in `src/handoff/checkpoint-store.ts` (PR #38, `MM-STITCH-PILOT-01`) to validate each parent directory (`.megaman` and `.megaman/sessions`) against the canonical workspace root before creation and again before write, reject symlinks/junctions/dangling links and file collisions with `E_PATH_FORBIDDEN`, and create checkpoints via exclusive safe open (`O_WRONLY | O_CREAT | O_EXCL` plus portable `O_NOFOLLOW ?? 0`) with handle closure and partial-file cleanup in `finally`.
- Harden `src/handoff/git-collector.ts` (PR #39 and PR #40) to disable executable Git config options (`--no-ext-diff`, `--no-textconv`), isolate global/system Git config via a private empty regular file, restrict the child environment, preflight local Git config names fail-closed, reject alternate repository selectors and unsupported profiles, and omit submodule inspection while preserving ordinary handoff/doctor behavior.

## [0.2.6] - 2026-12-19

### Changed
- Improved beginner-facing CLI help: `megaman`, `megaman help`, `megaman --help`, and `megaman -h` now show command descriptions, important options, a recommended first-run path, and practical examples.

## [0.2.5] - 2026-12-08

### Added
- Full conflict scan (Phase 2): recursive discovery of rule files (`.cursor/rules/`, `.claude/`, subfolders, `*.mdc`, `.cursorrules`), Persian rule detection (همیشه/هرگز, باید/نباید and 6 more pairs, with ی/ک and ZWNJ normalization), paraphrase detection via concept matching, per-conflict `recommendation` with `Keep:` / `Fix:` guidance printed by `megaman lint`, and hash-missing drift reported as `drifted` instead of `untracked`. Generated adapter targets are excluded from the scan (derived from the real adapters, so `CLAUDE.md` and `.agent/rules/megaman-core.md` are no longer triple-reported).

### Fixed
- Concept matches no longer depend on whether `similarityThreshold` was passed explicitly (follow-up to the Codex review note on PR #10): the same threshold value now behaves the same passed or not.

## [0.2.4] - 2026-12-08

### Added
- Native update checker (`megaman update` + `< 0.2.3` enforcement).
- Auto-handoff trigger (`megaman doctor --pre-exit` / `--pre-commit`) and opt-in pre-commit hook installer (`--install-pre-commit-hook`).
- Richer handoff brief (`failingTests`, `openTodos`, `changedFilesCount`, `headSha`) and honest `STALE` resume detection.
- Incremental re-indexing in `search_knowledge` for modified `.md` files.

### Fixed
- Windows CRLF normalization in `scripts/sync-release-metadata.mjs` and `.gitattributes` (`eol=lf`).
- Resolved CodeQL security & file-system race alerts (YAML backslash escaping, atomic writes, `ENOENT` handling, semver cache validation).

## [0.2.3] - 2026-12-08

### Fixed
- Remove personal docs from npm package, remove `PACKAGE_ROOT` fallback in sync and doc-read, remove default handoff wikilinks.
- Remove all traces of a private client project from public docs and examples.

### Added
- Zero-CDN local `.md-badge` pill rendering for GitHub README HTML badges in WebUI preview (`extractHtmlBadges` in `src/webui/client/markdown-script.ts`).

### Fixed
- Refactored `.github/workflows/deploy-pages.yml` into the official 2-job (`build` + `deploy`) GitHub Pages pattern to eliminate `Multiple artifacts named "github-pages"` failures on re-runs.

### Changed
- Synced landing page (`docs/index.html`) version badges and documentation to `v0.2.2`.

## [0.2.2] - 2026-12-04

### Changed
- Upgraded Obsidian WebUI Markdown preview renderer (`src/webui/client/markdown-script.ts`) with GFM tables (`<thead>`/`<tbody>`), standard/local/external link rendering with strict XSS protocol guard (`javascript:`/`data:`/`vbscript:` blocked), styled inline file/license badges for non-`.md` relative links, RTL Arabic/Persian blockquotes with inline formatting and logical padding, clean stripping of raw HTML layout wrappers (`<div>`/`<p>`/`<br>`) without weakening XSS escaping, and clean Connections tab labels (stripping wrapping backticks).

## [0.2.1] - 2026-12-04

### Fixed
- CLI immediate exit bug (`megaman ui` staying alive with `SIGINT`/`SIGTERM` shutdown and symlink-safe entrypoint), Windows `EACCES`/`EADDRINUSE` automatic port fallback with dynamic Host/Origin security sync, Windows CRLF/UTF-8 BOM frontmatter parsing in WebUI Preview, sidebar Markdown escape cleanup, and Connections tab `[object Object]` & duplicate/self-match RAG neighbors.

### Changed
- Obsidian-grade WebUI overhaul (Properties card, Preview/Split/Edit switcher, Global/Local 2D Knowledge Graph with label de-overlapping, dark scrollbars, clean wikilink/ghost chips), updated README SVG banner to `v0.2.1`, and refreshed `THREAT_MODEL.md`, `SECURITY.md`, and `SECURITY_ABUSE_CASES.md` for `v0.2.x`.

## [0.2.0] - 2026-12-04

### Added
- **Local RAG & Obsidian WebUI (`megaman ui`)**: Local vector indexing (`.megaman/vectors/`), markdown graph resolution, and a 3-pane Obsidian-style dark-mode UI served on `127.0.0.1` with live SSE updates (`/api/activity`, `/api/conflicts`).
- **Git Handoff (`create_handoff` / `resume_latest_handoff`)**: Structured session handoff checkpoints backed by Git state collection.
- **Multi-IDE Sync (`megaman sync` / `megaman doctor`)**: Rule synchronization and drift detection across Cursor, Windsurf, Claude Code, Copilot, and Antigravity.
- **Conflict Linter (`megaman lint` / `check_rule_drift` / `audit_rule_conflicts`)**: Automated detection of rule drift and contradictions.
- **9-Tool MCP Suite & `megaman` CLI**: Full 9-tool MCP runtime synced 1-to-1 with `mcp-manifest.json` and `TelemetryEventBus`, plus `index`, `ui`, `sync`, `doctor`, `lint`, and `handoff` CLI commands.

### Changed
- Consolidated WebUI into modular `src/webui/server/*` and `src/webui/client/*` with zero React/TSX dependencies and single-step `tsc` build.
- Aligned `.npmignore` with `package.json` `files` whitelist so `server.json` and `mcp-manifest.json` are included in the published tarball.

### Security
- Hardened local WebUI HTTP server with `127.0.0.1` binding, DNS Rebinding Host/Origin guard, Path Traversal guard, and CSP headers.

## [0.1.6] - 2026-12-03

### Fixed
- `read_megaman_doc` now resolves whitelisted documents from workspace root, `docs/`, or bundled package files (fixes `E_INTERNAL` when run via `npx` outside the repo)
- `serverInfo` and `get_project_status` now read package name and version dynamically from the bundled `package.json`
- Bundled `BOOT.md`, `MEGA_RECORDS.md`, `CHANGELOG.md`, and `MCP_MEGA_PROMPT.md` in the published npm tarball

## [0.1.5] - 2026-12-02

### Changed
- Migrated package scope to `@amirreza4710/megaman-mcp`
- First release published via npm Trusted Publishing (OIDC) with provenance (`trust id: 523a6fa5-6eef-4670-ae64-622a4521dd2b`)

## [0.1.4] - 2026-12-02

### Changed
- Removed `registry-url` from `actions/setup-node` in `publish.yml` so npm OIDC Trusted Publishing runs without dummy `_authToken`
- First release published via npm Trusted Publishing (OIDC) with provenance

## [0.1.3] - 2026-12-02

### Changed
- Upgraded `npm` to `latest` (`>=11.5.1`) in `publish.yml` for OIDC Trusted Publishing
- First release published via npm Trusted Publishing (OIDC) with provenance

## [0.1.2] - 2026-12-02

### Changed
- Fixed bash quoting in `publish.yml` (`Extract version` step)
- First release published via npm Trusted Publishing (OIDC) with provenance

## [0.1.1] - 2026-12-02

### Changed
- CI migrated to Node 22 (`vitest` 5 requires `>=22.12.0`)
- `@types/node` updated to `^22.12.0`

## [0.1.0] - 2026-12-02

### Added
- Initial MCP Server release
- Tools: `read_megaman_doc`, `sync_megaman_branch`, `get_project_status`
- Resources: `megaman://docs/{docName}`
- Installable via `npx -y megaman-mcp`

### Security
- SSDLC/SPLC phase 0-7 complete (release automation + CycloneDX SBOM)
- Threat model (STRIDE + OWASP LLM) in `THREAT_MODEL.md`
- 26 abuse cases (AC-01..AC-26) with automated tests
- CodeQL + `npm audit` + Gitleaks as hard CI gates
- OIDC Trusted Publishing (no long-lived npm token)
- Dependabot alerts resolved (bumped `zod` to v4 `>=4.6.7`, SDK 1.32+ peer-compatible; `vitest >=5.1.2`)

[Unreleased]: https://github.com/amirreza4710/megaman/compare/v0.3.1...HEAD
[0.3.1]: https://github.com/amirreza4710/megaman/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/amirreza4710/megaman/compare/v0.2.6...v0.3.0
[0.2.6]: https://github.com/amirreza4710/megaman/compare/v0.2.5...v0.2.6
[0.2.5]: https://github.com/amirreza4710/megaman/compare/v0.2.4...v0.2.5
[0.2.4]: https://github.com/amirreza4710/megaman/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/amirreza4710/megaman/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/amirreza4710/megaman/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/amirreza4710/megaman/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/amirreza4710/megaman/compare/v0.1.6...v0.2.0
