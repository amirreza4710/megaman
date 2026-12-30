# Lightweight Code Graph — Phase 1 (local MVP)

This local, optional graph is an auxiliary and incomplete map, not authorization
or proof that a change is safe. Explicitly run `npm run build` and
`npm run codegraph:index` from the repository root (or installed
`megaman-codegraph-index`). Use `megaman-codegraph-index --help` for usage without
indexing. No scan occurs on MCP startup or tools/list.
The stdio and [authenticated HTTP](../REMOTE_MCP.md) transports expose two
read-only query tools. The legacy loopback snapshot excludes them. Both return snapshot identifiers and bounded results.

The conservative lexical scanner recognizes relative static JS/TS module
edges and simple exported names, not a complete grammar. For JSX/TSX it
recognizes only complete semicolon-terminated leading static imports and
relative named/star re-exports, stopping
at the first unsupported statement or angle bracket outside strings and comments;
JSX/TSX symbols and later imports/re-exports remain omitted. It omits the remainder of files
after an interpolated template, ambiguous slash syntax, aliases and dynamic
imports. It must never be used as a complete dependency or symbol graph. Symbol blast-radius is module-level. Supply filePath for ambiguous
names. Re-index after changes; timestamp marks snapshot age, not correctness.
A missing entry is not evidence of safety. Relative resolution only accepts an exact
file or one unambiguous conventional source counterpart; multiple candidates remain
unresolved. Indexing does not execute code.

Store only names, relative paths, edges, counts, timestamps and a hash binding
the DB to the canonical workspace path. Default .megaman/state/codegraph.sqlite;
an explicit absolute canonical host-controlled path ending in codegraph.sqlite may be
configured only outside the workspace for a private volume, or exactly at the default
ignored state path (on Windows use the full real path, not a short-name
alias or junction). A different workspace cannot use the DB;
moving the workspace requires rebuilding a new DB. Use a trusted owner-only
directory and stable filesystem; source files use a read-only descriptor, atomic final-component no-follow and nonblocking flags on POSIX, then descriptor/path identity checks before bytes are read. On Windows the POSIX flags are unavailable. Symlink/hardlink checks are defense in depth,
not protection against concurrent hostile replacement. Source bytes, secrets,
and local SOUL configuration must not be persisted. Store is not a security
sandbox and isn't designed to open untrusted external SQLite files.

Writes hold a private lock and replace the snapshot in one SQLite transaction.
On an unexpected process termination, do not blindly remove a stale lock;
an operator must check the writer has stopped and inspect/recover the DB.
A bounded, lazy query worker prevents synchronous SQLite from blocking the
MCP server; one query at a time and a four-second deadline. Result count and
edge traversal budget are separate; truncated indicates omitted results or
incomplete traversal. Node 22.13+ supports the module without flags; older
Node 22 baseline still starts without SQLite. Node 22.23 and Windows GitHub CI passed on the merged phase 1 revision;
new local acceptance changes require separate native Windows CI before adoption.

Gerdoo: review-only config, private service, persistent volume, single replica,
no live deployment. The phase 2 boundary is authenticated Streamable HTTP,
project-level authorization, and synthetic cross-project isolation testing.
