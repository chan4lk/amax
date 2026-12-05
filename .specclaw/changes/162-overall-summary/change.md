# Overall summary on the Overview: grouped rows and recently completed releases

**Change:** 162-overall-summary · **Created:** 2026-12-04 · **Review:** change

## Problem

The PFR "Amax Overview Page Improvements" (SCRUM-12; FR-5.1, 5.6) asks for the Overview's "Waiting on you" card to
become an overall summary. Its rows should be grouped by kind, and it should list the releases that recently
completed, each with an Export action that downloads 158's release note. Today the card mixes decisions, timesheets and
nudges in one list, and shows no completed releases.

Assumed for Q3, open with the product owner: the card is called "Overall summary", the PFR's own wording.

Out of scope: one row per person for timesheet approvals (SCRUM-14) and GitHub alerts for other people (SCRUM-15).
Those later changes fill the Approvals and Alerts groups this change adds.

## Mock Delta

What changes on screen, and where to see it: [`162-overall-summary`](../../mock/index.html#162-overall-summary)

- The card's heading is "Overall summary".
- Rows sit under group headings, in this order: Decisions, Approvals, Alerts, Recently completed releases.
- Up to five completed releases, newest first: project and version, the day it completed, who released it, and an
  Export button.
- Only decisions and approvals have a checkbox for Approve selected.

## Acceptance Criteria

1. **AC-1** **Heading.** The card that leads the Overview is headed "Overall summary". It keeps its place, its
   card pin and "Approve selected".
2. **AC-2** **Groups.** `OverviewWaiting` gets a `group` (`decision`, `approval`, `alert`, `release`). Rows show under
   the group headings Decisions, Approvals, Alerts and Recently completed releases, in that order. Each heading is a
   row header for its group, read as such by screen readers.
   - Rollbacks, proposals to approve and agent suggestions are decisions.
   - Timesheets waiting for the viewer's approval are approvals.
   - Nudges (`snoozeDays`, such as "Connect your GitHub account") are alerts.
   - A group with no rows isn't shown. With no rows at all, the card says "Nothing is waiting on you".
3. **AC-3** **Recently completed releases.** The five releases most recently completed (by completed day, then
   completion time), on active projects the viewer can read. Each row shows:
   - project and version;
   - the completed day;
   - who released it: whoever recorded the completing Prod deployment, a person or an agent acting for one.

   Each row is pinned to `get_release`. The group's pin reads `list_recent_releases`, which returns the same rows the
   card shows (review round 1: `list_releases` with `status: "completed"` also listed closed projects, in another order).
4. **AC-4** **Export.** Each release row has an Export link. It downloads the PROD `.docx` release note through 158's
   route, the same file as the release page's "PROD .docx". Its accessible name is "Export PROD release note for
   <project> <version>". It is a read: nothing is written and chat isn't opened. A release whose PROD note isn't
   offered shows no Export.
5. **AC-5** **Selection.** Only decision and approval rows have a checkbox. "Select all" and "Approve selected" cover
   only those rows. Releases and alerts are never sent in bulk.
6. **AC-6** **How many.** Decisions, approvals and alerts together keep the current limit of 6 rows, with the "Oldest 6
   of N" line. Completed releases are listed separately, at most 5, and don't count toward that limit.
7. **AC-7** **Accessibility.** axe finds no WCAG 2.2 AA violations on the Overview in the light or dark theme. Export,
   the group rows and the checkboxes all work from the keyboard.

## Tasks

- [x] `T1` — The card: "Overall summary" heading, rows under group headings (Decisions, Approvals, Alerts, Recently completed releases) as row headers, empty groups hidden, checkboxes only on decisions and approvals, the 6-row limit for those three groups and up to 5 releases apart, an Export link for a row that carries a download (AC-1, AC-2 screen, AC-4 screen, AC-5, AC-6, AC-7)
  Files: packages/core/src/overview.ts, packages/core/src/index.ts, apps/web/components/overview/WaitingTable.tsx, apps/web/components/overview/WaitingGroup.tsx, apps/web/app/(app)/overview.css, apps/web/app/(app)/page.tsx, apps/web/lib/overview.ts, apps/web/tests/overview-summary-groups-162.test.ts, apps/web/tests/attention-116.test.ts
- [x] `T2` — Every row says its group: rollbacks, proposals to approve and agent suggestions are decisions; timesheets are approvals; the GitHub nudge is an alert (AC-2)
  Files: modules/delivery/server/overview.ts, modules/time/server/overview.ts, modules/git-accounts/overview.ts, apps/web/lib/overview.ts, modules/delivery/tests/overview.test.ts, modules/time/tests/overview.test.ts, modules/git-accounts/tests/nudge-116.test.ts
  Depends: T1
- [x] `T3` — Recently completed releases: the 5 most recently completed on active projects, with project, version, completed day and who recorded the completing deployment, each pinned to `get_release`, its Export pointing at 158's PROD note route when the note is offered; the group's pin reads `list_releases` with `status: "completed"` (AC-3, AC-4)
  Files: modules/delivery/server/completed.ts, modules/delivery/server/overview.ts, modules/delivery/tests/completed-releases-162.test.ts
  Depends: T2
- [x] `T4` — End to end and mock: the Overview e2e for the heading, groups, selection, Export download and axe in light and dark; update the 068 e2e for the new heading; sync the mock copy (AC-1 to AC-7)
  Files: apps/web/tests/e2e/overview.spec.ts, apps/web/tests/e2e/releases.ts, apps/web/tests/e2e/release-note.spec.ts, apps/mock/public/mock/index.html
  Depends: T3

## Verify

**Verdict:** PASS

- AC-1: pass — `overview-summary-groups-162` AC1 (heading "Overall summary", Approve selected kept); the 162 e2e; the 068 e2e now finds the card by its new heading.
- AC-2: pass — `overview-summary-groups-162` AC2: every group in order, an empty group hidden, releases alone, each heading a `scope="rowgroup"` row header, "Nothing is waiting on you" with no rows. Producers: delivery's `overview.test` (rollbacks and proposals are decisions), time's `overview.test` (approvals), `nudge-116` (the GitHub nudge is an alert). The e2e checks the order in the real app.
- AC-3: pass — `completed-releases-162`: the five newest on active projects, newest first, with who recorded the completing deployment (a person, or "Claude for …"). Each row is pinned to `get_release`. The group's pin is `list_recent_releases`, which returns the same rows in the same order and never includes a closed project's release (review round 1 variant tests; AC-3 amended).
- AC-4: pass — `completed-releases-162` AC4 (a completed Prod release gets `/api/delivery/releases/<id>/note?env=prod`; a UAT release gets none); `overview-summary-groups-162` AC4 (the link and its accessible name, no link when the note isn't offered, no chat button). The e2e downloads `Contoso Portal_PROD Release Note_<version>.docx` by pressing Enter on Export.
- AC-5: pass — `overview-summary-groups-162` AC5 (checkboxes only on decisions and approvals); the e2e's Select all checks only those and leaves alerts and releases without checkboxes.
- AC-6: pass — `overview-summary-groups-162` AC6 (6 of 8 decisions with "Oldest 6 of 8 shown.", releases 5 of 7, newest first, apart from the six).
- AC-7: pass — the 162 e2e: axe (WCAG 2.2 AA) finds nothing in light or dark; Export works from the keyboard.

Review: CLEAN — 5 rounds, final pass 9e8f64e238, models opus/opus; last round 0/0/2 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix. Round 2 returned not_run (the done-guard fired inside the reviewer) and doesn't count: 4 passes. This loop also reviewed **161-release-note-pin-spec** (`**Review:** covered-by 162-overall-summary`): its build is in 706039dc, and its final-review fix (pin spec `keep`, note pins' `createdAt`) in 9e8f64e2. Open minors are in `follow-ups.md`. `base_branch` was set to `4b884358` (160's verify) for the size check and the rounds, and is restored.

Commands:
- `specclaw-verify size` (base 4b884358): 237 production lines against the 400 cap (before the review fixes). Exit 0.
- `specclaw-preset-check .`: exit 1, as on every change in this repo (comments and file length). 162 adds no new over-length file. `delivery/pins.ts` is back to 79 lines; `delivery/server/overview.ts` is 110 (108 before). `delivery/mcp.ts` is 194 (193 before; the new `list_recent_releases` tool).
- `specclaw-quality-scan .`: 872 → 872 duplicated lines repo-wide, none in 162's files.
- Graph check (`--root`): nothing from 162 (only the R7 boundary fixture, which breaks the rule on purpose).
- vitest:
  - Web: 498 of 498.
  - Delivery: 162's and the note tests pass (38). The full run still has `create-project-surfaces` and the `assignProposals` call-site test failing, as before 162 (Windows paths and load).
  - Time `overview.test`, git-accounts `nudge-116`, chat (68) and mcp (20) pass.
- Playwright against :3502: the 162 test and 158's and 159's note tests pass. 068 still fails at its earlier "v1.8.0 failed in UAT" step, because the e2e database has been changed by earlier runs (recorded in 157, 159 and 160).

Shots: `shots/app-light.png`, `shots/app-dark.png`, `shots/mock.png`. The app matches the mock's structure. This e2e database has no approvals or alerts left, so those groups don't show in the shots; the unit test and the e2e cover them.

Quality: 872 → 872 duplicated lines (no refactor needed)
