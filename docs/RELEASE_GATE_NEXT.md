# Release verification

Tag [v0.3.0](https://github.com/amirreza4710/megaman/tree/v0.3.0) points to `4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`. [npm 0.3.0](https://www.npmjs.com/package/@amirreza4710/megaman-mcp/v/0.3.0) includes SOUL.md, 11 default stdio tools and 6 opt-in authenticated read-only HTTP tools. [GitHub Release](https://github.com/amirreza4710/megaman/releases/tag/v0.3.0) is published; the npm and GitHub tarballs match byte-for-byte, SBOM and SHA256SUMS verified. [Release workflow](https://github.com/amirreza4710/megaman/actions/runs/51383003589) passed after the first registry propagation timeout. Published Linux tarball smoke passed; Windows candidate preflight passed (published Windows smoke is separate). Gerdoo production deployment remains unverified.

For subsequent versions require owner approval of the exact main commit before tagging.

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

## Checklist for future releases

- Verify the final security closure PR has merged with exact independent
  review and green gates; see RELEASE_RISK_DISPOSITION_v0.3.0.md. The trusted
  local host/workspace and concurrent mutation remain explicit boundaries.
- Prepare a separate version/changelog/release-notes/metadata PR on a clean base.
- Verify cross-platform actual candidate runs and review workflow changes;
  Linux local success is not proof that GitHub Actions or Windows passed.
- Verify exact tag is absent and intended commit is on main with all gates
  green; obtain owner approval of exact version and SHA before tag creation.
- Verify registry artifact/source provenance and release asset checksums after
  publication; never retry an already-published version.

## Verify an existing npm artifact

Run **Published Package Full Smoke** manually from Actions on `main`. Confirm the
stable version (without the v), peeled tag commit and registry tarball SHA-256
against independent release records. The defaults select 0.3.0. For a later
release, review its tag, lockfile, build and preflight first, then add the
approved tuple to `.github/scripts/prepare-published-smoke.mjs` in a reviewed PR.
Inputs alone cannot authorize a new revision.

Both hosted jobs use the same pinned registry archive. The detached tag checkout
supplies the original README, manifests, compiler and preflight. LF output is
explicit on both platforms. Each archived file must match before installation.
Inspect both logs for bin checks, exact tool discovery, representative calls,
health, unauthorized access and the approval flag. This does not invoke sync,
publish a release or deploy a service. It consumes runner time and registry
traffic. The separate **Published Package Bin Smoke** checks CLI resolution only.
