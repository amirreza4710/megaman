# Next release gate (candidate)

This is a release preparation change only. The current source version remains
0.2.6; the suggested next feature/security release is 0.3.0. Do not create a
stable tag until the release candidate is explicitly approved by the owner
with its exact main SHA and required checks.

## Dry verification before any tag

On an isolated checkout of the intended exact commit:

    npm ci
    npm run build
    npm test
    npm run sync:meta:check
    npm audit --audit-level=high
    npm run release:preflight

The candidate gate runs the same no-publish procedure on Ubuntu and Windows
via the reusable Release Candidate Preflight workflow, including every PR targeting main. It verifies actual tar
entries and bytes against the built checkout; it rejects missing, duplicate,
unexpected or linked files, including hidden/private artifacts. It installs
the exact local archive into a synthetic workspace with scripts disabled and
tests CLI, CodeGraph, stdio discovery/SOUL/status, authenticated HTTP loopback,
health, unauthenticated rejection and six-tool read-only allowlist. The
sync approval declaration is checked without invoking real sync.

The publish workflow uses only the verified archive and compares the registry
download bytes before reporting verified publication. Registry lookup failures
are not mistaken for a missing version. The Publish workflow invokes the GitHub Release workflow only after the registry artifact has been verified, eliminating the human-approval timeout race. It rechecks the artifact against the build and stages SBOM/checksums in a draft before publication. A rerun checks existing asset digests and never overwrites an ambiguous or mismatched asset. A digest conflict requires owner inspection; never delete an existing release/asset automatically. The metadata workflow
checks the selected ref and never commits directly to main.

## Remaining release readiness

- Merge reviewed landing/docs work and resolve remaining security risk
  disposition (checkpoint read containment, authenticated HTTP pre-auth rate
  limit, known low transitive advisory; trusted host/concurrent mutation remain
  explicit boundaries).
- Prepare a separate version/changelog/release-notes/metadata PR on a clean base.
- Verify cross-platform actual candidate runs and review workflow changes;
  Linux local success is not proof that GitHub Actions or Windows passed.
- Verify exact tag is absent and intended commit is on main with all gates
  green; obtain owner approval of exact version and SHA before tag creation.
- Verify registry artifact/source provenance and release asset checksums after
  publication; never retry an already-published version.
