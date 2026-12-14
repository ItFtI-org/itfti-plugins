# Prepare a project draft for app.itfti.org

Use this guide when someone wants a project page on [app.itfti.org](https://app.itfti.org). The result is a local JSON draft. If it includes a theory of change, also show it as a Mermaid diagram and a text list.

## Choose the account and the kind of page

- **A project the account runs:** Use `view: "stated"` for the project's own theory. Leave `project.unclaimed` out or set it to `false` for a new page.
- **A project the account doesn't run:** Set `project.unclaimed: true` to publish an unclaimed page. Use `view: "inferred"` for a theory of change you reconstructed from outside the project; the app shows it as "reconstructed by" you. Check who will hold the record before preparing the draft. The public page names that account, shows the theory as an assessment by that account, says the project hasn't claimed the page or written the reading, and tells the project to email hello@citizeninfra.org to have the page claimed, changed or removed.

- **A page another account offered to this one:** Start a new page from it with `project.movedFrom`. See [Hand a page over](#hand-a-page-over).

To add an inferred theory to an existing unclaimed page, use its `projectUri` in the signed-in account. A theory-only draft can leave out `project`. If an edit includes project fields, it changes only the fields it names: anything left out, `unclaimed` included, keeps its current value. To clear an optional field, send `""` for text or a link, or `[]` for a list. The project's `name` is always required.

## 1. Establish the approved public content

Read the project material the person supplies or has cleared for use. Agree what anyone may read before adding it to the draft. A published theory of change is public too. Leave out private notes, restricted evidence and private links. Keep report IDs, revisions, review basis and state faithful to the source.

Use [understanding and learning](learning.md) to develop a theory, or the [reconstruction playbook](../playbooks/reconstruct-theory-of-change.md) to explain existing work. Say whether the theory is the project's stated account or an inferred reading. Keep activities and outputs separate from outcomes.

When a project adopts a reconstruction as its own, record who made the decision, when, and which version they adopted. Use a separate source, such as meeting notes or a dated confirmation from someone authorised to speak for the project. The publication record identifies the publishing account and publication time. If adoption is unconfirmed, keep the reading `inferred` and leave it off the project's own page.

Give each link its own `support` judgement using the [claim guidance](claims.md). Give the reason in `mechanism` or in the cited evidence. Say what the source covers and keep contrary evidence visible. Use `not-assessed` where support is unknown or hasn't been assessed. An assessment that found too little evidence is `insufficient`. Don't guess which links hold.

## 2. Write the local draft

Use a JSON object with only these top-level fields:

| Field | Value |
|---|---|
| `format` | Required. Use exactly `"itf.project-draft/0.1-local"`. |
| `project` | A project object with `name` and any of the optional fields below. |
| `theoryOfChange` | A theory object with `view`, `title`, `nodes` and `links` and any of the optional fields below. |
| `funding` | Optional list of up to 20 funding entries, as described below. Each becomes its own public record after the project is published. |
| `projectUri` | Optional. For an update, use the record's `at://<DID>/org.itfti.project/<TID>` URI in the signed-in account. The key is the project record's 13-character TID. The app also accepts a handle in place of the DID. Leave this field out for a new project. |

Include at least one of `project`, `theoryOfChange` and `funding`. Omit any unused part. Leave out `$type`, `contributors`, `offeredTo`, `movedTo`, `createdAt` and `updatedAt`: the app names contributors, and the holder sets `offeredTo` and `movedTo` with their own approval. Use `movedFrom` and `readings` only as [Hand a page over](#hand-a-page-over) describes. Don't add `project` inside `theoryOfChange`. The app will fill that reference with the published project's URI and CID.

### Project fields

Text limits use UTF-8 bytes. Some also count graphemes, or characters as a reader sees them. Apply both limits where listed.

| Field | Value |
|---|---|
| `name` | Required string. Up to 120 graphemes and 1,200 bytes. |
| `summary` | String. Up to 300 graphemes and 3,000 bytes. |
| `areas` | Up to 8 strings. Each is up to 80 graphemes and 800 bytes. Areas of impact are tags that find similar profiles and projects: keep each short and reusable, such as `access to services`. The app stores them in lowercase. |
| `links` | Up to 8 objects. Each needs `label` (string, up to 60 graphemes and 600 bytes) and `url` (a URI string). |
| `status` | String up to 32 bytes. Use `active`, `paused` or `ended`. |
| `unclaimed` | Boolean. Set to `true` if the account holding the record doesn't run the project. |
| `reports` | Up to 10 report objects, as described below. |
| `supportProfile` | Link to where the project says how people can support it: a page or an `itf-manifest.json` file. |
| `movedFrom` | For a page started from one offered to this account: that page's `at://` URI. Leave out `projectUri`. Set `unclaimed` to `true` only if this account doesn't run the project either. |
| `readings` | Up to 10 exact versions of theories of change other accounts reconstructed, to show on the page under "Reconstructed by others", each `{ "uri", "cid" }` for an `org.itfti.theoryOfChange` record. Mostly for a page started from an offered one. |

Each report needs `id` (up to 128 bytes), `url` (a URI), `revision` (up to 64 bytes), `provenance` and `state`. All are strings. Use `self-report`, `ai-assisted`, `peer-review` or `independent-evaluation` for `provenance`. Use `current`, `corrected`, `out-of-date` or `withdrawn` for `state`. Both are limited to 32 bytes. Optional strings are `title` (up to 120 graphemes and 1,200 bytes), `period` (up to 64 bytes), `published` (a date and time with a time zone) and `statusUrl` (a URI).

### Theory of change fields

| Field | Value |
|---|---|
| `view` | Required string up to 32 bytes. Use `stated` for the project's own theory. Use `inferred` for a reconstruction on an unclaimed page. |
| `title` | Required string. Up to 120 graphemes and 1,200 bytes. |
| `period` | String describing the time covered. Up to 64 bytes. |
| `nodes` | Required array of up to 40 node objects. |
| `links` | Required array of up to 80 link objects. |
| `uncertainty` | String. The main gap or open question, up to 300 graphemes and 3,000 bytes. |
| `method` | String. How it was made: what you read and when, the playbook or tools used, whether an AI agent drafted it, and who checked it. Up to 300 graphemes and 3,000 bytes. Pages show it under "How it was reconstructed". Fill it in for an outside reading. |

Each node needs:

- `id`: a unique string of 1 to 32 lowercase ASCII letters, digits or hyphens.
- `kind`: a string up to 32 bytes. Use `activity`, `output`, `outcome`, `impact` or `condition`.
- `label`: a string up to 120 graphemes and 1,200 bytes.

A node may also have a `note` string of up to 300 graphemes and 3,000 bytes, and a `shortLabel` of a few words for the diagram, up to 40 graphemes and 400 bytes. Pages show the short label in the diagram and the full label on demand. Without one, the diagram uses the label's first clause, so put the key words first.

Each theory link needs:

- `from` and `to`: IDs of two different nodes in `nodes`.
- `support`: a string up to 32 bytes. Use `supported`, `partly-supported`, `insufficient`, `conflicting` or `not-assessed`.

A theory link may also have:

- `relation`: a string up to 32 bytes. Use `condition` for a dependency. `causes` is the default.
- `mechanism`: a string up to 300 graphemes and 3,000 bytes.
- `assumptions`: up to 5 strings, each up to 200 graphemes and 2,000 bytes.
- `evidence`: up to 5 objects. Each needs `title` (string, up to 120 graphemes and 1,200 bytes) and `url` (a URI string).

### Fictional examples

The Lantern Repair Desk example shows an update to a project's own page. The project, sources and record URI are fictional. For a new unclaimed page, see the fictional [Alder Tool Library draft](https://github.com/zhiganov/impact-to-funding/blob/1c88db3202f09527b9d409387dd56bd79c4066e5/tools/itfti-records/examples/alder-tool-library-draft.json).

```json
{
  "format": "itf.project-draft/0.1-local",
  "projectUri": "at://did:web:lantern-desk.example.org/org.itfti.project/3lpfi6abcde23",
  "project": {
    "name": "Lantern Repair Desk",
    "summary": "Volunteers help residents fix small household items at a drop-in repair desk.",
    "areas": ["Repair", "Access to tools"],
    "links": [
      { "label": "Project website", "url": "https://example.org/lantern-desk" }
    ],
    "status": "active",
    "reports": [
      {
        "id": "spring-2026",
        "url": "https://example.org/lantern-desk/spring-report",
        "title": "Spring repair desk report",
        "period": "March to May 2026",
        "published": "2026-06-15T00:00:00Z",
        "revision": "2",
        "provenance": "self-report",
        "state": "corrected",
        "statusUrl": "https://example.org/lantern-desk/spring-report/correction"
      }
    ],
    "supportProfile": "https://example.org/lantern-desk/itf-manifest.json"
  },
  "theoryOfChange": {
    "view": "stated",
    "title": "How the repair desk could help residents",
    "period": "March to May 2026",
    "nodes": [
      { "id": "drop-ins", "kind": "activity", "label": "Hold repair drop-ins" },
      {
        "id": "guided-repairs",
        "kind": "output",
        "label": "Residents get help with repairs",
        "note": "Counts cover help at the desk."
      },
      { "id": "later-repairs", "kind": "outcome", "label": "Residents make later repairs on their own" }
    ],
    "links": [
      {
        "from": "drop-ins",
        "to": "guided-repairs",
        "support": "supported",
        "relation": "causes",
        "mechanism": "Volunteers help on the spot. The report logs help given at the sessions.",
        "evidence": [
          { "title": "Spring repair desk report, revision 2", "url": "https://example.org/lantern-desk/spring-report" }
        ]
      },
      {
        "from": "guided-repairs",
        "to": "later-repairs",
        "support": "not-assessed",
        "mechanism": "Practising a repair might help residents repeat it. Nobody followed up.",
        "assumptions": ["Residents can get the tools they need."]
      }
    ],
    "uncertainty": "We don't know whether residents repair things on their own later."
  }
}
```

Save the JSON at a destination the person chooses, outside the skill folder. Give them the path. Keep Mermaid in Markdown, outside the JSON.

### Funding entries

Use `funding` for money or support the project received or applied for, as the project states it. It is the project's own statement: the funder hasn't confirmed it. Each entry is published as its own public record, so leave out anything the person wants to keep private, such as a rejected application.

| Field | Value |
|---|---|
| `funder` | Required object with `name` (up to 120 graphemes and 1,200 bytes) and `website` (an https link to the funder's own site). Optional: `orgId` (an organisation ID from published grants data, such as 360Giving, up to 64 bytes) and `funderFile` (an https link to the funder's published funder file). |
| `outcome` | Required string. Use `awarded`, `pending`, `rejected` or `withdrawn`. Only awarded entries appear on funder pages. |
| `programme` | String. The programme or call, up to 120 graphemes and 1,200 bytes. |
| `year` | Integer. The year of the decision, or of the application if there is no decision yet. |
| `kind` | String. Use `grant`, `in-kind`, `prize` or `contract`. |
| `amount` | Object with `value` (a whole number) and `currency` (a three-letter code, such as `GBP`). Leave it out if the person would rather not say. |
| `evidence` | An https link to public evidence: the funder's announcement or a grants database entry. Required when the project is unclaimed. |

Leave out `project`, `createdAt` and `updatedAt`: the app or MCP fills them in. Entries with the same funder website belong to the same funder page.

## 3. Check and show the draft for approval

If you have the tools, run this from the repository root. The checker is for repository checkouts with Node.js 22 or later and the record tool's dependencies. It isn't in the Claude Code plugin.

```sh
node tools/itfti-records/draft.mjs check FILE
```

Replace `FILE` with the draft path. The checker checks the JSON shape and the graph. On success it prints a fenced Mermaid block followed by the plain text list. A project-only draft prints a success message with no diagram. Funding entries are listed after that, one line each.

The checker reports wrapper and disallowed-field problems, plus the first record or graph error in each supplied part. Fix the reported problems and check again.

Without the checker, check the fields, types and limits above by hand. Check that node IDs are unique and each link joins two existing, different nodes. For a theory, draw a fenced `mermaid` flowchart from those same nodes and links. Use simple diagram IDs, escape label text and keep HTML and click actions out. Use each node's short label, or the first clause of its label. Draw impact nodes with double side bars (`[[...]]`). Use a thick arrow for `supported` and an ordinary arrow for `partly-supported`. Use dotted lines for links with insufficient, conflicting or unassessed support. Label assessed arrows with their support in words (supported, partly supported, not enough evidence, evidence conflicts), and condition links with "condition". Leave unassessed arrows unlabelled: the text list names the support of every link.

For example, the theory above can be shown like this:

```mermaid
flowchart LR
  accTitle: How the repair desk could help residents
  accDescr: The diagram shows where residents get help and what is still unknown. The list below explains each link.
  n0["Hold repair drop-ins"] ==>|"supported"| n1["Residents get help with repairs"]
  n1 -.-> n2["Residents make later repairs on their own"]
```

- **Hold repair drop-ins → Residents get help with repairs. Supported.** Volunteers help on the spot. The spring report, revision 2, logs help given at the sessions.
- **Residents get help with repairs → Residents make later repairs on their own. Not checked yet.** Practising a repair might help residents repeat it. Nobody followed up. This assumes residents can get tools.

Show the exact draft JSON for approval, including the update target if supplied. For a theory, show both the Mermaid diagram and the text list. In the list, name both ends of each link, its support and any condition, mechanism, assumptions or evidence. If the draft changes, show the revised version for approval.

## Publish it

Choose the first route that fits. The person approves every publish or removal, in their browser or, where they allowed it at sign-in, in chat. Don't ask for their password.

1. **Hosted MCP, if it's connected.** If your tools include `project_publish`, use it.
   - Call `project_list` first when updating, to find the project's `at://` URI for `projectUri`.
   - Call `project_publish` with the checked draft object. Show the person the returned account handle and preview: the project fields or the before-and-after changes, and the theory of change as a text list.
   - Give them the `confirmUrl`. They open it, review the preview and any theory diagram, then approve, cancel or ask for changes. The link expires after ten minutes.
   - If the tool returns an `approvalId` instead, the change is text only and the person allowed chat approval at sign-in. Show them the account and the exact preview, wait for their explicit approval in chat, then call `project_confirm` with the `approvalId`.
   - Call `project_publish_wait` with the `pendingId`. On `still_waiting`, call it again. On `changes_requested`, show their note, revise the draft, check it again and call `project_publish` again. On `approved`, give them the public link. On `partial`, read the outcome and use the offered theory-only retry. On `cancelled` or `expired`, stop and ask what they want.
   - To remove a project or one theory-of-change version, use `project_unpublish` or `theory_unpublish` the same way.
   - To hand a page to another account, use `project_offer` and `project_move` the same way. See [Hand a page over](#hand-a-page-over).
   - A draft's `funding` entries are shown in the preview and written after the project. To add, edit or remove funding on a published project, use `funding_list`, `funding_publish` and `funding_unpublish` the same way. Each preview shows the entry as the project page will show it.
   - To publish the person's own part in someone else's project page, see [publish your part in a project](contributions.md#publish-your-part-in-a-project).
   - If the confirmation page asks them to sign in again, that is the one-time approval for project records, or for funding records the first time they publish funding.
2. **Offer to connect the hosted MCP, if it isn't connected.** Explain it and add it only if they agree, as in step 2 of the [profile update guide](profile-draft-handoff.md#choose-the-route). In Claude Code, that's the optional `itf-profile` plugin.
3. **The app.** Hand the person the JSON file. They sign in at [app.itfti.org](https://app.itfti.org), open **Your projects**, and import it into a new project or the project it updates. The app shows a preview and publishes only after they approve it. Imported funding entries wait until the project is published, then each is reviewed and published on its own under **Funding**.

Whichever route publishes it, each theory of change becomes a new version. Earlier versions stay listed on the project page.

## Hand a page over

A project page can move from the account that holds it to another one, usually the project's own account. It can also move between two accounts that don't run the project; then the new page stays unclaimed. Old links keep working: the old page then says it moved and links to the new one. It takes three steps, each approved by the account that writes it:

1. **The holder offers the page.** In the app: **Hand this page over**, at the end of the project's editor. With the MCP: `project_offer` with the project's `key`, its current `expectedCid` from `project_list`, and the other account's Bluesky handle. The offer is public. Nobody is notified: give the other person the start link the app or the tool returns.
2. **The other account starts its own page from it.** In the app: open the start link while signed in, choose what to keep, then publish. With the MCP: `project_publish` with a draft whose `project` has `movedFrom` set to the offered page's `at://` URI, and no `projectUri`.
3. **The holder marks the old page moved.** In the app: **Mark this page moved** in the same editor section. With the MCP: `project_move` with the new page's `at://` URI. This can't be undone. The holder can also remove the old page's theory versions and funding entries.

### Prepare the new owner's draft

Use `project_list` (holder) or the offered page's address to find the `at://` URI for `movedFrom`. Copy the project fields the new owner wants to keep, and check them with the person: the new page is their own statement. Contributors and the old page's readings come across without being listed. List `readings` only to choose different ones.

First ask whether the new account runs the project. If it doesn't, set `project.unclaimed: true`, keep the theory `inferred`, and publish it as the new holder's reconstruction: the "keep it as the holder's reconstruction" choice below isn't available, because unclaimed pages don't show other accounts' reconstructions.

For the old page's theory of change, ask the person which they want:

- **Publish it as the project's own:** copy it into `theoryOfChange` with `view: "stated"`. If it was a reconstruction, record who in the project decided to adopt it, as in [step 1](#1-establish-the-approved-public-content).
- **Keep it as the holder's reconstruction:** only for a reconstruction (`inferred`). List its exact version under `project.readings`. It shows on the new page once the move is complete.
- **Leave it out.** They can add a theory later.

The app copies the old page's funding entries as drafts to review. In an MCP draft they don't come across by themselves: list the ones the new owner wants in `funding`. Either way they are published again as the new owner's statements.

A fictional example, with the offered page's URI:

```json
{
  "format": "itf.project-draft/0.1-local",
  "project": {
    "name": "Alder Tool Library",
    "summary": "Neighbours lend and borrow household tools.",
    "movedFrom": "at://did:plc:fictionalneighbours00000000/org.itfti.project/3mwcj3b6uak2f"
  }
}
```

The app and the MCP check that the page is offered to the signed-in account, and check again just before publishing.

## Limits

The checker leaves the file unchanged. A pass means the draft's shape and graph are valid. Checking the account and the evidence is still up to you.

An older app or MCP may refuse an inferred draft even for an unclaimed project. If the route refuses it before creating a confirmation, check the account and the unclaimed flag. Use the other route if it supports unclaimed pages. Keep the draft if neither route accepts it. The same goes for a draft with `movedFrom`: an older app or MCP refuses it.
