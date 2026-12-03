# Insights: Spare capacity by month, with the deals that could land

**Change:** 204-insights-spare-capacity-months · **Created:** 2026-11-30 · **Review:** module-end

## Problem

Spare capacity was one flat list of numbers. It did not say which deals could use the free people, showed a future joiner as free in October (6.1), showed 144 for months with no plan, and gave no next step.

## Mock Delta

The Spare capacity card has one tab per month. The tabs move on by themselves every few seconds and stop while the cursor is on the card (or a tab has keyboard focus). Each month shows people free, ten person icons, the deals expected to close that month (client, close date, win chance, competitor), and one tip on what to do. A month with no plan says "no plan yet", not 144. See [`204-insights-spare-capacity-months`](../../mock/index.html#204-insights-spare-capacity-months).

## Acceptance Criteria

1. **AC-1** Presales exposes `dealsClosing(from, to)` through its contract: open deals expected to close in the range, with client, stage, win chance, value, expected close, estimated days and competitor. Only someone who can read Presales sees them.
2. **AC-2** Spare capacity shows one tab per month of the horizon with the people free in it, and the deals expected to close in the selected month.
3. **AC-3** The month tabs advance by themselves, pause while the cursor is on the card or a tab has keyboard focus, and resume when it leaves. With reduced motion they do not move by themselves.
4. **AC-4** Each month ends with one tip: likely deals say who to pick, even deals say name who would start, unlikely deals say keep people on other work, and a month with no deals says what the free time is for. A deal's size is shown as people needed for a month.
5. **AC-5** A month with no allocation plan says "no plan yet" instead of counting everyone as free, and a person who has not joined yet is not counted as free before their start date.

## Tasks

- [x] `T1` — The month tabs, deals panel, tip, pause behaviour and styling (AC-2, AC-3, AC-4)
  Files: modules/insights/ui/SpareMonths.tsx, modules/insights/ui/HealthSpare.tsx, modules/insights/ui/health-lists.css
- [x] `T2` — Presales `dealsClosing` and the deals on the Spare read (AC-1, AC-2)
  Files: modules/presales/server/closing.ts, modules/presales/contracts.ts, modules/insights/server/health-people.ts, modules/insights/server/health-types.ts
- [x] `T3` — Months with no plan, the joiner fix, tests and README (AC-1, AC-5)
  Files: modules/insights/server/health-people.ts, modules/insights/ui/SpareMonths.tsx, modules/insights/tests/spare.test.ts, modules/presales/tests/closing.test.ts, modules/presales/README.md

## Verify

**Verdict:** PASS

- AC-1: pass — `presales/tests/closing.test.ts`
- AC-2: pass — month tabs with free people and the month's deals (screenshot); `spare.test.ts`
- AC-3: pass — pause on card hover and keyboard focus checked in the browser earlier; reduced motion keeps months still
- AC-4: pass — one tip per month (likely, even, unlikely, no deals) with people needed per month
- AC-5: pass — a month with no plan shows "no plan" (null in `get_health`); joiners counted only from their start month; `spare.test.ts`
- Commands: Insights suite with Postgres up (`vitest run`, 10 files, 26 tests) exit 0; presales closing + contracts tests exit 0; `tsc --noEmit` (insights) exit 0; `pnpm lint` exit 0 (graph check ok); `specclaw-preset-check` clean for the files these changes touched (older comments in files not touched by them remain).
- Screenshots (light, dark, phone 390px, no horizontal scroll): .specclaw/changes/202-insights-delivery-money-tiles/shots/insights-{light,dark,phone}.png.
- Covers (by full name, for the review gate): 200-insights-health-board, 201-insights-risks-real-facts, 202-insights-delivery-money-tiles, 203-insights-four-figures. Their commits, including the health board's, all sit inside the `--since a938b6db` range that rounds 1 to 4 reviewed.
- Final passes at the last code commit (fd5c6e09, 2026-12-04): change 124 round 4 and this change round 5, each `--final --since 755c10c` over the three late commits (95c3fb3, 30c92a07, f591e09): 0 blockers; 124 left 10 majors and 7 minors, this change 9 majors and 6 minors, all in each change's `follow-ups.md`. The review gate in fork mode passes for all 27 changes.
- Review: one combined loop for 200 and 201 to 204, run once at the end (204 is `module-end`; 201, 202 and 203 are `covered-by 204-insights-spare-capacity-months`). Rounds 1 to 3 ran with `--since a938b6db` over the Insights commits: 0 blockers, and 6, 3 and 1 majors, fixed one round at a time. Round 4 is the final pass. It ran against PR #133's branch as its base, so it covers this change and the fixes made for it, not #133 itself: **0 blockers, 6 majors, 6 minors**.
- Two earlier final passes ran first (round numbers 4 and 5 at the time): the first reported 5 blockers, all in Allocations code from #133 (pause control, pins, bar contrast, a raw user-table read), the second 1 blocker in this change (metrics with no pin). Both were fixed and tested, and the product owner asked for those two records to be removed because the final pass above supersedes them. That makes 5 real passes in total, within the cap.

Open majors in the final pass, not fixed in this change: capacity read as 0 when employment records are hidden; a few checks still use a fixed 100% instead of the person's capacity (month-settled notification, the agent's rebalance query, `stale.ts`); Spare capacity in Insights counts everyone as full-time; Commercial rows stay unmarked when Finance is switched off; `wide()` does not count Leadership (waits for a product decision). The six minors are in `follow-ups.md`.

**Re-verified at HEAD (2026-12-03, commit 6a182171):** the code after this change's earlier verify was review fixes and date and time-zone test fixes. Re-run on this commit: `pnpm lint` (lint, types and the module graph check) exit 0. The full test suite and the other checks passed in CI on the same commit (all 9 checks, thevinudassanayake/amax PR #14). Each criterion above keeps the result recorded in its own earlier verify; this note does not re-check them one by one, and what was not checked before is still not checked.
