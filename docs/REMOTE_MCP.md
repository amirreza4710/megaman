# Megaman Remote MCP (Streamable HTTP) — experimental

The normal local MCP server remains **stdio** with all eleven tools. The legacy
`--http` loopback server is a separate, read-only knowledge snapshot for ChatGPT and other
remote MCP clients. It never executes Git, creates handoffs, syncs rules,
scans the live workspace, loads a disk index, or writes telemetry/cache files.

## Phase 2A private service

Set `MEGAMAN_TRANSPORT=http` and run `node dist/index.js` without `--http`.
This binds all interfaces on `PORT` (fallback `MEGAMAN_HTTP_PORT`, then 4711).
Use one private replica behind TLS. Inject `MEGAMAN_AUTH_TOKEN` as a host
secret generated from 32 random bytes encoded in hex. Never put it in config.
Set `MEGAMAN_HTTP_DOCS_DIR` to an absolute directory at or below the real working directory and `MEGAMAN_HTTP_DOCS`
to a comma-separated list of reviewed Markdown filenames. Missing credentials
or document configuration prevent startup. If explicitly allowlisted,
`SOUL.md` resolves to the bundled constitution and generic profile, not the
workspace file, and is not indexed for knowledge search. Local SOUL preferences
(`SOUL.local.json` and legacy `SOUL.local.md`) cannot be shared.
Browser access requires explicit
comma-separated HTTPS origins in `MEGAMAN_HTTP_ORIGINS`. Clients without
an Origin header still require bearer authentication for MCP.

Send JSON-RPC POSTs to `/mcp` with Authorization Bearer, Content-Type
`application/json` and Accept `application/json, text/event-stream`.
Stateless responses use SSE over POST. The service accepts 64 KiB per body,
eight concurrent MCP requests and 120 authenticated requests per minute
across the replica. Rejected credentials and allowed CORS preflights have
separate fixed-window budgets of 120 requests per minute each; neither
consumes the authenticated budget. Excess requests return HTTP 429.
Unauthenticated GET `/healthz` checks liveness only. Allowed browser
preflights require no token and dispatch no MCP calls.
These are per-replica budgets, not per-client quotas or a network-level
DoS defense. The proxy must independently bound connections and traffic,
including unauthenticated traffic and spoofed allowed origins that could
exhaust the preflight budget; forwarded IP headers are not trusted.

The entire remote allowlist is `get_project_status`, `read_megaman_doc`,
`search_knowledge`, `get_related_notes` (in-memory snapshot), plus
`codegraph_lookup` and `codegraph_blast_radius` (existing read-only graph).
Start the service in the project root. Startup resolves the working directory
and document directory before listening. A link or junction resolving outside
the workspace fails startup. The graph uses the same captured root for all
requests. Keep unrelated or nested projects outside that root.
Provision the graph separately for the same workspace at the host setting
`MEGAMAN_CODEGRAPH_DB_PATH=/var/lib/megaman/codegraph.sqlite`.
Missing graphs cause query errors. No client can select a DB or run SQL.
All token holders share this one workspace. Keep projects isolated.

## Build and run the legacy loopback snapshot locally

Use Node.js 22+ and build the checked-out source for these examples. The legacy flag selects a four-tool snapshot. For the six authenticated read-only tools use `MEGAMAN_TRANSPORT=http` without the flag.

```sh
npm ci
npm run build
mkdir -p ./remote-docs
cp README.en.md BOOT.md ./remote-docs/
export MEGAMAN_HTTP_ACCESS=public
export MEGAMAN_HTTP_DOCS_DIR="$(pwd)/remote-docs"
export MEGAMAN_HTTP_DOCS="README.en.md,BOOT.md"
export MEGAMAN_HTTP_PORT=4711
node dist/index.js --http
```

PowerShell:

```powershell
npm ci
npm run build
New-Item -ItemType Directory -Force remote-docs | Out-Null
Copy-Item README.en.md,BOOT.md remote-docs/
$env:MEGAMAN_HTTP_ACCESS = "public"
$env:MEGAMAN_HTTP_DOCS_DIR = (Resolve-Path remote-docs).Path
$env:MEGAMAN_HTTP_DOCS = "README.en.md,BOOT.md"
$env:MEGAMAN_HTTP_PORT = "4711"
node dist/index.js --http
```

Review every staged file before starting. This example uses public repository
documents; do not substitute confidential documents in public mode. The server
requires an explicit access mode, absolute document directory, and comma-separated
allowlist of 1–32 unique Markdown basenames; it never falls back to the working
directory. Only allowlisted files (up to 64 KiB each) are read at startup. Restart
to publish a new, reviewed snapshot; changes on disk do not appear automatically.

The endpoint is `http://127.0.0.1:4711/mcp`. It supports stateless Streamable HTTP
POST with JSON responses, not standalone SSE GET or session DELETE. The listener
cannot bind a public interface. It validates the Host against the loopback
address/port, and rejects foreign Origin values. Request bodies are limited to
64 KiB and concurrent requests are bounded. No CORS access is granted.

### Smoke test

Use [MCP Inspector](https://github.com/modelcontextprotocol/inspector) with
Streamable HTTP and the local URL. Verify initialize and tools/list, then call
`get_project_status` and `read_megaman_doc` with `docName: "BOOT.md"`.
The following four tools are available:

| Tool | Scope |
|---|---|
| `get_project_status` | Version, read-only profile and shared filenames; no host paths |
| `read_megaman_doc` | Exact shared filename |
| `search_knowledge` | In-memory Megaman semantic/keyword search over selected documents |
| `get_related_notes` | Links and semantic neighbors within the selected documents |

All four have explicit read-only, non-destructive annotations. The five other
local tools are intentionally absent remotely, including `sync_megaman_branch`
and `create_handoff`. They remain available unchanged via stdio.
The npm registry manifest continues identifying the **local** package transport;
there is no generic remote URL to declare until a deployment exists.

## Connect to ChatGPT

### Recommended for a private workspace: Secure MCP Tunnel

Set `MEGAMAN_HTTP_ACCESS=tunnel` and stage only documents that every authorized
tunnel user may read. Start the local HTTP server in an isolated trusted host
or container. Follow OpenAI's [Secure MCP Tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)
to provision a tunnel, configure its client for the HTTP endpoint, and run its
doctor and client processes. Use the actual tunnel ID assigned by your Platform
workspace. Keep both server and tunnel client running; association and access
permissions must allow the target ChatGPT workspace to use the tunnel.

In ChatGPT on the web: **Plugins → + → Add custom MCP server → Tunnel**.
Select your tunnel, configure authentication, acknowledge the risk notice,
create the plugin, review the four discovered tools, and install it. Account
and workspace policies apply.

### Alternative: public HTTPS endpoint (public documents only)

With `MEGAMAN_HTTP_ACCESS=public`, deploy on an always-on host and put a TLS
reverse proxy in front of `127.0.0.1:4711`. Restrict proxy routing to `/mcp`, apply
request/rate limits, and rewrite its upstream Host to `127.0.0.1:4711`. For example,
the following nginx snippet belongs in an HTTPS server block:

```nginx
location = /mcp {
    client_max_body_size 64k;
    proxy_set_header Host 127.0.0.1:4711;
    proxy_http_version 1.1;
    proxy_pass http://127.0.0.1:4711/mcp;
}
```

Configure TLS and rate limits separately; the snippet alone does not set them up.
Never expose private content on an unauthenticated public endpoint. A private
public-facing deployment would require an OAuth-compatible authentication and
authorization layer at the edge (not implemented by Megaman).

Inspect the actual HTTPS URL ending in `/mcp`. In ChatGPT Plugins → + → Add custom
MCP server, enter that URL, choose **No authentication** only for the intentionally
public profile, review the risk warning and discovered tools, and install.
See [OpenAI connection guidance](https://developers.openai.com/plugins/deploy/connect-chatgpt).

## Security boundary and limitations

- Both modes have **no application-level authentication**. The mode flag is an
  explicit operator acknowledgment, not authentication. For private data,
  access must be enforced by the secure tunnel or an authenticated edge; do not
  attach a public proxy to tunnel mode. Trusted local processes may still reach
  the loopback endpoint.
- Use a dedicated directory owned by the operator, inaccessible to untrusted
  writers. The loader rejects traversal, symlinks, hardlinked files, folders,
  invalid UTF-8, oversized input, and known secret/prompt-injection patterns.
  The scanners are heuristic and not a substitute for manual review/redaction.
- A public URL, persistent hosting, OAuth service, and/or Secure MCP Tunnel are
  deployment responsibilities, not provided by the package. This feature is
  single-corpus and is not a multi-tenant service.
- HTTP requests do not grant filesystem, shell, workspace or local tool
  privileges. Full local tools (including approval-gated Git sync) still use the
  existing stdio configuration.
- Validate locally with `npm test` before deployment and re-test discovery
  through the actual ChatGPT connection before claiming the integration works.

## Manual Gerdoo import (synthetic staging only)

Import https://github.com/amirreza4710/megaman at the repository root on the
branch containing the Dockerfile. Disable automatic deployment for manual releases.
Verify Dockerfile mode, private networking, one replica, port 8080, /healthz,
and a writable volume at /var/lib/megaman for the node user (UID 1000).
The panel may suggest unrelated variables from tests or release scripts.
Only MEGAMAN_AUTH_TOKEN needs a host secret. Generate 32 random bytes as hex
in a password manager. Never add it to source, build arguments or image layers.

The image serves a synthetic GUIDE.md only. From the private container shell,
run `node ../dist/cli/codegraph-index.js` once to seed the synthetic graph
on the volume. Confirm the snapshot survives a restart. The HTTP service
does not create a database on startup. Keep public routing disabled.
