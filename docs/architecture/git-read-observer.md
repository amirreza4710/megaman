# Bounded local Git read-observer adapter — proposed pre-fetch specification

**Design only.** Baseline main `32bbadcc9e6ba9546e68616c7e6cc651346e64af`,
tree `b1808fa0772076c64ccd86f005b7a8fadff5e13d`. This document proposes a
future adapter for Observe §1 of [exact-commit approval](git-approved-sync.md).
It does not implement an observer, run Git against a user's repository,
inspect actual worktree bytes, perform a remote lookup, grant authority,
alter the current branch-only MCP tool, or close P0-04/P1-03. No actual command
transcript or host compatibility is claimed here.

## 1. Boundary and ordered pre-command refusal

A separately reviewed, host-controlled observer could collect bounded local
facts for an already authorized exact workspace. It is not the current
[Git collector](../../src/handoff/git-collector.ts) or
[sync tool](../../src/tools/index.ts). Local fact collection has its own
host scope; it is not authorization to contact an origin or mutate Git.
The observer must not accept an arbitrary path, Git executable, argv,
config or environment from the model/client. No transport/network access
is part of this observation. Secure host executable/OS, directory access and
an independently enforced read-only/no-network process boundary are prerequisites
for any future real adapter. Read access for the entire process tree must be
limited to the approved repository plus independently reviewed executable/
installation/platform files and private temporary files necessary for that
profile. Deny all unrelated workspace, user home or credential reads, not
just writes and network. Neither an empty HOME nor environment filtering
constitutes enforcement of this read scope. Without verified support, refuse before invocation.

Before **any** Git process (even version probing), a future implementation
must perform the following through trusted host/filesystem operations,
not by invoking Git to discover whether the repository is safe:

1. Bind host-approved canonical absolute workspace and ordinary `.git`
   directory identities (device/file ID or platform equivalent), expected
   branch and caller/context; host-supplied realpath and stable identity
   evidence required. Reject non-root invocation, linked worktree/gitdir
   file, commondir, bare repo, detached or unborn HEAD, chained symbolic refs, submodule/parent
   repo discovery, symlinks, hardlink ambiguity, Windows junction/reparse
   points, network/UNC paths, aliases, unknown or changed identity.
   Canonical spelling alone is not identity. Resolve every relevant ancestor
   and require stable containment. No recovery/creation of missing .git.
2. Bind a trusted absolute Git executable and installation/helper path,
   OS, object format and reviewed exact version/capability profile.
   These are host facts prior to process invocation. Do not trust a PATH
   lookup or self-reported version as code identity. The future implementation
   must qualify each executable/version/OS pair with offline fake and
   native synthetic fixtures; no specific version is approved by this
   document. If the safe flags and exact transcript grammar cannot be
   established for that pair, reject. On Windows require native drive-rooted
   paths and verify actual file identities and reparse protection; do not
   assume POSIX no-follow flags or case/execute-bit semantics apply.
3. Reject inherited repository/object/transport selectors and suspicious
   environment (including case-insensitive duplicates on Windows).
   Examples: GIT_DIR, GIT_WORK_TREE, GIT_COMMON_DIR, GIT_INDEX_FILE,
   GIT_OBJECT_DIRECTORY, GIT_ALTERNATE_OBJECT_DIRECTORIES, GIT_NAMESPACE,
   GIT_REPLACE_REF_BASE, GIT_GRAFTS_FILE, GIT_CONFIG, GIT_CONFIG_COUNT,
   GIT_CONFIG_PARAMETERS, GIT_CONFIG_KEY_*, GIT_CONFIG_VALUE_*,
   GIT_EXEC_PATH, GIT_SSH*, GIT_PROXY_COMMAND, GIT_ASKPASS,
   SSH_ASKPASS and loader injection. Do not merely strip explicit selectors
   and continue an ambiguous request. Never forward credentials, proxy or
   host SSH configuration.
4. Perform bounded metadata and strict local config screening as below
   using safe opened-file identity and complete supported-format enumeration.
   Refuse unsupported index/object/ref backend, replace/graft/shallow/
   alternate/promisor/partial clone metadata, linked directories, operation
   state, sparse or hidden-index mechanisms and unsafe attributes/config.
   Unknown, inaccessible, malformed, truncated or changed metadata is
   refusal, not evidence of absence. A key allowlist cannot establish
   absence of on-disk mechanisms. No Git probe may be used to justify
   passing the initial screen. A complete, reviewed pre-command parser
   and safe host access strategy are **not implemented** here.

Recheck the executable/install identity, approved directory identities,
file/config metadata and environment immediately before every future command
and after each bounded observation group; mismatch stops the attempt, no
automatic repair, retry, fallback, stale cache or partial success. No
cooperating observer may run concurrently for the same workspace; an
internal lock is not protection from independent writers.

## 2. Pre-screen profile (deliberately narrower than legacy sync)

The following proposed allowlist is a *maximum permitted subset*, not permission
to interpret arbitrary Git config. Parse raw local config using a reviewed,
bounded parser before Git. Initially accept only a narrow ASCII grammar,
known sections/subsections, exact single-valued keys and strict values;
reject unknown syntax, includes/includeIf (even if conditional false),
ambiguous escapes/continuations/implicit booleans, duplicate keys
(case-insensitive key semantics), control characters and unsupported sections.
No value expansion, shell, includes or reading other config. If ordinary
configuration does not fit, require separately reviewed manual Git.

| Config facts | Proposed permitted values or refusal |
| --- | --- |
| core.repositoryformatversion | Exact supported numeric value for vetted backend (0 for SHA-1; 1 only with reviewed SHA-256 extension). No unknown extensions. |
| core.bare | Explicit false. True, omitted/ambiguous repository status refused unless separately proved with the supported grammar. |
| core.filemode, core.ignorecase, core.logallrefupdates | Explicit ordinary booleans only if platform/profile supports independently verified index/actual mode and case semantics; unknown or incompatible values refuse. |
| core.autocrlf, core.eol, core.safecrlf | Only absent or explicitly reviewed byte-preserving settings; no CRLF/text conversion or guess. For conservative v1 require autocrlf=false if present; byte comparison below still required. |
| extensions.objectformat | Absent in SHA-1 format 0 or exact sha256 for separately qualified format 1; no compat ID mapping, worktree config or other extension. |
| remote.origin.url | Exactly one strict credential-free HTTPS canonical URL in the existing proposed v1 lexical subset, matching host approval; no local origin, userinfo (including empty), query/fragment, encoding ambiguity or redirects. Read only; never contact it. |
| remote.origin.fetch | Absent or one reviewed ordinary remote-tracking refspec treated solely as data; no execution/ref update or arbitrary refspec. |
| branch.<approved-name>.remote / merge | Absent or exact origin / approved full branch ref; other branch sections outside this narrow profile refused. |
| Everything else | Refuse, including credential helpers, aliases, url.* rewrites, remote helper/pushurl/uploadpack, filters, diff/merge drivers, hooksPath, fsmonitor, sshCommand, pager, worktree configs, promisor/partial clone, alternate ref commands, submodule or sparse config. No manual compatibility fallback. |

Before invocation, verify ordinary supported files/ref storage and bounded
metadata, including `.git/config`, HEAD, relevant refs and packed-refs,
index header/entries/extensions, object store directories and pack metadata.
Refuse symlink/reparse/special files, alternate object stores (including
`objects/info/alternates` or HTTP alternates), shallow, grafts, replacement
refs in loose **or packed** storage, promisor markers/partial clone,
unknown ref backends/reftable, split/sparse index, operation markers or
unmerged entries. Refuse unsupported object/index formats, compression/
record structure, malformed or unavailable objects; do not hydrate.
Reject nested Git metadata/submodules, tracked symlinks, gitlinks, filter/
attribute-based normalization or unknown attribute semantics, including
`.git/info/attributes`, global/system or in-tree attributes. Initial v1 may
refuse all attribute files and complex ignore rules; inability to inventory
ignored and untracked separately is a hard refusal. An ignored filename is
not permission to read its contents.

For each relevant directory/file, safe identity-bound bounded access is a
future implementation requirement: reject links/reparse/special files and
ambiguous identity, check descriptor/path identity and containment before
and after reads; no source path or byte output. Evaluate actual metadata and
caps before a child can encounter a risky layout. This is a conservative
proposal, not a comprehensive parser for every Git repository on disk.

## 3. Fixed environment and command catalog proposal

Construct a fresh allowlisted environment, not inherited wholesale:
host-approved helper-only executable path and only required OS variables
(e.g. vetted Windows system root) and private host-owned home/XDG/temp
directory; isolated empty regular global config and system config disabled.
No credential/proxy/SSH/loader variables. Explicit intended settings:
GIT_CONFIG_NOSYSTEM=1, GIT_CONFIG_GLOBAL=<private-empty-regular-file>,
GIT_TERMINAL_PROMPT=0, LC_ALL=C, GIT_OPTIONAL_LOCKS=0,
GIT_NO_REPLACE_OBJECTS=1, GIT_NO_LAZY_FETCH=1 and deny all transports
(GIT_ALLOW_PROTOCOL empty only when verified on supported version; otherwise
refuse). No arbitrary caller env, no nonempty protocol allowlist. Apply
replacement/lazy-hydration/optional-lock prohibitions only when their semantics
are verified for the exact executable/profile. Flags are defense-in-depth,
**not a guarantee of no writes, network or helper execution**. Host must
enforce restricted process tree, no external network/DNS and read-only
repository access. Enforce the §1 read allowlist for every descendant,
including helpers: no unrelated workspace/home/credentials or unreviewed
installation/platform file reads. Provide only bounded private temporary
setup outside the repo; no inherited access through handles or helpers.
If unsupported or unable to enforce, do not spawn. No directory/config creation
inside the repo or mutation of user credentials/settings.

The table is a proposed fixed argv catalog, **not commands to run for this
design**. Absolute executable, shell disabled, host-bound exact cwd, no
interactive input, no caller-controlled options, pathspecs, ref/revision
expressions, shell, network, fetch/pull/merge or writes. The exact full OID
placeholders below are derived only from a previously validated lower-case
full nonzero hex observation (40 or 64 chars consistent with format), passed
as a single literal argument; no abbreviation, peeling syntax, option,
newline, `HEAD:path` or untrusted string. Constants HEAD and refs/replace are
fixed, not user-supplied. No command variants, arbitrary formats, batch
stdin or fallback.

| Order / proposed operation | Fixed argv (excluding trusted executable) | Strict expected evidence / refusal |
| --- | --- | --- |
| 1. Version sanity in trusted empty cwd after initial host screen | ["--version"] | One bounded version line identical to approved version/platform profile; not proof of executable authenticity. Unsupported/unknown profile stops. |
| 2. Repository cross-check | ["rev-parse","--show-toplevel"]; ["rev-parse","--absolute-git-dir"]; ["rev-parse","--is-bare-repository"]; ["rev-parse","--show-object-format=storage"] | Each exact single value; native canonical root/.git identities must match approved facts, bare false, format sha1/sha256 only. No inferred identity from printed path alone. |
| 3. Local config cross-check | ["config","--local","--no-includes","--null","--list"] | Exact supported NUL-delimited key/value records and duplicate rejection; compare raw pre-screen canonical values. Do not follow includes or inspect global user config. |
| 4. Symbolic branch and HEAD | ["symbolic-ref","--quiet","--no-recurse","HEAD"]; ["rev-parse","--verify","HEAD"] | Exact full refs/heads/main, develop or release; exact expected checked-out ref and full OID, compare pre-screen HEAD/ref metadata. Detached/unborn/chained/multiple/changed/malformed stops. |
| 5. Replacement cross-check | ["for-each-ref","--format=%(refname)%00%(objectname)%00","refs/replace/"] | Exact framing verified per version (NUL fields plus documented record newline); any ref denies. Empty success only supplements prior bounded loose/packed-ref screening, never proves it alone. |
| 6. Exact HEAD commit content | ["cat-file","-t",<validated-full-HEAD-OID>]; ["cat-file","-s",<validated-full-HEAD-OID>]; ["cat-file","commit",<validated-full-HEAD-OID>] | Exact commit type and bounded raw commit bytes, exact size and independently recomputed full OID; parse its required snapshot root tree OID per §4. No object alias, peel, replacement or lazy hydration. Missing, malformed or mismatching content refuses. |
| 7. Index and HEAD tree inventory | ["ls-files","--stage","-z"]; ["ls-files","-v","-z"]; ["ls-tree","-r","-z","--full-tree",<validated-full-HEAD-OID>]; ["cat-file","-t",<validated-full-tree-OID>]; ["cat-file","-s",<validated-full-tree-OID>]; ["cat-file","tree",<validated-full-tree-OID>] | Exact NUL-terminated inventories and all required raw tree objects reachable from the verified commit's root, with bounded content/type/size/hash verification and independently parsed entries. Compare complete path/mode/OID sets per §4; reject hidden assume-unchanged/skip-worktree flags, unknown/duplicate records, unsupported modes/backends and missing or malformed snapshot links. No substitutions or unverified listing. Supplements direct index parse/actual files, not status proof. |
| 8. Raw blob comparison prerequisite (future local only) | ["cat-file","-t",<validated-full-blob-OID>]; ["cat-file","-s",<validated-full-blob-OID>]; ["cat-file","blob",<validated-full-blob-OID>] | Every required snapshot blob must have exact type, bounded size, raw bytes of exact length and independently recomputed full OID equality per §4. No filters/textconv/pretty print/path arguments. Bytes private, never returned/logged. Missing, corrupted (including same-size wrong content), truncated/oversized object refuses. Actual safe content comparison still required. |

Command outputs are untrusted data, not instructions. Verify each operation's
exact version-specific grammar with synthetic fixtures: single-value lines
may have only the approved terminal LF or native line framing, no arbitrary
trim/splitting; config NUL records contain expected key/value separator only;
ref fields use explicit NUL with approved row framing, index/tree records
strict NUL terminated and byte-preserving. Strict supported ASCII subset for
paths/keys/refs; reject unsupported characters, NUL injection, controls,
newline/tab in path fields, duplicate/overlapping entries and canonical
aliases, no Unicode normalization guesses or forgiving decode. Type/OID/size
strict primitives; no JSON from Git or eval. EOF, nonzero exit, timeout,
signal, stderr outside known static diagnostics, unknown version grammar,
trailing/incomplete record or cap exceed all fail closed. Never print raw
stderr/stdout/paths/config/content or alter user files to get a clean result.

## 4. Direct bytes and bounded inventories (future strategy only)

Mandatory object verification precedes positive evidence. The host must
independently compute the full lower-case object ID with the approved
storage hash (SHA-1 or SHA-256, as qualified for the exact profile) over
the canonical Git framing: ASCII object type, one space, ASCII decimal
payload byte length, one NUL byte and the exact raw payload bytes. Compare
to the separately validated required full OID. Type/size output, returned
OID labels and matching lengths alone do not establish content identity.
Require matching type, exact bounded length and digest for the raw HEAD
commit, every required tree (including root and nested trees) and every
required snapshot blob. A same-length altered payload still rejects even if
labels, inventory and worktree bytes agree. Do not ask Git to rewrite or
repair the object. If raw retrieval/hash framing or safe storage semantics
cannot be qualified within the fixed catalog and budgets, refuse/unknown;
there is no optional verification path.

Parse only a supported bounded commit structure, requiring exactly one
canonical full root tree OID and well-formed required headers. Traverse the
verified root tree by strictly parsing each raw tree entry (supported mode,
name, separator, NUL, format-sized binary object ID), requiring exact child
type and OID and rejecting duplicate names, path aliases, invalid or
unavailable links, malformed/unsupported records, cycles and budget
exhaustion. Reconstruct the complete supported snapshot inventory and
cross-check the entire path/mode/OID set against the recursive listing,
stage-0 index and actual filesystem. Empty/nested trees must be accounted
for even when a recursive listing omits directories; an empty successful
listing alone is not proof. Every required snapshot edge/object must be
verified, not sampled; repeated references must still have a verified
identity and correct type. This checks required snapshot connectivity
only, not parent commit existence, full history/ancestry, repo-wide
integrity, authenticity or collision resistance as a security guarantee.
No unbounded history walk or arbitrary object probe.

Do not use `status`, diff, mtime/size, fsmonitor or the index stat cache as
cleanliness proof. A complete bounded direct index parser must inspect actual
entries/flags and supported extensions before any Git command, cross-check
against the two ls-files views and the HEAD tree listing. Require exact
stage0 path/mode/full blob OID equality, reject all unresolved/hidden/index-
HEAD differences and unsupported normalization. This is not an ancestry
check. Enumerate filesystem paths under the canonical root using bounded
descriptor-relative traversal and no-follow/identity checks (equivalent
reviewed Windows mechanism), not paths supplied by a client. Exclude only
the verified .git metadata by identity. Verify regular file, mode/content
identity and no ambiguous case aliases; independently compare all tracked
actual raw bytes to the exact corresponding bounded local blob (no filters,
line endings rewrite, stat shortcut or checkout). Compare actual full bytes;
require the mandatory full object identity/content verification above, and
refuse any unsupported
mode/symlink/hardlink/reparse point or normalization. No raw data/filenames
in outputs or durable evidence.

For untracked/ignored inventory require complete bounded scan and a reviewed,
strict ignore interpretation (no reading ignored contents; only metadata
within scoped workspace). Any untracked entry, unknown ignore/attributes/
normalization semantics, scan limit or mismatching tracked byte/mode refuses.
Conservative v1 may refuse all ignored entries until a separate collision
policy is qualified. A clean status or even matching lengths never certifies
content. Pre-fetch observation must not assert a locally present target or
ignored overwrite collision relative to an unknown target; post-fetch
staging identity and target-bound collision inspection require a **separate**
future authorized phase. This spec intentionally does not perform ancestry
or integration.

Proposed hard ceilings for future owner/reviewer approval (not actual runtime
settings): 16 MiB total bounded metadata, 64 KiB config, 2 MiB text/NUL output
per command (stderr included), 10,000 path/ref records total, 64 levels depth,
1 MiB per raw tracked file or required commit/tree/blob, 32 MiB total raw
object and worktree comparison bytes, 2 seconds
per command, 30 seconds total observation, 2,048 child invocations maximum
(including all required commit/tree/blob type/size/read calls). Lower caps may
be required. Enforce budgets
while streaming and before spawn/read, including process descendants,
allocation and traversal; no pagination retry, partial inventory or
truncation-success. A larger repo is rejected rather than silently broadening
scope. These conservative limits may reject many normal repos. No runtime
measurement or host support is claimed.

## 5. Future synthetic facts and trust limits

Only a future reviewed host can map complete observed facts. Current
[object evidence validator](../../src/sync/object-semantics-evidence.ts) and
[index/worktree validator](../../src/sync/index-worktree-evidence.ts) accept
synthetic declarations only; do not feed them actual trusted facts or set
harness flags in this task. For future pre-fetch mapping, separately bind
expected canonical workspace/.git identities, format, full branch ref and
HEAD OID. Object evidence needs each loose/packed replace ref, graft,
shallow, alternate store, inherited selector, promisor/partial clone risk
explicitly absent; replacement interpretation and lazy hydration disabled,
exact HEAD commit. Index evidence needs all ten absent risks, complete
inventories and actual complete direct comparison without filters/stat
cache. A missing/unknown fact rejects; never convert unperformed/ambiguous
checks to absence or complete. Distinct reobservation is not proof of
actual freshness. No prefetch target/staging/collision declaration, no
real authorization or production conversion here.

Recheck complete state identity/config/environment and captured index,
ref, object and worktree facts across relevant future boundaries. An
observation can become stale immediately; a process lock only serializes
cooperating callers, no atomic multi-file snapshot or protection from
privileged concurrent parent/metadata/file changes. Trusted host OS,
executable/helper code, filesystem and actual enforcement remain trust
boundaries. No cryptographic authentication, complete sandbox, no-write
guarantee, real cleanliness proof or permission to integrate. Stop rather
than expose private path, filename, blob bytes, config/secret or raw errors;
future result reasons static and sanitized, no raw path/content included.

## 6. Planned fake transcript acceptance matrix (not executed)

Use only deterministic synthetic metadata and fake subprocess transcript
records, counts/ordering and budget assertions. A future native synthetic
fixture suite on reviewed Windows/POSIX pairs is required before any real
host approval. No real Git invocation/network/user file or credential in
this design. For failure, assert no later phase call, no secret/path output,
no fallback/retry; when rejected by pre-command screen assert **zero**
subprocess invocations including version.

| Synthetic case | Required observation outcome |
| --- | --- |
| Host scope/executable identity invalid, unsupported OS/version capability or missing read-only/no-network/read-scope enforcement | Zero process calls; static refusal. A later mismatch in version sanity also prevents further calls. Attempted unrelated workspace/home/credential read by a descendant must be blocked and fail the attempt. |
| Wrong directory identity, linked/bare/gitdir file, symlink/junction/UNC, detached/unborn HEAD, non-root or unknown object/index backend | Zero subprocess on pre-screen rejection; no discovery fallback. |
| Config includes, duplicate keys, helpers, aliases, rewrites, filter or hook/fsmonitor; inherited GIT selector/SSH/proxy/loader | Zero process calls even if fake config would appear harmless. No dangerous config executed. |
| Loose/packed replace refs, graft/shallow/alternates/promisor/partial clone, unsupported object storage, missing object | Initial unsafe metadata → zero process calls; later discovery/missing type → refusal, no hydration/network. |
| Hidden flags, unmerged/sparse/split index, stat-cache says clean while direct bytes changed | Pre-screen unsupported/hidden flags → zero process calls; later mismatch → refusal, never status-only pass. |
| Unknown attributes, executable filter, CRLF/mode/case mismatch, submodule, untracked or ambiguous ignores | Refuse; no attribute/filter processing or ignored-content read. |
| Wrong branch or HEAD, malformed/truncated NUL/config/ref/index/tree output, duplicate record, OID/type/size mismatch, unexpected CR/LF/path alias | Reject at relevant transcript boundary; no additional command to guess or repair. |
| Correct OID labels/type/size but wrong same-size raw HEAD commit, required tree or blob payload | Independently computed full digest mismatch rejects in each case, including an otherwise consistent listing and worktree; no positive observation. |
| Verified HEAD with malformed or missing reachable snapshot tree/OID, wrong child type/OID, invalid entry, duplicate link or incomplete/mismatched recursive listing | Refuse required snapshot connectivity/inventory failure; no skipped subtree or ancestry claim. |
| Child exception/nonzero exit/timeout, output/record/depth/byte/command/overall budget breach | Stop process tree within enforced bounds; no partial pass, retry or raw output. |
| Identity/config/object/index/worktree drift after initial pre-screen or among observations | Refuse at next recheck; no stale evidence or claim of atomicity. |
| Valid exact synthetic transcript with complete bounded direct bytes and metadata | Pre-fetch synthetic facts only; expected context matched; no target/collision, remote call, Git write, actual authorization or freshness. |
| Windows/native path and CRLF/mode capability unknown or unsupported, path aliases/reparse/reserved names | Refuse on unknown/ambiguity; require separately qualified native fixture for positive platform support. |
| Attempts to inject argv/OID/path expression, shell, transport, credential/config selector, post-fetch staged/target/collision claims | Refuse; no arbitrary process or transport call; no mutation and no schema/runtime integration. |

## 7. Reference semantics and review gate

The proposed option meanings were cross-checked against official Git
documentation, not run locally against a repository. References:
[git](https://git-scm.com/docs/git) (environment, optional lock/replacement/
lazy-fetch behavior), [git-rev-parse](https://git-scm.com/docs/git-rev-parse)
(root/gitdir/object format), [git-config](https://git-scm.com/docs/git-config)
(local no-includes/NUL output), [git-symbolic-ref](https://git-scm.com/docs/git-symbolic-ref),
[git-for-each-ref](https://git-scm.com/docs/git-for-each-ref) (format escapes),
[git-ls-files](https://git-scm.com/docs/git-ls-files) and
[git-update-index](https://git-scm.com/docs/git-update-index) (index flags/
stage/path framing), [git-ls-tree](https://git-scm.com/docs/git-ls-tree) and
[git-cat-file](https://git-scm.com/docs/git-cat-file) (raw object details),
[gitdatamodel](https://git-scm.com/docs/gitdatamodel) (structured objects and
snapshot links), and [Git user manual](https://git-scm.com/docs/user-manual)
(object header, content hash and connectivity).
Latest documentation does not qualify older versions or a host environment;
these references explain intended semantics, not proof of executable safety
or runtime support. Version-specific parsing and native behavior must be
separately verified before implementation. If no safe implementation
strategy or profile can be established, require reviewed manual Git rather
than weakening the gate. Future code, host permission, real local observation,
post-fetch state and runtime integration require separate scope and review;
this is only a proposed pre-fetch adapter design.
