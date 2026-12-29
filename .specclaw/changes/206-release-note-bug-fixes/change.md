# Release note: new features and bug fixes listed separately

**Change:** 206-release-note-bug-fixes · **Created:** 2026-12-09 · **Review:** change

## Problem

PRD v1.1 "Release Notes and Agent Run Monitoring", story 2: FR-02 and part 1 of FR-05.1. Proposals have no type, so
205's note puts every proposal under New features, and a customer can't tell what was added from what was fixed. The
specclaw sync (`sync/specclaw.ts`, the `amax:sync-specclaw` plugin, the CI sync) carries phase, tasks, PR, verdict, owner
and commits, but no type. This change extends 205: it adds a proposal type and a Bug fixes section.
"Found and fixed before release" comes later (SCRUM-61).

## Mock Delta

What changes on screen, and where to see it: [`206-release-note-bug-fixes`](../../mock/index.html#206-release-note-bug-fixes)

- **Release page, Proposals card:** a fix proposal carries a "Fix" tag. Features carry no tag.
- **Proposal page:** a Type row ("Fix · from its repo" or "Feature · set by Maya Fernando"). Changing it stays in chat
  (an "Ask amax" intent).
- **The exported note:** a new "4. Bug fixes" section (Reference, Fix, Pull request). New features lists only
  features. The later sections are numbered 5 and 6, or 4 and 5 when the release has no fixes and the section is left out.
- **Chat:** "ORB-062 is a feature, not a fix" shows a confirm card. The type survives the next sync.

## Acceptance Criteria

1. **AC-1** `delivery.proposal` gains `type` (`feature` or `fix`, not null, default `feature`) and
   `type_set_by_person` (boolean, default false), in one migration. Existing proposals become features.
2. **AC-2** The file reader (`sync/specclaw.ts`) reads a `**Type:** feature` or `**Type:** fix` line in the change's
   header (before the first `##` heading), in any letter case, with markup around the value ignored. With no line, the
   type is `feature`. Any other value also reads as `feature`, and the sync's output names the change and the value it
   didn't recognise. A table test covers fix, feature, `FIX`, `` `fix` ``, a missing line, an unknown value, and a Type line
   below the header (ignored).
3. **AC-3** Every sync path carries the type: the `amax:sync-specclaw` plugin (`plugins/amax/scripts`, rebuilt), the CI
   sync (`scripts/specclaw-sync-ci.mjs`), the push path (`server/push.ts`) and the `sync_proposal` tool. A change with
   `**Type:** fix` syncs as a fix proposal, and one with no Type line syncs as a feature. A change whose only difference is
   its type is synced, not counted as unchanged. Tests cover the push and the CI script.
4. **AC-4** `update_proposal` takes `type` (`feature` or `fix`) for a hand-made or spec proposal that isn't released or
   withdrawn. It writes through the pending-action confirm as the person (or the agent acting for them), is audited as
   `delivery.proposal.update` with the type before and after, and sets `type_set_by_person`. The confirm card names the
   type change. A hand-made proposal starts as a feature.
5. **AC-5** A sync never overwrites a type a person set: with `type_set_by_person` true, every sync path leaves `type`
   unchanged, whatever the Type line says (the same rule as `owner_set_by_person`, 0021). A test sets a type in chat, then
   syncs a change whose Type line says otherwise, and the type is kept.
6. **AC-6** The note template gains "4. Bug fixes", a table with Reference (key), Fix (title) and Pull request (the PR's
   number from its URL, or "Not recorded"). It lists the release's live fix proposals. New features lists only features.
   No proposal appears in both. A release with no fixes leaves the whole section out, with no heading or blank table, and
   the later sections are numbered consecutively. The 205 rules stay: no `{…}` tag left and no blank field in PROD or UAT
   notes. With no sync, the "No development records are synced" line stays under New features. Rendered-note tests cover a
   release with fixes and features, a release with features only, and a release with fixes only.
7. **AC-7** `get_proposal`, `list_proposals` and `get_release_note` return each proposal's type, and `get_proposal`
   returns whether a person set it. Each feature and fix in `get_release_note`'s fields carries its type. The release page's
   Proposals card tags fix proposals "Fix", and the proposal page shows a Type row with its source ("from its repo" or "set
   by" and the person's name) and an "Ask amax" intent to change it (rule 1). Both are pinnable as today (rule 2).
8. **AC-8** Tests cover:
   - Unit (vitest) for AC-1 to AC-7: the reader table, the sync paths, the chat write and its audit, the sync keeping a
     person-set type, and the rendered notes.
   - The release-note e2e, extended: a release with a fix shows the tag on its page, and its PROD note has "Bug fixes".
   - `pnpm check:graph` and the 158 and 205 release-note tests stay green.
9. **AC-9** The plugin's README and `SKILL.md` and the delivery README name the `**Type:**` line, its values and the
   feature default. The mock has a `206-release-note-bug-fixes` section with fictional data.

## Tasks

- [x] `T1` — Proposal type on screen: migration 0032 (`type`, `type_set_by_person`), reads return the type and who set it, the release page's Proposals card tags fixes "Fix", the proposal page shows a Type row with its source and an "Ask amax" intent, and the read tools' descriptions name the type (AC-1, AC-7)
  Files: modules/delivery/db/migrations/0032_proposal_type.sql, modules/delivery/server/queries.ts, modules/delivery/ui/ReleasePage.tsx, modules/delivery/ui/ProposalPage.tsx, modules/delivery/mcp.ts, modules/delivery/tests/proposal-type-206.test.ts
- [x] `T2` — Reader: the header's `**Type:**` line by tokens (any case, markup stripped, only before the first `##` heading); missing or unknown reads as feature, and an unknown value is reported with its change (AC-2)
  Files: modules/delivery/sync/type-line.ts, modules/delivery/sync/specclaw.ts, modules/delivery/tests/proposal-type-206.test.ts
  Depends: T1
- [x] `T3` — Every sync path carries the type and leaves a person-set type alone: push payload and fingerprint, `upsertSpecProposal`, the repo import, the `sync_proposal` tool, the CI script's output, and the rebuilt plugin bundle (AC-3, AC-5)
  Files: modules/delivery/server/push.ts, modules/delivery/server/services.ts, modules/delivery/sync/import.ts, modules/delivery/mcp.ts, scripts/specclaw-sync-ci.mjs, plugins/amax/scripts/src/read-specclaw.ts, plugins/amax/scripts/read-specclaw.mjs, modules/delivery/tests/proposal-type-206.test.ts, packages/testing/tests/specclaw-sync-ci.test.ts
  Depends: T2
- [x] `T4` — Chat: `update_proposal` takes `type` for hand-made and spec proposals (not released or withdrawn), audited before and after, sets `type_set_by_person`; the confirm card names the type change (AC-4, AC-5)
  Files: modules/delivery/server/lifecycle.ts, modules/delivery/server/proposal-card.ts, modules/delivery/mcp.ts, modules/delivery/tests/proposal-type-206.test.ts
  Depends: T1
- [x] `T5` — Release note: "4. Bug fixes" (Reference, Fix, Pull request) from the release's live fixes, New features only features, the section left out with no fixes and the later sections numbered to match; `get_release_note` gives each its type; rebuild the template (AC-6, AC-7)
  Files: modules/delivery/templates/build.mjs, modules/delivery/templates/release-note.docx, modules/delivery/templates/release-note-templates.ts, modules/delivery/server/release-note.ts, modules/delivery/mcp.ts, modules/delivery/tests/release-note-bugfixes-206.test.ts, modules/delivery/tests/release-note-158.test.ts, modules/delivery/tests/release-note-scope-205.test.ts
  Depends: T1
- [x] `T6` — E2E and docs: a release with a fix shows the tag and its PROD note has Bug fixes; the plugin README, `SKILL.md` and the delivery README name the Type line; check the 206 mock section against the built screens (AC-8, AC-9)
  Files: apps/web/tests/e2e/releases.ts, apps/web/tests/e2e/release-note.spec.ts, plugins/amax/README.md, plugins/amax/skills/sync-specclaw/SKILL.md, modules/delivery/README.md, .specclaw/mock/index.html
  Depends: T3, T4, T5
- [x] `T7` — Review loop fixes at verify: fix what the specclaw-review rounds find, with a test for each (all ACs)
  Files: modules/delivery/
  Depends: T6

## Verify

**Verdict:** PASS
Review: CLEAN — 5 rounds, final pass 28b6fe25d2, models opus/opus; last round 0/0/0 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix (`base_branch` 7ea0aacb, 205's head, for the runs; config restored after). Passes that ran: 5 of 5 (1, 2, 3, 4 final, 5 final). Round 1 found 2 majors (a sync could change a released proposal's type; "set by" was lost past the 100-line history window), round 2 found 2 (the released-type rule disagreed between card and service; a second copy of the PR-number parse), round 3 was clean with 1 pre-existing major (the confirm card didn't check the service's other refusals), and final pass 4 found 1 major (an unanchored trailing PR number). All were fixed, and so were every minor; `follow-ups.md` has every item ticked. T7 held the review-loop fixes.

- AC-1: pass. Migration 0032 adds `type` (check feature or fix, default feature) and `type_set_by_person` (default false); the test shows a new proposal is a feature and `bug` is rejected by the check. Applied to the dev database.
- AC-2: pass. `typeFromHeader` (`sync/type-line.ts`): a 6-row reader table through `readSpecclaw` (fix, `FIX`, `` `fix` ``, missing, unknown value with its note, a Type line below the header ignored).
- AC-3: pass. A push and `sync_proposal` carry the type, and a change whose only difference is its type is synced (`updated: 1, unchanged: 1`). The CI script test ("206 CI carries each change's type") is green (12/12), and the plugin bundle is rebuilt and its tests are green (5/5). Released work keeps its type on every sync path (push, `sync_proposal`, an unknown type), and `repoTypeStale` has a 4-row table.
- AC-4: pass. `update_proposal` with `type` gives a card ("Make TYP-604 a feature", "Fix → Feature · later syncs keep it"), audits `delivery.proposal.update` with the type before and after and the person as actor, and sets `type_set_by_person`. The card and the service share one edit rule (`editRefusal`), checked after the viewer's permission. An 8-row table (released, withdrawn and repo-sourced cases) and a 3-row permission table show they refuse alike, and the type the proposal already has is refused alone and ignored with other edits. In the running app, CON-012 was made a fix through chat, from the proposal page's "Ask amax" button (`shots/chat-card.png`).
- AC-5: pass. A type set in chat stays after a push whose Type line says otherwise, both ways (feature kept over fix, fix kept over feature).
- AC-6: pass. Rendered PROD and UAT notes for features and fixes, features only, and fixes only: headings numbered in order, Bug fixes left out with no fixes, no `{…}` tag and no blank cell. Fixes are under Bug fixes with "#212" or "Not recorded", and features only under New features. `prNumber` is the one PR-number rule for the note and both pages (a 9-row table: GitHub, Azure DevOps and GitLab shapes, suffixes, a link with no number).
- AC-7: pass. `get_proposal` and `list_proposals` give `type` and `typeSetByPerson`, and `get_release_note`'s features and fixes carry their type. The release page tags fixes "Fix" (`shots/app.png`). The proposal page's Type row says "set by Maya" after the chat change (`shots/app-proposal.png`) and names the setter past 100 newer history lines. Rows and cards keep their pins.
- AC-8: pass. Unit tests cover AC-1 to AC-7 (above); the 158 and 205 release-note tests are green and unchanged. The release-note e2e is extended ("206 AC-8": Fix tag, "4. Bug fixes" in the PROD note) but was not run on this host (see Commands).
- AC-9: pass. The plugin README, `SKILL.md` and the delivery README name the Type line, its values and the feature default. The mock's 206 section is in `shots/mock.png`. One gap between the mock and the app: the mock shows the Proposals card as a table with a Type column, and the app shows a "Fix" tag in the list row.

Commands (exit codes):

- Delivery, all tests (Postgres): 2 failed of 969, both host-only. `releases.test.ts` (backslash paths, as recorded for 205) and `create-project-surfaces` AC-3 (a load timeout; it passes alone). The 206 suites: 54/54; the 50 related suites: 495/495.
- `packages/testing` `specclaw-sync-ci.test.ts`: 12/12. Plugin tests: 5/5.
- `npx tsc --noEmit` in delivery and web: 0. `pnpm lint`: 0.
- `node scripts/check-module-standard.mjs --root .`: ok (23 modules). `node scripts/check-graph.mjs --root .`: 1 problem, the deliberate R7 fixture in `packages/testing/boundaries`, not 206's code.
- `specclaw-verify size` (base 7ea0aacb): 0, 231 production lines at build (over half the cap).
- `specclaw-preset-check .`: 1. The repo-wide comment and file-length rules, as for 158, 165 and 205.
- `specclaw-quality-scan . --gate`: 2. The complexity tool (lizard) did not run; 811 duplicated lines repo-wide, none in 206's files.
- Not run: `release-note.spec.ts` (signed-in e2e). On this host it needs the user's :3000 dev server stopped, so CI runs it. Also not run: the full `turbo run test`, which has known host-only failures.

Screenshots: `shots/app.png` (release page, Fix tag), `shots/app-proposal.png` (Type row, set by Maya), `shots/chat-card.png` (confirm card), `shots/mock.png`.

Quality: 811 → 811 duplicated lines (repo-wide; no pair touches 206's files, so no refactor ran)
