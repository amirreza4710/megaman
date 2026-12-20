# Megaman Remote MCP (Streamable HTTP) — experimental

The normal local MCP server remains **stdio** with all nine tools. The opt-in
HTTP server is a separate, read-only knowledge snapshot for ChatGPT and other
remote MCP clients. It never executes Git, creates handoffs, syncs rules,
scans the live workspace, loads a disk index, or writes telemetry/cache files.

## Build and run locally

Prerequisite: Node.js 22+. Build this revision before using the new flag; the
published v0.2.6 package does not gain this capability until a release is made.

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
