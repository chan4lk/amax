# Top contributor on the Overview: Shipped and Time tabs

**Change:** 160-top-contributor-tabs · **Created:** 2026-12-04 · **Review:** change

## Problem

The PFR "Amax Overview Page Improvements" (SCRUM-10, SCRUM-11; FR-4.1 to 4.5) asks for the Overview's top contributor
to be ranked two ways. Today Delivery performance names one person, ranked by tasks closed. That doesn't match the
proposals-shipped count shown under it, and nothing ranks people by the hours they log.

Decided: Q4 = yes. The Time leader counts the hours agents logged for the person.

Out of scope: SCRUM-12, 14, 15 and 16 (Overall summary, per-person approvals, GitHub alerts, category pie), and the
mock's old "Revenue" segment.

## Mock Delta

What changes on screen, and where to see it: [`160-top-contributor-tabs`](../../mock/index.html#160-top-contributor-tabs)

- Delivery performance gets a "Top contributor by" tab list, with Shipped (the default) and Time, above the person.
- **Shipped** names who owns the most proposals shipped to Prod this month ("4 proposals shipped to Prod").
- **Time** names who logged the most hours this month ("142.5 h logged this month, 61 h by agents for them").
- Each tab's person has a pin. The proposals-shipped count and its change stay as they are.
- The empty states, and the card without access to Time, are shown in the third card.

## Acceptance Criteria

1. **AC-1** **The tabs.** Delivery performance shows a tab list named "Top contributor by", holding Shipped (selected
   by default) and Time. It follows the WAI-ARIA tabs pattern:
   - `aria-selected` marks the current tab, and the tab panel is labelled by its tab;
   - only the selected tab is in the Tab order;
   - Left and Right arrows (wrapping), Home and End move to a tab and select it.
   Choosing a tab only changes the view. It writes nothing and doesn't reload the page.
2. **AC-2** **Shipped.** It names the person who owns (`owner_user_id`) the most proposals shipped to Prod this
   calendar month. It uses the same In Prod rule (`proposalInProd`), month and project filters as the "Proposals
   shipped to Prod this month" count. Ties go by name. The note reads "N proposal(s) shipped to Prod". This replaces
   the tasks-closed ranking.
3. **AC-3** **Time.** It names the person with the most hours logged in the same calendar month.
   - It counts every live time entry dated in the month, drafts included, deleted entries not.
   - Hours agents logged for the person count toward their total (Q4).
   - The note reads "X h logged this month, Y h by agents for them". The agents part is left out when Y is 0.
   *Review rounds 1 and 2:* "the same calendar month" is one window for both tabs. It runs from the 1st of the month
   of Delivery's `currentDay` (the clock pin, else today in UTC) up to that day, so entries dated after it don't count,
   as for Shipped.
   - Ties go by the latest entry, then by name.
4. **AC-4** **Whose hours.** The Time ranking only covers hours the viewer may see under Time's own rule
   (`hoursVisibleTo`), so it never names, or counts, hours that Team time would hide from them.
   *Review round 1:* applied through `hoursVisibleTo` itself, as written. The build had used the same rule inside
   Time's contracts.
5. **AC-5** **Empty states.** A month with no shipped proposals says "No completed proposals this month". A month
   with no visible hours says "No hours logged this month". The tab list stays.
6. **AC-6** **Module boundaries.** Delivery reads nothing from `time.*`. Time adds its leader through its own Overview
   hook, and `gatherOverview` merges the two into one card by a shared group key. `pnpm check:graph` passes.
   - A viewer without `time:read`, or a workspace without Time, sees Shipped alone, with no tab list.
   - If Time's hook fails, the Time tab says "Couldn't load" and Shipped still shows.
   *Amended in build:* "Couldn't load" covers a failed leader read; Time catches it in its own hook. If Time's whole
   Overview part fails, its tab is left out. The page's existing "Couldn't load Time" notice says so, as for any module.
7. **AC-7** **Pins and chat.** Each tab's person has a `PinButton`. It resolves through a read tool that returns the
   month's top 5 with the same figures and visibility as the card:
   - `get_shipped_leaders` (Delivery) for Shipped;
   - `get_hours_leaders` (Time) for Time.
   Chat can answer "who shipped the most this month" and "who logged the most hours this month" with those tools.
8. **AC-8** **Accessibility.** axe finds no WCAG 2.2 AA violations on the Overview, in the light or dark theme, with
   either tab selected. Switching tabs has no animation when reduced motion is on.

## Tasks

- [x] `T1` — Tabbed top contributor in the metric panel: Shipped and Time tabs (WAI-ARIA, keyboard), per-tab pin, empty and "Couldn't load" states, no motion when reduced (AC-1, AC-5, AC-8 UI)
  Files: packages/core/src/overview.ts, apps/web/components/overview/Panels.tsx, apps/web/components/overview/LeaderTabs.tsx, apps/web/app/(app)/overview.css, apps/web/tests/overview-leader-tabs-160.test.ts
- [x] `T2` — Shipped leader: rank owners by proposals shipped to Prod this month (In Prod rule, same filters as the count), ties by name; `get_shipped_leaders` read tool, top 5, which the Shipped pin resolves through (AC-2, AC-7 Shipped)
  Files: modules/delivery/server/overview.ts, modules/delivery/server/leaders.ts, modules/delivery/mcp.ts, modules/delivery/tests/shipped-leaders-160.test.ts, modules/delivery/tests/overview.test.ts
  Build: `shippedBetween` is the one SQL rule for both the card's count and the ranking. Voiding a Prod deployment lowers both by the same amount (test). In the fixtures, the 068 test's leader is now Ayesha Rahman, with 4 proposals.
  Depends: T1
- [x] `T3` — Time leader: `monthLeaders` contract (live entries in the month, drafts and agent hours included, ties by latest entry then name, limited by `hoursVisibleTo`); the Time hook adds it as a panel in the shared group; `get_hours_leaders` read tool for the pin (AC-3, AC-4, AC-7 Time)
  Files: modules/time/contracts.ts, modules/time/server/leaders.ts, modules/time/server/overview.ts, modules/time/mcp.ts, modules/time/tests/hours-leaders-160.test.ts
  Build: `get_hours_leaders` takes an optional `month`. Review round 1:
  - the default month is the one Delivery's clock gives. `clockOf` moved into `delivery/server/clock.ts`, so the contract doesn't pull in `queries.ts` and import itself in a cycle;
  - round 2: the contract is `currentDay`, and Time stops at that day. A Delivery contract test covers it (pinned, unpinned, and the UTC day edge), and the README lists it. The callers import `clockOf` from `./clock`. The clock tests pin inside a transaction that rolls back, so the shared tenant is never changed;
  - the ranking lives in `time/server/leaders.ts`, not `contracts.ts`, and filters with `hoursVisibleTo`.
  Depends: T1
- [x] `T4` — Merge panels by group in `gatherOverview`: Time's leader joins Delivery performance as a tab; Shipped alone without Time; a failed Time hook shows "Couldn't load" in its tab; module graph stays clean (AC-6)
  Files: apps/web/lib/overview.ts, apps/web/tests/overview-panel-groups-160.test.ts
  Build: `mergeGroups` appends each ranking to the metric panel its `group` names, and drops one whose card isn't there. Review round 1: a ranking is `OverviewPart.leaders` (`{group, leader}`), no longer a panel kind with unused panel fields. The graph check needs `--root` on Windows; with it, the only problem is in a test fixture under `packages/testing/boundaries`, and nothing from 160.
  Depends: T2, T3
- [x] `T5` — End to end and mock: Overview e2e for both tabs, keyboard, pins and axe in light and dark; sync the mock copy; update the 068 e2e that expects the tasks-closed note (AC-1 to AC-8)
  Files: apps/web/tests/e2e/overview.spec.ts, apps/mock/public/mock/index.html, .specclaw/mock/index.html, apps/web/app/(app)/overview.css
  Build: axe flagged the selected tab's `--violet` text on white (about 4.4:1). It now uses `--chip-agent`, and the mock matches. The 160 e2e and 008 pass. 068 still fails at its earlier "v1.8.0 failed in UAT" step, as already recorded in 157 and 159.
  Depends: T4

## Verify

**Verdict:** PASS

- AC-1: pass — `overview-leader-tabs-160` (tab list, `aria-selected`, roving `tabindex`, panel labelled by its tab, per-tab pin). The 160 e2e checks Right and Left arrows (wrapping), Home and End move focus and selection.
- AC-2: pass — `shipped-leaders-160` (ranking by count, then name; voiding a Prod deployment lowers the count and the leader's total by the same amount). The 068 test's leader is now Ayesha Rahman, "4 proposals shipped to Prod".
- AC-3: pass — `hours-leaders-160`: each leader's hours equal their live entries (drafts and agents' hours included), and deleting an entry lowers them. With the clock pinned mid-month, entries after the clock's day don't count. With the clock in another month, Time follows it. `current-day-160` covers Delivery's `currentDay` contract.
- AC-4: pass — `hours-leaders-160` AC4: Nimal's leaders are only the people whose weeks Nimal can see, and there are fewer of them than Maya's (`hoursVisibleTo`).
- AC-5: pass — `overview-leader-tabs-160` AC5: the no-shipped, no-hours and couldn't-load states. Screenshot: the Time tab says "No hours logged this month", because the e2e database's hours are in October.
- AC-6: pass — `overview-panel-groups-160`: Time joins as a tab; without Time, Shipped shows alone; a failed read shows "Couldn't load". The graph check (`--root`) finds nothing from 160.
- AC-7: pass — `get_shipped_leaders` and `get_hours_leaders` are read tools (tests). The Shipped pin is checked in the e2e. `pin-offers-all-159` passes.
- AC-8: pass — the 160 e2e: axe (WCAG 2.2 AA) finds nothing in light or dark, with the Time tab selected and reduced motion on. The selected tab uses `--chip-agent`, after build found 4.4:1 contrast with `--violet`.

Review: CLEAN — 4 rounds, final pass 4025c56d4f, models opus/opus; last round 0/0/4 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix. The final pass's four minors are in `follow-ups.md`. `base_branch` was set to `d9c06996` (159's head) for the size check and the review rounds, and is restored.

Commands:
- `specclaw-verify size` (base d9c06996): 235 production lines against the 400 cap. Exit 0.
- `specclaw-preset-check .`: exit 1, as on every change in this repo (comments and file length). 160 adds no new over-length file: `time/mcp.ts` was cut back to 80 lines, and `delivery/server/overview.ts` went from 113 to 107 lines.
- `specclaw-quality-scan . --gate`: exit 2, gate `not_run` (lizard isn't installed); jscpd found no duplicated lines in 160's files.
- vitest:
  - Time: 263 of 264 pass. The 073 Team-grid timing test ran 2146 ms against a 2000 ms limit; 160 doesn't touch Team time.
  - Delivery: 883 of 886. The `assignProposals` call-site test can't match Windows paths; the two git-history tests pass when run alone.
  - Web: 478 of 479. `pin-refs` fails on 159's `get_release_note` pin, which has no pin spec; it fails at HEAD without 160 too.
- Playwright `overview.spec.ts` against :3502: 160, 008 and 159 pass. 068 still fails at its earlier "v1.8.0 failed in UAT" step (recorded in 157 and 159).

Shots: `shots/app-shipped-light.png`, `shots/app-shipped-dark.png`, `shots/app-time-light.png`, `shots/app-time-dark.png`, `shots/mock.png`. The app matches the mock.

Quality: 872 → 872 duplicated lines repo-wide; none in 160's files, so the refactor step was skipped.
