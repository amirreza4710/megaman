# Megaman Central Core — Consolidated Architecture

- **MCP Runtime (`src/index.ts`, `src/tools/index.ts`)**: Exposes 9 tools (`read_megaman_doc`, `sync_megaman_branch`, `get_project_status`, `search_knowledge`, `get_related_notes`, `create_handoff`, `resume_latest_handoff`, `check_rule_drift`, `audit_rule_conflicts`) synced 1-to-1 with `mcp-manifest.json` and emitting events to `TelemetryEventBus` (`src/telemetry/event-bus.ts`).
- **CLI (`src/cli.ts`, `bin: megaman`)**: Exposes `index`, `ui [--port 4710] [--no-open]`, `sync [--targets ...]`, `doctor`, `lint`, and `handoff [create|resume]`.
- **Hardened WebUI (`src/webui/server/index.ts`, `src/webui/client/*`)**: Single `127.0.0.1`-locked HTTP server with DNS Rebinding Host/Origin guard, Path Traversal guard, CSP headers, SSE hub (`sse-hub.ts`), `/api/conflicts`, `/api/activity`, and a zero-dependency Vanilla HTML/CSS/JS 3-pane Obsidian-style dark-mode UI.
- **Packaging**: Single-step `tsc` build (`npm run build`), zero React/TSX dependencies, `.npmignore` aligned with `package.json` `files` whitelist.
