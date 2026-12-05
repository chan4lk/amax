# Timesheet approvals per person, GitHub alerts for others

**Change:** 164-approvals-and-github-alerts · **Created:** 2026-12-05 · **Review:** change

## Problem

The PFR "Amax Overview Page Improvements" (SCRUM-14, SCRUM-15; FR-5.4, 5.5) asks two things of the Overall summary.
Timesheets waiting for approval show as one row per week ("W42 timesheets, 3 submitted"), so an approver can't see,
pick or open one person's week from the card. And only the viewer is ever nudged to connect GitHub: nobody who runs a
team can see who hasn't, so commits and proposals stay uncredited.

Assumed (the plan's Q5 default, open with the product owner):
- Approvals: shown to whoever may approve that timesheet today (`canApprove`), unchanged.
- GitHub alerts: an Admin sees every active person; a PM sees the people allocated to the projects they manage this
  month (AC-4 as amended at verify). Nobody gets an alert about themselves (they keep their own "Connect GitHub", 116).
- At most two people are named; the rest are one "N more people" alert, so the alerts don't push every decision out of
  the summary's six.

## Mock Delta

What changes on screen, and where to see it: [`164-approvals-and-github-alerts`](../../mock/index.html#164-approvals-and-github-alerts)

- Pending decisions: "W48 timesheets · 3 people" becomes one row per person and week, "Ayesha Fernando, W48
  timesheet", with the period, hours and agent share, and "Submitted", tagged Approval.
- Active alerts: "Ayesha Fernando hasn't connected GitHub" with "Ask amax · Remind to connect", Not now and a pin, and
  one "2 more people haven't connected GitHub" alert.

## Acceptance Criteria

1. **AC-1** (SCRUM-14, FR-5.4) Each submitted timesheet the viewer may approve is its own approval row: "<person>,
   <week> timesheet", with its period (Mon–Sun), hours, the share logged by agents and its status, waiting since it was
   submitted. A timesheet the viewer may not approve is not shown. The same weeks are scanned as today (the newest
   eight weeks holding one the viewer may approve).
2. **AC-2** (SCRUM-14) Each approval row is pinned to that person-week (`get_person_week` by its `weekId`, a record
   pin labelled from the week; review round 2); Review opens
   chat with it pinned and "Review <person>'s <week> timesheet" filled in.
3. **AC-3** (SCRUM-14, FR-5.6) Approve selected covers only decisions and approvals, as today: choosing two
   per-person rows opens chat with both pinned and "Approve these 2 items"; chat approves only after the confirm.
4. **AC-4** (SCRUM-15, FR-5.5) An Admin sees one alert per active person with a user account and no GitHub login, other
   than themselves, while the workspace's GitHub app is ready. A PM (the role) sees the same for people allocated
   this month to a project they manage. Anyone else sees none, a project's manager without the PM role included.
   Each alert is pinned to `get_person`. (Amended at verify, 2026-12-05, by the product owner: PM role only.)
5. **AC-5** (SCRUM-15) At most two people are named, the longest-waiting first; when more are missing, one alert says
   "N more people haven't connected GitHub", pinned to a read that lists them all.
6. **AC-6** (SCRUM-15) "Ask amax · Remind to connect" opens chat with the person pinned and "Remind <person> to connect
   GitHub" filled in. A new write tool, `remind_connect_github`, sends the reminder through notifications after the
   confirm. Only someone who may see that person's alert may run it, and it is audited.
7. **AC-7** An alert clears by itself once the person connects; "Not now" hides it for 30 days in that browser.
8. **AC-8** Light and dark, keyboard-complete, axe clean on the Overview; no sideways scroll at 1440, 1024, 768 and
   375 px (163).

## Tasks

The Overall summary's sections (163) already render approval rows and alert cards, with Ask amax, Not now and pins, so
the screen needs no new component: each task changes what a producer sends, and T4 checks the screen against the mock.

- [x] `T1` — Timesheet approvals one row per person and week: the time producer turns each submitted week the viewer may approve into its own approval row ("<person>, <week> timesheet", period Mon–Sun, hours, agent share, Submitted), waiting since submission, pinned to `get_person_week` by `weekId` (review round 2; was `get_timesheet`), Review prompt naming the person; same eight-week scan; Approve selected unchanged (AC-1, AC-2, AC-3)
    Files: modules/time/server/overview.ts, modules/time/tests/overview-approvals-164.test.ts
- [x] `T2` — GitHub alerts for others: a read of active people with a user account and no GitHub login (not the viewer), scoped to an Admin (everyone) or a project's manager (people allocated this month to projects they manage, through delivery's `managedProjectIds` and allocations' `listAllocations`); a `list_people_without_github` read tool (pin "view"); the overview sends at most two named alerts (longest without, pinned to `get_person`, "Ask amax · Remind to connect", Not now 30 days) and one "N more people" alert pinned to the list; only while the GitHub app is ready (AC-4, AC-5, AC-7)
    Files: modules/git-accounts/server/missing.ts, modules/git-accounts/overview.ts, modules/git-accounts/mcp.ts, modules/git-accounts/module.ts, modules/git-accounts/package.json, modules/git-accounts/tests/others-164.test.ts
- [x] `T3` — Remind to connect: the `remind_connect_github` write tool (personId, optional message) through `defineService()`, allowed only for someone who would see that person's alert, audited, emitting `git-accounts.github.remind`; its confirm card; the notification to the person (bell and chosen channels) declared in the module (AC-6)
    Files: modules/git-accounts/server/remind.ts, modules/git-accounts/contracts.ts, modules/git-accounts/mcp.ts, modules/git-accounts/module.ts, modules/git-accounts/tests/remind-164.test.ts
    Depends: T2
- [x] `T4` — End to end and mock: the Overview e2e as an Admin with per-person approval rows (pin, Review, Approve selected with two rows) and GitHub alerts (named, "N more", Remind to connect opens chat with the person pinned), no sideways scroll at 1440, 1024, 768 and 375 px, axe in light and dark; sync the mock copy (AC-1 to AC-8)
    Files: apps/web/tests/e2e/overview.spec.ts, apps/mock/public/mock/index.html
    Depends: T1, T2, T3

## Verify

<!-- Filled by verify: a **Verdict:** PASS|FAIL line, then one `- AC-n: pass|fail — evidence`
     line per criterion, quality before → after, preset check, and screenshot paths
     (or "compared by eye: <who>"). -->

**Verdict:** PASS

- AC-1: pass — `modules/time/tests/overview-approvals-164.test.ts` AC1 (maya sees Nimal, Kasun and Ayesha's W42 rows,
  nimal sees Kasun's; period Oct 12 – Oct 18, hours, agent share, Submitted, since submitted); `overview.spec.ts` 164
- AC-2: pass — each row pins `get_person_week` by `weekId`, label read from the week, Review prompt names the person;
  someone who may not see the week gets nothing; the row's pin offers "Approve Kasun's timesheet" through either tool
- AC-3: pass — `overview.spec.ts` 164: two per-person rows, Approve selected → "Approve these 2 items" with both pinned
- AC-4: pass (as amended) — `others-164.test.ts`: kasun and ayesha (a manager, not a PM) see none, nimal (PM) sees
  Kasun on Fleet Tracker, an Admin everyone but themselves; only while the GitHub app is ready; a closed project names
  nobody; with HR, Delivery or Allocations switched off, no alerts and the list says why
- AC-5: pass — two named, longest first, the rest as one alert pinned to `list_people_without_github`; the summary
  folds after snoozes (core `fold-164.test.ts`, 7 cases; `others-164.test.ts` snooze table); counts are people
- AC-6: pass — `remind-164.test.ts`: card, event payload and audit; refused out of scope, for an Engineer, and with the
  app incomplete, unreadable or removed; the card shows the message sent; `git-accounts.spec.ts` 164 fills the prompt
  and pin chip
- AC-7: pass — an alert clears once Kasun connects; "Not now" on every alert (30 days), the "more" id follows its members
- AC-8: pass — `git-accounts.spec.ts` 164 axe (dark) and `overview.spec.ts` 164 at 1440 and 375 with no sideways scroll;
  1024 and 768 and light-mode axe for these same summary rows and alert cards come from 163's Overview e2e
  (review follow-up: run them in the 164 tests too)

Commands (exit 0 unless noted):
- time `vitest` 273 passed; git-accounts 108 passed; web 517 passed; core `fold-164` 7 passed (core's host-API test
  fails on Windows path separators, before and after 164)
- `tsc --noEmit` core, git-accounts, time, web: clean
- `node scripts/check-graph.mjs`: only the known R7 fixture
- `playwright` 164 tests in `overview.spec.ts` and `git-accounts.spec.ts`: 2 passed
- Size: 313 production lines against 9c2f0879, under the 400 cap
- `node scripts/check-review-gate.mjs --base 9c2f0879 --head HEAD --fork true`: pass

Review: stopped at the five-pass cap (AGENTS.md). Rounds 1–3 and final passes 4 and 5 (opus). After pass 5: 0 blockers,
1 major, 7 minors. The major was AC-4's wording against the PM-role scope, settled by the product owner by amending
AC-4 (above). Open minors, for a follow-up change: the 164 e2e at 1024 and 768 with axe in light and dark; a throttle or
"last reminded" for `remind_connect_github`; a precondition error code instead of `not_found` for "app not ready" and
"module not installed"; one short-week helper for the prompt and `weekLabel`; "Oldest 6 of N" counting people on both
sides; the allocation month by the tenant's calendar, not UTC; `w42SubmittedFirst` on the shared e2e database; the
mock note and `list_people_without_github` description to say "a PM" (AC-4 as amended).
Verdict line: `Review: OPEN — 5 rounds, final pass missing; last round 0/1/7 b/M/m; fix proof not proven: no
review.test_command configured`.

Screenshots: `shots/mock.png`, `shots/app-light.png`, `shots/app-dark.png`, `shots/app-375-dark.png`. Compared by eye
against the mock: they match. The app's named alerts show the project only when the person is allocated this month.

Quality: 872 → 872 duplicated lines (no refactor needed; the pairs it lists were there before 164)
