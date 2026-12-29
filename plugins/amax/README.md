# amax plugin for Claude Code

Developer tools for amax, over the amax MCP server. The plugin is meant to grow: each capability is
one skill under `skills/`.

| Skill | What it does |
|---|---|
| `/amax:sync-specclaw` | Pushes this repo's specclaw change status (phase, tasks, PR, verdict, review findings) to the amax project's proposals |

## Install

```text
/plugin marketplace add chan4lk/amax
/plugin install amax@amax
```

The plugin connects to `https://amaxerp.com/api/mcp`. Set `AMAX_MCP_URL` to use another
amax. Sign in when Claude Code asks, the first time a tool runs. If you already added amax as an MCP
server yourself, either connection works.

## Set up a repo

1. Add the project key to `.specclaw/config.yaml`:

   ```yaml
   amax:
     project: CON
   ```

2. Ask the project's PM to link the repo in amax chat: "link CON to https://github.com/example/portal,
   default branch main". amax refuses pushes from any repo other than the linked one, and only the
   default branch named there may update every change.

## Sync

```text
/amax:sync-specclaw
```

The skill reads `.specclaw/` at your current commit, asks amax for a preview, and applies after you
confirm. `.specclaw` must have no uncommitted changes, so the commit sent describes what is synced.

What amax accepts:

- **Who:** you're on the project (Engineer) or manage it (PM). Every write is recorded under your name.
- **Where:** only the project's linked repo. An unknown project is refused: amax never creates one from a push.
- **What:** a push from the default branch stored with the link covers every change. A push from any other branch covers
  only its own change (`specclaw/<NNN-slug>`), since it may have been cut from an older main. Never
  moves a proposal to Released, which comes from Prod deployments; a finished change amax has never seen comes in
  from the default branch as Released history. Never a step back to an earlier phase. Never a proposal
  made by hand or from another source.
- **When:** never a proposal from a commit older than the one it was last pushed from. A commit time in
  the future is refused. Pushes to one project run one at a time, and each push applies all of its
  changes or none of them.
- **How much:** at most 200 changes per call (over 1 MB, the review findings go in further calls after the changes), inside amax's per-caller rate limit. A push with nothing
  new returns `unchanged`. It adds no row to the Repo sync card, and one audit entry records the commit
  it was read at.
- **Owner:** a proposal's owner is the person the repo names: an `**Owner:** <email>` line in the change's header, else
  whoever added its `change.md`, matched to someone on the project in amax. Never just whoever pushed.
- **Type (206):** a proposal is a feature or a fix, from a `**Type:** feature` or `**Type:** fix` line in the change's
  header (any case, markup around the word ignored). A missing line is a feature, and so is any other value, which the
  sync names in a note. A type a person sets in amax (chat's `update_proposal`) stands: later syncs keep it. Release
  notes list fixes under Bug fixes and everything else under New features.
- **Review findings (209):** the reader sends each change's review findings from `review/round-<n>.json` and
  `follow-ups.md`: a fingerprint, severity, class, file, rounds, state and the first sentence or two of the text (300
  characters at most), never the scenario. Ticked in `follow-ups.md` is resolved; unticked there, or in the last round that
  ran, is open; anything else is resolved. It also sends the `**Review:**` line. amax stores each finding once, never
  deletes one, and keeps one that a person closed in amax closed. A change with no review files sends no findings, so the
  stored ones stay; a round file that can't be read does the same and is named in a note. Findings sync even when
  nothing else changed, and on Released changes.
- **Duplicates:** two change folders with the same number are both skipped ("two changes numbered 074: …") and
  the push is flagged for a person. Renumber one of them; CI refuses a PR that adds a reused number.
- **Hours (104):** the reader also sends each change's commits (those whose subject names it, `specclaw(<NNN-slug>)`
  or `[specclaw] <NNN-slug>`: id, author email, time). amax estimates hours per author, proposal and day from the commit
  times (commits less than 90 minutes apart are one session, counted from 30 minutes before the first; at most 8 h a
  day, on the author's own calendar) and drafts them as a timesheet suggestion for the author, found by a verified git
  identity. Your own sync drafts only your own commits; CI's credential drafts for every author. Only when an Admin has
  switched commit time on for the author's legal entity, only for days that have ended, each commit once however many
  syncs carry it; a squash merge isn't counted again. A draft says who pushed it, so a person can dismiss one that
  isn't theirs, and it never blocks their own commits. Nothing is logged until the person accepts; a wrong
  figure is corrected in chat after accepting. The result counts `drafted`, `unlinked` (commits whose author isn't
  linked) and `unverified` (someone else's commits in your own sync).

Each project's page in amax shows a **Repo sync** card: the linked repo, the last sync, and refused pushes with their reasons.

## Sync on every merge (CI)

`.github/workflows/specclaw-sync.yml` pushes after every merge to `main` that touches `.specclaw/`, through the same
`sync_specclaw` tool, so merged changes reach the board without anyone running the skill. It pushes `main` first,
then each open `specclaw/*` branch (merged or archived ones are left out). When the whole of `main` fits in one push (200 changes or fewer), it also withdraws a
proposal whose folder was deleted from `main`. To set it up:

1. In amax chat, as an Admin, create a credential for it: "create an API credential named amax CI with scope
   delivery:write and tools sync_specclaw, acting for <the PM's email>, for 365 days". The key is shown once.
2. Add three repository secrets: `AMAX_URL` (for example `https://amaxerp.com`), `AMAX_SYNC_API_KEY` (the key) and
   `AMAX_SYNC_ACT_FOR` (the PM's user id).

Every CI push shows on the Repo sync card as "amax CI for <PM>". With none of the secrets set, the job passes with a
notice that nothing was synced. It fails when only some are set, when it reads no changes on `main`, or when amax
refuses a push (with amax's reason). A push that would withdraw more than half of the project's proposals withdraws
none and is flagged for a person. If those folders really were deleted, run the workflow by hand (Actions → specclaw
sync → Run workflow) with `confirm_withdraw` set to the number the hold named.

## Sync automatically with a Claude Desktop routine

The sync reads your local checkout, so it runs as a **local** scheduled task on your machine, not as
a cloud routine.

1. In Claude Desktop, open **Code**, then create a new scheduled task (routine).
2. Set the folder to the repo, and pick a schedule, for example every hour on weekdays.
3. Use this prompt:

   ```text
   /amax:sync-specclaw --apply
   ```

With `--apply`, the skill applies the preview unless amax flags it with `needsReview`. Standing skips
don't set the flag: Released changes waiting for a Prod deployment, or a branch behind main. Anything
else sets it, so the run stops and the preview stays in the task's history for you to review.

The plugin sends only the repo's normalised name (`github.com/example/portal`), never credentials from
your `origin` URL. amax refuses a repo URL that contains a user name or token.

## Develop

`scripts/read-specclaw.mjs` is generated from `scripts/src/read-specclaw.ts`, which reuses amax's own
specclaw reader (`modules/delivery/sync/specclaw.ts`). After changing either, run `pnpm build:plugin`
from the amax repo root. `plugins/amax/tests/reader.test.ts` fails when the bundle is out
of date.
