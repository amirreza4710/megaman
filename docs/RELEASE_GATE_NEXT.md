# Release verification

Tag [v0.3.0](https://github.com/amirreza4710/megaman/tree/v0.3.0) points to `4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`, and the published [npm 0.3.0](https://www.npmjs.com/package/@amirreza4710/megaman-mcp/v/0.3.0) tarball SHA-256 is `f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2`. It includes `SOUL.md`, 11 default stdio tools, and 6 opt-in authenticated read-only HTTP tools. [GitHub Release](https://github.com/amirreza4710/megaman/releases/tag/v0.3.0) is published; the npm and GitHub tarballs match byte-for-byte, with SBOM and `SHA256SUMS.txt` verified. In the official OIDC [Publish to npm run](https://github.com/amirreza4710/megaman/actions/runs/51383003589), attempt 1 published `0.3.0` to npm before the post-publish visibility gate timed out, and attempt 2 skipped repeat publication and passed verification; PR #58 subsequently merged bounded registry propagation retries (`.github/scripts/wait-for-published-package.mjs`). P1-02 is complete: PR #59 merged to `main` (`2f4c07610072a5af23acc137ce53a895a3695a9b`, 7/7 post-merge checks green), and both published `0.3.0` cross-platform smoke workflows passed on Ubuntu and Windows — bin-only smoke ([run 51402618155](https://github.com/amirreza4710/megaman/actions/runs/51402618155)) and full published smoke ([run 51409427666](https://github.com/amirreza4710/megaman/actions/runs/51409427666)). The historical `main` snapshot at the time of P1-02 evidence (`2f4c07610072a5af23acc137ce53a895a3695a9b`) is ahead of the published `0.3.0` tag (`4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`) across workflows, scripts, tests, landing, and docs; runtime `src/` and dependencies did not change, and no version bump has been published. Gerdoo production deployment remains unverified.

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
via the reusable Release Candidate Preflight workflow (triggered on PRs targeting `main`, manual `workflow_dispatch`, and reused via `workflow_call` during `Publish to npm`). It verifies actual tar
entries and bytes against the built checkout; it rejects missing, duplicate,
unexpected or linked files, including hidden/private artifacts. It installs
the exact local archive into a synthetic workspace with scripts disabled and
tests CLI, CodeGraph, stdio tool discovery (`11` tools) plus representative calls (`get_project_status`, `read_megaman_doc` for `SOUL.md`), authenticated HTTP loopback,
health (`200`), unauthenticated rejection (`401`), and six-tool read-only HTTP discovery plus a representative `get_project_status` call (verifying tool discovery and representative calls, not executing all 17 tools). The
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
  publication; never republish an already-published version (a rerun is only
  for verify/finalize without republishing).

## Verify an existing npm artifact

Three distinct verification paths exist and must not be conflated:

- **Release Candidate Preflight** (`.github/workflows/release-preflight.yml`): pre-tag candidate gate that runs on PRs targeting `main` or manual `workflow_dispatch`, and is reused via `workflow_call` during `Publish to npm`, packing and verifying a local checkout archive on `ubuntu-24.04` and `windows-latest`.
- **Published Package Bin Smoke** (`.github/workflows/published-package-smoke.yml`): manual `workflow_dispatch`, bin-only verification of published npm CLI/bin resolution on `ubuntu-24.04` and `windows-latest`.
- **Published Package Full Smoke** (`.github/workflows/published-package-full-smoke.yml`): manual `workflow_dispatch` on `main` (`refs/heads/main`) requiring the reviewed `(version, commit, sha256)` tuple validated against `.github/scripts/prepare-published-smoke.mjs` before exercising the installed published archive on both `ubuntu-24.04` and `windows-latest`.

Run **Published Package Full Smoke** manually from Actions on `main` (`refs/heads/main`). Confirm the
stable version (without the `v`), peeled tag commit, and registry tarball SHA-256
against independent release records. The workflow defaults select `0.3.0`
(`commit: 4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`,
`sha256: f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2`). For a later
release, review its tag, lockfile, build, and preflight first, then add the
approved tuple to `.github/scripts/prepare-published-smoke.mjs` in a reviewed PR.
Inputs alone cannot authorize a new revision.

Both hosted jobs use the same pinned registry archive. The detached tag checkout
supplies the original README, manifests, compiler, and preflight. LF output is
explicit on both platforms. Each archived file must match before installation.
Inspect both logs for bin checks, exact tool discovery (`11` stdio / `6` HTTP) and representative calls (not executing all 17 tools),
health, unauthorized access, and the approval flag. This does not invoke sync,
publish a release, or deploy a service. It consumes runner time and registry
traffic.

### Verified `0.3.0` post-release evidence

- **Published `0.3.0` artifact vs historical `main` snapshot**: published package is tag `v0.3.0` (`4c3d2bdbe394e594948bc14a4a51e2c3e67469bf`, archive SHA-256 `f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2`); historical `main` snapshot at the time of P1-02 evidence is `2f4c07610072a5af23acc137ce53a895a3695a9b` (P1-02 / PR #59 merged, 7/7 post-merge checks green; diff from `v0.3.0` spans workflows, scripts, tests, landing, and docs, while runtime `src/` and dependencies did not change).
- **Official OIDC publish (`Publish to npm`)**: [run 51383003589](https://github.com/amirreza4710/megaman/actions/runs/51383003589) — attempt 1 published `0.3.0` (visibility gate timed out); attempt 2 skipped repeat publish and passed verification. PR #58 merged bounded propagation retry (`.github/scripts/wait-for-published-package.mjs`).
- **Published `0.3.0` bin-only smoke (`Published Package Bin Smoke`)**: [run 51402618155](https://github.com/amirreza4710/megaman/actions/runs/51402618155) — both `ubuntu-24.04` and `windows-latest` `SUCCESS`.
- **Published `0.3.0` full smoke (`Published Package Full Smoke`)**: [run 51409427666](https://github.com/amirreza4710/megaman/actions/runs/51409427666) — Windows job `158849397832` (`SUCCESS`) and Ubuntu job `158849398110` (`SUCCESS`). Both job logs verified:
  - Tag commit `4c3d2bdbe394e594948bc14a4a51e2c3e67469bf` (`v0.3.0`) and archive SHA-256 `f3bbf5c85a04e094841523bb47abd19db0c872a18cefe727bf96fbc7807528a2`
  - `67` files, `3` bins, tool discovery for `11` stdio tools and `6` HTTP tools plus representative calls (not executing all 17 tools), health `200`, unauth `401`, `approvalPreserved: true`, `actualRelease: false`, platforms `linux` and `win32`
- **Unchanged boundaries**: owner exact-tag approval remains required for any future release; no repeat publish and no actual sync are performed; Gerdoo production deployment remains unverified.
