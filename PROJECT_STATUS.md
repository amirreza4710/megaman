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
- Final validation: build passed; ۳۱ test files passed with ۱ skipped file, ۱۶۵ tests passed with ۲ skipped; metadata sync and audit passed.

## Next step

Review the final diff and decide whether the interactive demo should expose the SOUL architecture in a future visual milestone.
