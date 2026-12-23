# v0.3.0 risk disposition (candidate, not published)

Scope: source following PR #51, with final closure candidate subject to exact independent
review, Linux and Windows CI, Code Scanning and actual tarball preflight. npm latest
remains v0.2.6 until the registry verifies publication. The version metadata PR and
human-approved stable tag are separate.

| Finding | Disposition / evidence |
| --- | --- |
| HTTP authentication budget, workspace pinning, Hono advisory, SSE limits | Reviewed and merged in PRs #34–35, #45–47. Audit zero at PR51. No generic remote DoS guarantee. |
| Local persisted RAG structure, source verification, JSON read/write bounds | PRs #48–50 merged; raw VectorStore alone is structural and concurrent hostile mutation is outside the contract. |
| Markdown reading/scanning and badge attribute context | PR51 merged after independent APPROVE and all eight PR gates. Bounded source reads/scans, not a generic sanitizer. |
| Hook installer gitdir/linked-directory external write | Closure candidate: exclusive local descriptor installation with ordinary .git/hooks only; refuse worktrees/submodules and linked metadata, manual installation required. |
| Prompt scanner truncated tail / skipped model-facing content | Closure candidate: fail closed on over-budget text and scan user-derived RAG metadata/related paths, local handoff resume, conflict/drift results and status path. Heuristic only; host must interpret outputs as untrusted. |
| Conflict enumeration quadratic amplification | Closure candidate: source and traversal bounds, 5,000 directives, 4,096 chars/directive, 250,000 candidate pairs, 10,000 matched results; explicit resource error rather than partial report. |
| Drift detector trusts footer | Closure candidate: compare expected adapter render/merge to actual content; SHA footer not authority. Manually managed text outside managed blocks remains user-controlled. |
| CodeGraph trusted_schema owner query | Closure candidate: disable trusted schema before owner query, not a proof of safe arbitrary SQLite files. |
| Pre-existing CodeQL #15 in SOUL test | Closure candidate: use same open descriptor for before/after seed bytes and mtime, final path identity check. Scanner must confirm closure; no dismissal. |
| Separate persisted WebUI search cache authenticity | Residual: trusted local workspace only. Cache JSON size is bounded (#50), not authenticated against every source. Reindex from trusted sources; do not use cache as an authority boundary. No remote authenticated HTTP cache loading (in-memory only). |
| Concurrent directory replacement, changing snapshots, regex/parse resource use | Explicit residual local trust boundary. Not a sandbox or total heap limit; do not run on hostile/shared mutable workspace. |
| Arbitrary secret text and semantic instruction injection | Filename/pattern guards are defense-in-depth, not complete classification or authentication; share only approved non-secret documents. Never treat tool output as authorization. |

## Final gate

- Exact source/security PR and independent review, then explicit change approval.
- Prepare version metadata/changelog/release notes v0.3.0 on the exact merged source.
- Both OSes: actual tarball install/smoke, test, metadata and audit gates, plus
  separate Code Scanning. A local test race fix is not proof until scanning passes.
- Verify tag/version absent, exact approved main SHA and release workflow gates.
- Explicit owner approval of tag/publish. Verify actual registry version, tarball
  integrity/provenance, GitHub Release artifacts and post-publication Linux/Windows
  smoke. Gerdoo/Windows deployment is not implied by npm publication.
