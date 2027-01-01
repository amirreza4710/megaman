<p align="center">
  <img src="assets/banner.svg" alt="Megaman Central Core — One Shared Brain for Every AI Tool" width="100%" />
</p>

<p align="center">
  <a href="README.md">🇮🇷 فارسی</a> &nbsp;|&nbsp;
  <a href="README.ar.md">🇸🇦 العربية</a> &nbsp;|&nbsp;
  <strong>🇬🇧 English</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@amirreza4710/megaman-mcp"><img src="https://img.shields.io/npm/v/@amirreza4710/megaman-mcp" alt="npm version" /></a>
  <a href="https://github.com/amirreza4710/megaman/actions/workflows/security.yml"><img src="https://github.com/amirreza4710/megaman/actions/workflows/security.yml/badge.svg" alt="Security CI" /></a>
  <img src="https://img.shields.io/badge/provenance-OIDC-blue" alt="OIDC Provenance" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" /></a>
</p>

# Megaman Central Core

**A local MCP server and CLI for Markdown knowledge, rule synchronization, and secure Git handoffs**

**Megaman Central Core** is an open-source npm package and local-first developer core providing an MCP server and CLI for Markdown indexing/search, cross-editor rule synchronization, conflict linting, and Git-based handoffs. It can serve as a building block in larger workflows and orchestrations alongside MCP clients and hosted tools; its core does not depend on an external service and does not send workspace data away.

## What's New in `<!-- MEGAMAN:VERSION -->v0.3.1<!-- /MEGAMAN:VERSION -->` (Local-First Suite)

> 11 tools over stdio by default. Enable authenticated HTTP explicitly for 6 read-only tools. The package includes SOUL.md. Node.js 22+ · CodeGraph SQLite · Node.js 22.13+. Check the installed version before using these features. [npm registry](https://www.npmjs.com/package/@amirreza4710/megaman-mcp) · [MEGAMAN_TRANSPORT=http](docs/REMOTE_MCP.md)
>
> Source version and published npm version may differ. Do not run rule synchronization with npm 0.3.0. Verify that the installed version includes the fix (0.3.1 or later) before use.
>
> **HTTP (6)** — `get_project_status`, `read_megaman_doc`, `search_knowledge`, `get_related_notes`, `codegraph_lookup`, `codegraph_blast_radius`.

- **Local RAG + Obsidian WebUI (`megaman ui`)**: Local vector search, 2D Knowledge Graph, RTL/LTR support, auto port fallback, and a 3-pane Obsidian-style dark-mode UI served on `127.0.0.1` with zero external CDNs, live SSE updates, DNS Rebinding, and Path Traversal guards.
- **Optional CodeGraph (`megaman-codegraph-index`)**: After installing the package, run the standalone command from the workspace root; `megaman-codegraph-index --help` only shows usage. Requires Node.js 22.13+. Unlike `megaman index`, which indexes Markdown knowledge, this builds a local, incomplete code-module graph. Re-index after code changes; aliases and parts of JSX/TSX are unsupported. Query the bounded snapshot with `codegraph_lookup` and `codegraph_blast_radius`.
- **Git Handoff**: Create and resume structured session handoffs across agents and branches (`create_handoff` / `resume_latest_handoff`).
- **Multi-IDE Sync (`megaman sync`)**: Synchronize rules across Cursor, Windsurf, Claude Code, Copilot, and Antigravity.
- **Explicit approval for sync**: The mutating `sync_megaman_branch` tool is marked `requires_approval: true` in the manifest and must be approved by the host before invocation.
- **Conflict Linter (`megaman lint`)**: Detect rule drift and contradictions (`check_rule_drift`, `audit_rule_conflicts`).
- **11 MCP Tools & `megaman` CLI (`megaman-mcp` + `megaman`)**: Full MCP toolset (`read_megaman_doc`, `sync_megaman_branch`, `get_project_status`, `search_knowledge`, `get_related_notes`, `create_handoff`, `resume_latest_handoff`, `check_rule_drift`, `audit_rule_conflicts`, `codegraph_lookup`, `codegraph_blast_radius`) synced with `mcp-manifest.json` plus `index`, `ui`, `sync`, `doctor`, `lint`, and `handoff` CLI commands.

## Core Pillars

| File | Role & Responsibility |
|---|---|
| [`BOOT.md`](BOOT.md) | Universal Bootloader, instant boot directives, and cross-device/cross-agent sync architecture |
| [`MEGA_RECORDS.md`](MEGA_RECORDS.md) | Philosophical core, inspiration triad (`Arcane` / `One Piece` / `Megaman`), and 5-stage chain of thought |
| [`AGENT_STYLE.md`](AGENT_STYLE.md) | 3-satellite crew (`Megabit`, `Megabyte`, `Megarecords`), 3-path routing, and Token Economy policy |
| [`VISUAL_MATRIX.md`](VISUAL_MATRIX.md) | 8-component visual identity matrix and dual-world palette (`Zaun / Piltover`) |
| [`ISLAND_TEMPLATE.md`](ISLAND_TEMPLATE.md) | Island Isolation law and 6-layer architecture canvas |
| [`HANDOVER_SYSTEM_TRANSFER.md`](HANDOVER_SYSTEM_TRANSFER.md) | Live project state, frozen checkpoints, and active roadmap |
| [`SOUL.md`](SOUL.md) | Official packaged bilingual constitution with immutable Layer 1; only validated Layer 2 fields are customizable through local `SOUL.local.json` |
| [`sync-megaman.ps1`](sync-megaman.ps1) | Local and cloud synchronization script |

## The Megaman Core, Naming Scale, and Newcomer Hooks

Megaman carries the nostalgia of a **Variable Weapon System**: choose the right tool for each stage while keeping the moral core and human agency stable. The satellite names form a practical scale: `Megabit` is the unit of strategy and critique, `Megabyte` is the unit of executable delivery, and `Megarecords` is the accumulated project memory.

For newcomers, the Cultural Trinity is spoiler-free and easy to enter: `Arcane` is a bridge between lived problems and advanced technology; `One Piece` is a model for complementary crews and independent islands; and `Naruto` is a reminder that practice and responsible growth compound over time.

### SOUL Core Pillars and Local Override

`SOUL.md` is the **packaged** behavioral constitution: its ethical and security Layer 1 is immutable, while Layer 2 holds a generic starter profile. Layer 2 evolves only through **Observe → Propose → Confirm**. If local tailoring is needed, create only `SOUL.local.json` in the workspace. It is optional, Git-ignored, and validated by the strict Zod schema. `SOUL.local.md` is not a runtime format because free-form text cannot enforce the Layer 2 boundary. Local configuration can never override Layer 1, approval, security, or the `AGENTS.md` repository contract.

## Install as MCP Server

> Releases are signed with npm provenance via OIDC and include a CycloneDX SBOM (`sbom.cdx.json`). See [`THREAT_MODEL.md`](THREAT_MODEL.md) and [`SECURITY.md`](SECURITY.md).
> 🌐 **Interactive Guide & 10s Live Demo:** [https://amirreza4710.github.io/megaman/](https://amirreza4710.github.io/megaman/)

### Prerequisites
- Node.js 22+

### Local stdio (Workspace root)

The local stdio server uses its process working directory at launch; it does not automatically select the Git root or the project open in your IDE. Set the server launch directory to the intended project root using your host's supported configuration. Before reading project documents, searching, indexing, or syncing, call the read-only `get_project_status` tool and verify its `cwd`. If the path differs, correct the host configuration and restart the server; opening a project in an IDE alone does not guarantee this directory. Run CLI commands from the same root.

The local stdio `get_project_status` check does not edit project source, but records the tool name in the local activity log `.megaman/activity.jsonl`. This generated file may appear in `git status --short` if not ignored. It is local activity, not external telemetry; review generated-state ignore rules without hiding source or user-authored notes.

### Audited setup (Verified install)

For work where supply-chain reproducibility matters, run these commands one at a time in a new, empty, private directory separate from the project workspace before launching MCP. Version 0.3.1 is an example of a published release; review the specific version before use. Stop before launching MCP if installation, signature verification, audit, or the version check fails.

```bash
npm init -y
npm pkg set private=true --json
npm install --ignore-scripts --save-exact --audit=false --fund=false --registry=https://registry.npmjs.org @amirreza4710/megaman-mcp@0.3.1
npm audit signatures --registry=https://registry.npmjs.org
npm audit --omit=dev --registry=https://registry.npmjs.org
node -p "require('./node_modules/@amirreza4710/megaman-mcp/package.json').version"
```

See [npm's provenance verification guide](https://docs.npmjs.com/viewing-package-provenance/). A clean audit does not guarantee the absence of all vulnerabilities. Pinning the top-level version alone does not pin transitive dependencies; retain this directory's `package-lock.json` and reinstall with `npm ci --ignore-scripts --registry=https://registry.npmjs.org`, followed by signature verification and audit. Review version upgrades separately rather than upgrading automatically.

In the host's stdio settings, use `node` with the absolute path to `node_modules/@amirreza4710/megaman-mcp/dist/index.js` under that installation directory, and configure cwd to the intended project root. Check `get_project_status` after startup. The quick npx examples below use a floating version, not this audited installation. A published package may differ from main.

**Optional Git hook:** The `--install-pre-commit-hook` installer currently generates the floating command `npx -y @amirreza4710/megaman-mcp doctor --pre-commit`, which is not bound to this audited installation and may resolve or download a different version. For audited installs, do not use the automatic hook installer. If a hook is needed, review the existing hook without overwriting it and invoke the trusted absolute Node executable with the absolute path to `node_modules/@amirreza4710/megaman-mcp/dist/cli.js` from this verified installation, passing `doctor --pre-commit` from the project root. Preserve other guards and ensure a nonzero exit still blocks the commit. The local CLI may still check for update notifications; this is not a guarantee of offline execution.

### Method 1 — Let Your AI Install It (15 seconds)
Copy and paste this prompt into Cursor, Claude, Antigravity, or ChatGPT:
```text
Check Node.js 22+ and configure npx -y @amirreza4710/megaman-mcp. Verify 11 stdio tools. First use read_megaman_doc on bundled SOUL.md. Read BOOT.md only if the workspace provides it. Do not run rule sync with npm 0.3.0. Verify the installed package is 0.3.1 or later before syncing.
```

### Method 2 — One-line install
```bash
npx -y @amirreza4710/megaman-mcp
```

### Approval contract for `sync_megaman_branch`

This tool performs the mutating `git pull` operation and is marked `requires_approval: true` in `mcp-manifest.json`. For every invocation, the MCP host must show the user the exact branch and effect, then send the tool call only after explicit approval for that invocation. Prior, implicit, or permanent approval is not valid; a refusal or missing approval means no call is sent. Megaman never self-grants approval and still validates the branch against its whitelist without shell interpolation.

`search_knowledge` fails closed with a structured error when prompt injection is detected in a result.

### Claude Desktop / Cursor
```json
{
  "mcpServers": {
    "megaman": { "command": "npx", "args": ["-y", "@amirreza4710/megaman-mcp"] }
  }
}
```

### VS Code (Copilot)

For a new Copilot connection, open `Chat: Open Customizations` → MCP Servers → Add Server in the intended session. Choose stdio, enter command `npx` with arguments `-y` and `@amirreza4710/megaman-mcp`, and choose the intended destination, such as `Copilot Global`. Install Node.js 22+ on the execution host and verify a read-only `get_project_status` call first. [Official VS Code configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).

For maintenance of an existing editor-managed `.vscode/mcp.json` (Local harness) only, use the following `servers` format, not the native Copilot or Claude/Cursor configuration.

```json
{
  "servers": {
    "megaman": { "type": "stdio", "command": "npx", "args": ["-y", "@amirreza4710/megaman-mcp"] }
  }
}
```

## License

This project is released under the open-source [MIT License](LICENSE).
