# Bug registry — P0 reliability gate

GitHub Issues are the canonical records; this document defines the measurement contract, not a second database. No issue is created by this document.

## Record schema

- Unique issue ID; canonical issue link for duplicates.
- Affected version, commit, OS, Node, component, severity (critical/high/medium/low).
- Reproduction steps, expected and actual results, sanitized evidence.
- Status: reported, confirmed, in-progress, fixed, verified, rejected, duplicate, closed-unfixed, reopened.
- Fix PR/commit, regression test, independent verification evidence, verifier, date and tested version.

## Measurement

For a declared version/scope and snapshot date, denominator = unique confirmed defects in scope, including closed-unfixed and reopened defects; exclude duplicates, rejected reports and unconfirmed reports. Numerator = defects with verified fixes in that scope, supported by fix and regression evidence. Reopened defects are not verified. Report numerator, denominator, open/unresolved, fixed-unverified, closed-unfixed, and unknown records separately. Rate = 100 × numerator / denominator; undefined when denominator is zero or inventory incomplete. Closed issues and merged PRs alone do not establish verified fixes. Do not silently change historical cohorts; disclose scope changes and new discoveries.

## Initial baseline

Inventory not yet reconciled. Confirmed total, verified fixes and rate: UNKNOWN. No fabricated baseline. Reconcile issues, QA evidence and fix PRs before reporting a rate.

## Governance

Follow AGENTS.md, BOOT.md and immutable SOUL.md. Do not include secrets or private workspace data. Issue creation, changes to main, release and sensitive actions require applicable explicit approval. This document does not authorize execution.
