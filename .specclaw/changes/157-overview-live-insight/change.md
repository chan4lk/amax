# Overview shows live hours, submitted hours and agent activity, without Ready to invoice

**Change:** 157-overview-live-insight · **Created:** 2026-12-03 · **Review:** change

## Problem

The product owner's PFR "Amax Overview Page Improvements" (v0.1, 2 Dec 2026) asks for four changes to the Overview
page, tracked as SCRUM-7, 8, 9 and 17:

- The Hours and Proposals cards don't update until the page is reloaded.
- Ready to invoice isn't wanted on the Overview for now.
- Hours logged counts draft entries and has no hover detail.
- Recent activity mixes people's actions with the agents' and shows no sign of which agents are at work.

The rest of the PFR comes later: SCRUM-13 is 158, and SCRUM-10, 11, 12, 14, 15 and 16 are a later change.

## Mock Delta

What changes on screen, and where to see it: [`157-overview-live-insight`](../../mock/index.html#157-overview-live-insight)

- **Tickets:** two cards, Hours this week and Proposals in flight. Ready to invoice is gone.
- **Hours logged:** counts submitted and approved weeks only. Each point shows its week and total on hover or
  keyboard focus.
- **Recent activity** becomes **Agent activity:** the last 10 things amax's agents did, with an "N running" badge
  and an empty state.

## Acceptance Criteria

1. **AC-1** (SCRUM-7, FR-1.5) The Overview page refreshes its data, without a full reload, when the window regains
   focus and every 60 seconds while it is visible. It doesn't refresh while the tab is hidden, or while a filter change or
   an earlier refresh is still loading. (Amended in verify: a refresh started mid-load aborted the filter's navigation,
   so on a slow server the filter never landed.)
2. **AC-2** (SCRUM-7) While the Overview loads, the page shows its heading and a loading skeleton shaped like the
   tickets and panels. (Amended in build: a Suspense fallback in the page, not `loading.tsx`. A `loading.tsx` in
   `app/(app)/` would also show this skeleton on every module page.)
3. **AC-3** (SCRUM-7, FR-1.1 to 1.4) Hours this week still sums the viewer's entries for the current Monday-to-Sunday
   week, and Proposals in flight still shows the building and verified split. This is unchanged and covered by the
   existing tests.
4. **AC-4** (SCRUM-8, FR-2.1, 2.2) The Overview shows no Ready to invoice card and no other mention of it, and the
   tickets row lays out two cards without a gap.
   - The finance module no longer registers its `overview` hook.
   - `modules/finance/server/overview.ts` and its unit test stay, with a comment saying why the hook isn't
     registered, so switching the card back on is a one-line change.
5. **AC-5** (SCRUM-9, FR-3.1) Hours logged counts only entries whose week is `submitted` or `approved`, both for the
   whole team and when filtered to one project. Unit test: a draft week's hours are left out.
6. **AC-6** (SCRUM-9, Q2 default) The "Logged by agents" series stays.
7. **AC-7** (SCRUM-9, FR-3.3) Each point on Hours logged can be reached with the keyboard. On hover or focus it shows
   the week and its total hours, and screen readers read the same text.
8. **AC-8** (SCRUM-9, FR-3.2) Changing the weeks or project filter still updates the chart without a full reload.
9. **AC-9** (SCRUM-17, FR-7.1, 7.2) The activity block is headed "Agent activity". It lists only items an agent did
   (`agent: true`), newest first, at most 10. Each item keeps its pin to its record. Each module leaves out people's
   lines in its own read (`activity(..., { agentOnly: true })`), so a busy module's people lines can't push its agent
   lines off the card. The card's pin opens the same list (`list_activity` with `agentOnly`). (Review round 1.)
10. **AC-10** (SCRUM-17, FR-7.3) The block's header shows an "N running" badge, where N is the number of agent jobs
    that are switched on (`list_agent_jobs`, `enabled: true`). The badge is hidden when N is 0, or when the viewer
    can't read agent jobs. If the jobs can't be read, it says "Running count unavailable" instead of hiding.
11. **AC-11** (SCRUM-17, FR-7.4) With no agent activity, the block says "No agent activity yet". A feed that fails
    is named ("Couldn't load agent activity from Delivery."), never shown as no activity. A viewer who can read no
    activity feed doesn't get the block. The page still renders if any of these reads fail. (Review round 1.)
12. **AC-12** End to end (`overview.spec.ts`). (Amended in build: no clock pin. The server reads the real date and none
    of these checks depend on which week is current; the existing tests already handle "this week" with patterns.)
    - the tickets are exactly Hours this week and Proposals in flight;
    - Agent activity shows only agent items;
    - a Hours logged point shows its tooltip on keyboard focus.
13. **AC-13** The `068-overview-dashboard` mock section and the deployed mock copy stay balanced; CI's mock checks
    pass.

Out of scope: the export (158), the Shipped and Time tabs, Overall summary, per-person approvals, GitHub alerts and
the category pie. Those are SCRUM-10, 11, 12, 14, 15 and 16.

Product owner to confirm: "N running" counts agent jobs that are switched on. amax keeps no record of runs in
progress, so it can't count only the jobs running at this moment.

## Tasks

- [x] `T1` — Hide Ready to invoice: unregister finance's overview hook, keep its code and test with a comment, two-card tickets row (AC-4)
  Files: modules/finance/module.ts, modules/finance/server/overview.ts, apps/web/components/overview/StatTickets.tsx, apps/web/app/(app)/overview.css
- [x] `T2` — Agent activity: agent items only, newest 10, ask each module for enough items to fill 10 after filtering; "N running" badge from enabled agent jobs (hidden at 0, when unreadable, or when the read fails); "No agent activity yet" empty state; the card always renders for a signed-in viewer (AC-9, AC-10, AC-11)
  Files: apps/web/lib/agent-activity.ts, apps/web/app/(app)/page.tsx, apps/web/components/overview/ActivityFeed.tsx, packages/core/src/module.ts, modules/delivery/server/activity.ts, modules/delivery/mcp.ts, apps/web/tests/overview-agent-activity-157.test.ts, modules/delivery/tests/activity-agent-only-157.test.ts
- [x] `T3` — Hours logged tooltip: a focusable point per week (tabIndex, aria-label "Week N: X h (agents A, people P)"), shown on hover and focus, respecting reduced motion and both themes (AC-7, AC-8)
  Files: apps/web/components/overview/ChartPoints.tsx, apps/web/components/overview/SeriesChart.tsx, apps/web/app/(app)/overview.css, apps/web/tests/overview-chart-points-157.test.ts
- [x] `T4` — Live refresh and loading: a client OverviewRefresh that calls router.refresh() on window focus and every 60 s while the page is visible, paused when it's hidden; a Suspense fallback skeleton shaped like the tickets and panels (AC-1, AC-2, AC-3)
  Files: apps/web/components/overview/OverviewRefresh.tsx, apps/web/components/overview/PanelFilters.tsx, apps/web/components/overview/OverviewSkeleton.tsx, apps/web/app/(app)/page.tsx, apps/web/app/(app)/overview.css, apps/web/tests/overview-refresh-157.test.ts, apps/web/tests/overview-refresh-busy-157.test.ts
- [x] `T5` — Submitted hours only: weeklyHours keeps only weeks with status submitted or approved, for every caller (review round 5 removed the opt-in option), so the Overview trend and get_hours_trend (the chart's pin) match; the agent series stays (AC-5, AC-6)
  Files: modules/time/contracts.ts, modules/time/server/overview.ts, modules/time/tests/overview.test.ts
- [x] `T6` — End to end and mock: overview.spec.ts expects two tickets, agent-only activity and a keyboard-focus tooltip (no clock pin, see AC-12); confirm the mock and its deployed copy match (AC-12, AC-13)
  Files: apps/web/tests/e2e/overview.spec.ts, .specclaw/mock/index.html, apps/mock/public/mock/index.html
  Depends: T1, T2, T3, T4, T5

No new tables or personal-data columns, so no retention entries are needed. No cross-module writes.

## Verify

**Verdict:** PASS
Review: CLEAN — 8 rounds, final pass ee5e21723a, models opus/opus; last round 0/0/2 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix (`base_branch` 9c9df2d8 for the runs, config restored after). Rounds 1-4 did not run: specclaw's done-guard Stop hook fired inside the reviewer's session and replaced its findings with a reply to the hook. They don't count toward the five-pass cap. T4 was reopened for the refresh fix, which kept the hook quiet, and closed after the final pass. Passes that ran: 4 (5, 6, 7 final, 8 final).

- AC-1: pass. `overview-refresh-157.test.ts` covers focus, every 60 s, hidden, and the 5 s focus gap. `overview-refresh-busy-157.test.ts` runs the real PanelFilters and OverviewRefresh: a Period change, a Project change and an earlier refresh each hold the refresh, which runs once they settle. All three cases fail without the busy tracking. On the dev server the filter now lands after 71 s; before the fix it was aborted every minute and never landed.
- AC-2: pass (amended in build). The heading shows at once and a "Loading the overview…" status skeleton shows while the blocks stream in (e2e page snapshot).
- AC-3: pass. The ticket figures are unchanged: the time overview test passes, and the e2e shows the two tickets with their values.
- AC-4: pass. The e2e expects exactly Hours this week and Proposals in flight and no "Ready to invoice" text. The screenshots show the two cards filling the row. The finance overview test still passes on the unregistered hook.
- AC-5: pass. Time overview test: W42 is 87.5 h submitted (58.1 + 29.4), not 141.5 h logged, and CON is 47.5 h. A table test checks the bare contract, get_hours_trend and the project filter; drafts never count for any of them.
- AC-6: pass. The "Logged by agents" series and legend stay (screenshots, tooltip text).
- AC-7: pass. `overview-chart-points-157.test.ts` (tabindex, role img, aria-label per week). In the e2e, keyboard focus on a point shows the tooltip at opacity 1 with "W42: 87.5 h (Logged by agents 58.1 h, Logged by people 29.4 h)".
- AC-8: pass. The e2e's Project select sets `hp=` in the URL without a full reload.
- AC-9: pass. Web table test: agent lines older than 40 people lines, two modules, and a module that ignores agentOnly. Delivery Postgres test: agentOnly in the read and in list_activity, the card's pin. In the e2e (008/157 test), the feed has no person lines and at most 10 items, with axe clean.
- AC-10: pass. Card table test: the badge for 3 and 1 jobs is pinned to list_agent_jobs; with 0 there is no badge; when the jobs can't be read it says "Running count unavailable". The viewer without permission gets 0. The screenshot shows "4 running".
- AC-11: pass. A failed feed is named ("Couldn't load agent activity from Delivery."), the empty state shows only when nothing failed, and a viewer with no readable feed gets no card (unit and card tests).
- AC-12: pass (amended in build: no clock pin). Both e2e tests' 157 steps pass against the dev server at :3000: the tickets, Ready to invoice absent, agent-only activity, the keyboard tooltip and the Project filter. The 068 test then stops at "v1.8.0 failed in UAT" in Waiting on you, which is the dev database's data (that row isn't in its oldest 6 of 14); 157 doesn't touch Waiting on you, and CI runs this test on the fixtures.
- AC-13: pass. The 157 section is in `.specclaw/mock/index.html` and the deployed copy, and `cmp` reports the files identical.

Commands (exit codes):

- `npx vitest run` on the five 157 web tests (`overview-*-157`): 0 (15/15).
- Time module, serially (`--no-file-parallelism`): 0 (53 files, 257 tests) at build. After review: `overview`, `current-week-104` and `mcp`: 0 (10/10).
- Delivery `activity-agent-only-157` and `ingest-ac1`: 0. Finance `overview`: 0.
- `npx tsc --noEmit` in web, time, delivery and core: 0. `pnpm lint`: 0.
- `node scripts/check-module-standard.mjs --root .`: ok (23 modules).
- `npx playwright test` on `overview.spec.ts` (scratch config at :3000, long timeouts): the 008/157 test passes; the 068 test fails at the dev-data step above.
- `specclaw-verify size` (base 9c9df2d8): 0, 269 production lines at build.
- `specclaw-preset-check .`: 1. Repo-wide comment and file-length rules; in 157's files only those, as across the repo (and `time/contracts.ts` was already over 80 lines).
- `specclaw-quality-scan . --gate`: 2. The complexity tool (lizard) did not run; 872 duplicated lines repo-wide, none in 157's files.
- Not run: the full `turbo run test`. On this host it has known host-only failures, so CI is the faithful full run.

Commits after this verify: 158-release-note-export's 74217b2a, 4b041515, 7adb5c95, 66ffca4a and 45a885a9 come after
157's final pass on this stacked branch. 4b041515 and 7adb5c95 change 157's Overview cards and mock section: the
Hours logged tooltip fits its box and matches the mock, the running badge sits at the head's right, and each card's
pin follows its title again. 158's final pass (45a885a922, clean) reviewed all five, and the Overview tests pass on
HEAD (21/21, with `overview-card-pins-157.test.ts`).

Screenshots: `shots/app-light.png`, `shots/app-dark.png` (the Overview: two tickets, W42 tooltip focused, Agent activity with "4 running"), `shots/mock.png`. App matches the mock.

Follow-ups (`follow-ups.md`):

- The 158 mock section came in with 157's proposal commit and should move to 158.
- The mock's tooltip wording differs from the code's ("Week 41" vs "W41: … Logged by agents").
- Tooltip text can overflow its box on very long labels.

Out of scope, seen in verify: on the dev database `gatherOverview` takes 44 s or more, which makes the Overview slow to load there.

Quality: 872 → 872 duplicated lines (none in this change's files; the repo-wide duplicates were left alone).
