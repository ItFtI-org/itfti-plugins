# Prepare an impact-profile update for app.itfti.org

Use this guide when someone asks their agent to create or update a public impact profile for [app.itfti.org](https://app.itfti.org).

## Choose the route

1. **Hosted profile MCP, if it's connected.** If your tools include `profile_prepare_update`, use it. Show the signed-in handle and exact field-by-field diff. Use the hosted approval flow below.
2. **Offer to connect it, if it isn't.** Explain first that the server at `mcp.itfti.org` keeps an encrypted copy of their sign-in session, and that they sign in themselves in the browser. Add the connection only if they agree. In a chat app such as Claude.ai you can't add it yourself: call it "the ItFtI connector", give the address `https://mcp.itfti.org/mcp`, and walk them through the clicks. In a coding agent, offer the command. In Claude Code, offer the optional `itf-profile` plugin: `claude plugin install itf-profile@impact-to-funding`, after `claude plugin marketplace add https://github.com/zhiganov/impact-to-funding.git` if they haven't added the marketplace. After a restart, they open `/mcp`, choose `plugin:itf-profile:itfti` and sign in. If they already have a connection to `mcp.itfti.org`, use it instead of adding a second one. The [setup guide](https://github.com/zhiganov/impact-to-funding/blob/main/docs/hosted-profile-mcp.md) has the steps for each. Browser confirmation is the default. Explain the extra authority before offering chat approval for existing-profile updates.
3. **A local file, if they'd rather not use a server, or your host can't add a remote MCP.** This route skips the hosted profile service. Your agent provider's normal processing and retention still apply. Use the local-file steps below.

Establish the approved public content first. Then use the hosted approval flow
or the numbered local-file steps.

## Hosted approval flow

1. Read the current profile and prepare only the chosen changes. Show the
   returned signed-in handle and exact diff. If the diff is empty, there is
   nothing to publish.
2. For a changed existing profile, an opted-in connection can receive a one-use
   `updateId`. Wait for the person's explicit approval of that exact draft in
   chat, then call `profile_publish_update` with that ID. A publishing grant
   gives the connection write authority; it is not approval of this draft.
3. Without an eligible `updateId`, use `profile_publish` with the candidate and
   `expectedCid`. The person opens the returned link and confirms in their
   browser. First publication uses `profile_publish`; removal uses
   `profile_unpublish` with the current CID. A connection that opted in to
   publishing and removing text-only records gets an `approvalId` for removal
   instead, confirmed in chat with `profile_confirm_removal`; otherwise both
   need browser confirmation.
4. Draft IDs and confirmation links expire after ten minutes. A stale or expired
   draft needs a fresh preparation, diff and approval. Read the public profile
   after a successful write; check an uncertain outcome before another attempt.

The server checks the chat-publishing grant, draft binding and record revision.
It relies on the client to show the diff and wait for the person's approval.
The person can call `profile_revoke_publishing` to remove this connection's chat
publishing permission while keeping sign-in, drafting and browser-confirmed
updates. `profile_sign_out` ends access across the account's clients.

## 1. Establish the approved content

Read the current profile or the material the person supplied. Keep their own wording, report IDs, revisions, review basis and state faithful to the source. Include only content they approve for anyone to read.

The app loads the current source record when the person imports the file. It preserves `createdAt` and compatible unknown fields. Do not put those fields in the draft.

## 2. Write the local draft

Use this wrapper exactly:

```json
{
  "format": "itf.profile-draft/0.1-local",
  "changes": {
    "summary": "A replacement summary",
    "areas": ["One area", "Another area"],
    "supportProfile": "https://example.org/itf-manifest.json",
    "badge": "https://example.org/itf-card.html",
    "reports": []
  }
}
```

Every field inside `changes` is optional, but at least one is required.

| Field | Replacement value |
|---|---|
| `summary` | One string. |
| `areas` | An array of strings. Use `[]` to clear all areas. Areas of impact are tags that find similar profiles and projects: keep each short and reusable, such as `access to services`. The app stores them in lowercase. |
| `supportProfile` | An HTTPS URL string. Use `""` to clear it. |
| `badge` | An HTTPS URL string. Use `""` to clear it. |
| `reports` | An array of report objects. Use `[]` to clear all reports. |

Supplied fields replace the corresponding editor fields. Omitted fields stay unchanged. Reports use the app's string fields. Required fields are `id`, `url`, `revision`, `provenance` and `state`. Optional fields are `title`, `period`, `published` and `statusUrl`.

The app rejects unknown fields, non-string values, unsupported format versions and drafts over 48,000 UTF-8 bytes. Do not add account identifiers, record-managed timestamps such as `createdAt` or `updatedAt`, OAuth data, credentials or instructions to the file.

See the app's complete [fictional JSON example](https://app.itfti.org/examples/profile-draft-fictional.json) and [format notes](https://github.com/zhiganov/itfti-website/blob/main/app/README.md#agent-prepared-drafts). The example is not evidence about a real person.

Write the draft to a destination the person chooses, outside this skill's checkout. Give them that path.

## 3. Hand off for review and publication

Ask the person to:

1. Open [app.itfti.org/edit](https://app.itfti.org/edit) and sign in with the account that holds the profile.
2. Under **Import a profile draft**, choose the JSON file.
3. Check every changed field and any fields the import cleared.
4. Select **Review before publishing** and inspect the complete public preview.
5. Publish only if the preview is correct, using the app's normal approval checkbox.

Import changes only the current browser tab. It does not save or publish anything. The app validates the candidate and checks the source CID on publication. A source conflict requires a fresh review rather than another blind write.

## Limits

Reuse an existing hosted-MCP connection rather than adding a second one.
Keep draft IDs, confirmation links and credentials out of shared logs.
On the local-file route, the person reviews and publishes in the app.

For either route, report validation or a public result only after inspecting it
through an authorised tool or browser read. Keep private evidence and other
people's contact details out of the draft.
