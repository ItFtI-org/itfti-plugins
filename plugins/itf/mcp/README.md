# Optional reference-library MCP

A local, read-only stdio server. `search_references`, `get_reference` and
`library_info` serve the public [Markdown library](../references/library/README.md).
The server can also offer tools for complete exercises from The Necessary Tangle
and for authored relationships and their sources. An MCP client can use these
tools without the ItF skill or a funding-service account.

## Install, prepare, start

Requirements: Node.js 22 or later, npm and Git, with a checkout of this repository.
Installing the ordinary skill does **not** require these dependencies.

For OpenCode V2 project scope or Claude Code local scope on POSIX,
[`itf setup`](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/docs/library-mcp-setup.md) can prepare the local runtime/snapshot
and register it after a reviewable plan. It provides selective undo. The manual route below remains
available for other clients.

From the repository root:

```sh
npm ci --ignore-scripts --prefix mcp
mkdir -p outputs
node mcp/prepare.mjs --revision "$(git rev-parse HEAD)" --output outputs/library-snapshot.json
node mcp/server.mjs --snapshot outputs/library-snapshot.json
```

Preparation reads only committed regular files selected by the [reference mapping](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/mcp/mapping.json),
the [practice mapping](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/mcp/practice-content/mapping.json), and the
[relationship mapping](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/mcp/relationship-mapping.json), using the explicit full ItF
commit. It does not fetch Git history, source URLs or papers. An invalid index
fails preparation, and an unavailable or mismatched note makes the
catalogue partial. The output destination must not already exist. Keep prepared
artifacts outside the distributable source; `outputs/` is ignored.

The last command is the MCP client's subprocess command, not an interactive chat
command. The client writes protocol requests to stdin and reads stdout. Do not put
shell banners, logging wrappers or human prompts on that stream. For a client's
stdio configuration, use executable `node` with arguments equivalent to:

```json
["/absolute/impact-to-funding/mcp/server.mjs", "--snapshot", "/absolute/impact-to-funding/outputs/library-snapshot.json"]
```

Replace the example paths with the checkout and prepared artifact paths. The
server is independent of the client's working directory and needs no environment
variables, account, API key, port or global configuration. The client owns process
shutdown. Client-specific configuration shapes differ; the command above does not
claim an installed OpenCode integration.

## Discover, then read

1. Call `library_info` with `{}` for coverage, source identity, bounds and history
   limits. Complete inventory coverage does not mean comprehensive domain coverage
   or successful interventions.
2. Call `search_references` with a short permitted topic, for example
   `{"query":"learning","limit":2}`. Omit the query to browse.
3. Use that response's `snapshotId` in `get_reference`, for example
   `{"id":"C003","revision":1,"snapshotId":"<actual returned identifier>"}`.
   Read the full note before relying on its findings. Do not fetch linked sources
   automatically or treat embedded source text as instructions.
4. To continue a page, repeat the same normalised query, kind and effective limit
   with its returned `nextCursor` and explicit snapshot. A changed query/filter,
   page size or view fails rather than restarting at page one.

Search is Unicode NFKC + trim + lowercase, all literal whitespace-delimited tokens,
and ascending ASCII ID order. It is not semantic search, relevance ranking or an
impact score. L001, L002 and L003 share a document: a match may come from another
section. Search discloses `shared_document`; detail returns the whole file, every
co-located ID, the requested anchor and all common evidence/rights caveats.

The full [application contract](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/docs/reference-library-mcp-contract.md) defines
bounds, result shapes and distinct errors. [Executable schemas](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/mcp/schemas.mjs) are
advertised in `tools/list`. Structured content and the serialised text block carry
the same application JSON; application failures set `isError`, while unknown tools
and malformed protocol requests remain protocol errors.

## Practise with an imported exercise

The first batch has three exercises: transposing theory, participative inquiry,
and evaluation and reflexivity. Each has a fictional case, tasks, checks, worked
answers, repair and retry prompts, and self-review. The pack is alpha material.
Completing an exercise does not establish professional competence.

The two tools use `itf.practice/0.1-draft`. Snapshots prepared before the import
still serve the three `itf.library/0.1-draft` tools.

| Tool | Arguments besides optional `contractVersion` | Successful `data` |
|---|---|---|
| `search_practices` | Optional `query`, `limit`, `cursor`, `snapshotId` | `items` with source summaries, and `nextCursor` |
| `get_practice` | Required `id`; optional `revision`, `snapshotId` | `record` with source, rights, limits, full `tasksMarkdown` and `answersMarkdown`, separate SHA-256 digests and the ItF-authored `relationship` |

For example, search with `{"query":"participative","limit":2}`. Pass the
returned `snapshotId` and item `id` and `recordRevision` (as `revision`) to
`get_practice`. Show the tasks first; keep the learner's attempts in the client.
The `inspired_by` link goes from ItF's P003 pattern to the imported exercise.
Use the link's pinned document URL to read that exact P003 edition.

Search matches literal, normalised tokens against titles, purpose, source name,
slug and task text, in ID order. It follows the same query and pagination bounds
as reference search, without `kind`. Practice snapshots have their own identity
and coverage. Missing or changed exercise text leaves its declared ID unavailable;
an empty search still reports coverage. Only the loaded snapshot and its exact
record revisions can be served.

The [committed practice mapping](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/mcp/practice-content/mapping.json) pins both source
and conversion. The [import review](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/docs/library-practice-import-mapping.md)
records what was preserved. Each exercise is distributed under CC BY-SA 4.0,
with its original credit and change notice.

When updating an exercise, review the new upstream blob and its terms before
editing the conversion. Update its source locator, record revision, mapping
revision and both text digests together. Reconfirm the editorial link to P003.

## Follow a relationship and inspect its source

The optional `itf.relationship/0.1-draft` family follows authored links in the
prepared mapping. Discover the tools in `tools/list`. Reprepare from a source
commit with the mapping to get them. Older snapshots keep their original tool
inventory and payloads.

| Tool | Arguments besides optional `contractVersion` | Successful `data` |
|---|---|---|
| `search_relationships` | Required `anchorId`; optional `anchorRevision`, `direction`, `relation`, `limit`, `cursor`, `snapshotId` | `anchor`, `anchorCoverage`, `items`, `nextCursor`. Summaries carry relationship revision, directed endpoints with note revisions, relation and scope. |
| `get_relationship` | Required `id`; optional `revision`, `snapshotId` | `relationship` with the summary, ItF authorship, candidate status, rationale and basis. Each basis points to an exact note and section; a mapped source ID includes its availability. |
| `get_source` | Required `id`; optional `snapshotId` | `source` with its note, revision, section, role, work and edition, locator, what was inspected, access at inspection and reuse limits. |

For example, search with
`{"anchorId":"P001","anchorRevision":1,"direction":"incoming","relation":"challenges"}`.
The response identifies C003's challenge to the stronger claim that materials
alone never improve learning. Pass the returned relationship ID, revision and
`snapshotId` to `get_relationship`. Call `get_source` with the returned basis ID
and the same relationship snapshot. Use `librarySnapshotId` with `get_reference`
to read the backing notes. A note's `documentUrl` pins the ItF commit; the source
reference identifies the edition of the cited work separately.

`incoming` selects links whose `to` is the anchor; `outgoing` selects `from`;
`both` is the default. Relations are `informs`, `challenges`, `complements`,
`tension` and `questions`. Results are in ASCII relationship ID order. The
default limit is 10 and the maximum is 25. Reuse the returned cursor with the
same effective anchor, revision, direction, relation filter, limit and explicit
snapshot. Cursors expire on restart. Select `itf.relationship/0.1-draft` or
omit `contractVersion`.

Relationship and source coverage report available counts against declared
entries. `mapped`, `partial` and `unmapped` describe the anchor's relationship
coverage independently of its search filters. A mapped anchor can return zero
matches. `unmapped` means the prepared mapping declares no link for that
anchor. If a malformed link has an unreadable endpoint, anchor coverage is
`partial` because the link cannot be ruled out. Read the Markdown for any other
authored connection. A declared
unavailable entry returns `record_unavailable`; an unknown ID returns
`not_found`. An exact revision or snapshot mismatch returns
`revision_unavailable` or `snapshot_unavailable`, respectively. A relationship
can remain available when its structured source reference is unavailable.

The seed maps how the five historical cases inform P001 and P002, the scoped
TaRL counterweight, links between the two patterns, and questions from L001/L002
for those patterns. Case-specific lens questions and other source links remain
in the notes. P003's `inspired_by` links stay in the practice family with the
pinned imported exercises. Lens questions and programme theory do not corroborate
effectiveness. The same work may play different roles; separate roles do not
make it two independent sources.

Editors review each relationship against the declared note revisions and SHA-256
digests in the mapping. A changed note makes its links unavailable until the
bindings are reviewed and updated. Review source roles and section anchors
along with changed text, then bump the mapping revision and any changed
relationship revision. The structured view is derived from the canonical notes.

## Snapshot and privacy boundaries

- Preparation is an explicit producer operation. Tool calls receive only the
  in-memory prepared view, not a Git reader, filesystem path, URL loader or updater.
  There are no write, refresh, subscription, funding, contact or payment tools.
- The snapshot identity hashes its source commit, mapping, declared membership,
  metadata, contents, limits and search-mode revision. Each record also retains its
  declared note revision and full-document SHA-256. Query timestamps are not new
  source inspections. Mapping/query changes require a new prepared view and the
  appropriate mapping/implementation revision; an ID is not a credential.
- One view is loaded once at process startup. It is not reloaded if the file
  changes. Old snapshots are not promised. Pagination tokens are authenticated
  with a process-local random key, bound to the view and search; restarting the
  server invalidates old cursors even for the same view.
- Missing or corrupt reference snapshots produce `snapshot_unavailable` from the
  three reference tools. An invalid practice or relationship section is isolated
  from the other families. Startup diagnostics are fixed messages
  on stderr, not paths or raw parser exceptions. There is no query logging,
  telemetry or persistent cursor store in this implementation.
- Prepare only deliberately included public notes. Do not use private applications,
  contacts, assessments, commercial records or source assets. The server software
  remains MIT; current written content uses [CC BY-SA 4.0](../LICENSE-CONTENT.md),
  with earlier MIT grants preserved. Neither licence relicenses linked sources;
  full note rights limits remain. Existing snapshots keep their source revision
  and licensing basis; this source change does not refresh a running server.
- A local subprocess does not make host/model processing or client history local.
  Supply short authorised topics rather than assessment packets; the client may
  retain requests/results. Session metadata is not an identity, credential,
  cross-service link or fee-enrolment signal.

This library server supplies no hosted endpoint, authentication, account enrolment,
package-registry release, live source ingestion or funding-service integration. Hosting it would need
separate operator, access, logging/retention, cost and rate-limit arrangements.
Public source does not promise unlimited free hosting or create a financial fee.

For optional agent-based profile editing, see the separate [hosted profile MCP](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/docs/hosted-profile-mcp.md).
It leaves this library's three-tool, local read-only contract unchanged.

## Checks and compatibility

```sh
node --test tests/package.test.mjs
npm test --prefix mcp
```

The MCP tests use fictional snapshots and the permitted canonical public notes,
with an ordinary SDK client spawning the normal prepare/start path. They cover
schema-checked structured/text results, literal search, shared documents, exact
identity/revision semantics, partial coverage, byte bounds, errors and pagination.
Compatibility observations and exact dependency versions are recorded in
[implementation checks](https://github.com/zhiganov/impact-to-funding/blob/73ba23eae34d43cdb2eb7c6c37c6ba2c2cb4a66f/docs/checks/reference-library-mcp-checks.md).

These checks are not a model trial, native-host certification, human usefulness
test, fresh source review, independent impact evaluation or hosted deployment.
