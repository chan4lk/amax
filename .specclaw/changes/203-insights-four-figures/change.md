# Insights: the four stat figures say what they mean

**Change:** 203-insights-four-figures · **Created:** 2026-11-30 · **Review:** covered-by 204-insights-spare-capacity-months

## Problem

The four figures under the health band did not say what they measured. Utilisation showed the planned share (97%) as if it were real. Over-allocated listed months without saying which months were clear. Timesheets counted last week only, so the horizon switch changed nothing. Certifications always said "next 90 days", even on the 12-month view.

## Mock Delta

Utilisation shows the real figure from Reports (billable ÷ available, this month so far) beside its target. Over-allocated names the months that have someone over 100% and says "none in" the others. Timesheets in draft counts draft and rejected sheets over the chosen horizon, with the waiting-for-approval count. Certifications expiring follows the 90-day or 12-month switch. See [`203-insights-four-figures`](../../mock/index.html#203-insights-four-figures).

## Acceptance Criteria

1. **AC-1** Utilisation is the Reports figure (billable ÷ available, this month so far) with its target, and the over-allocated line names the months that have someone over 100% and the months that were checked and are clear.
2. **AC-2** Timesheets in draft counts draft and rejected sheets, and the waiting-for-approval count, for every week of the chosen horizon, and the line names the horizon.
3. **AC-3** Certifications expiring counts and lists certifications expiring inside the chosen horizon (90 days or 12 months), and the line names the horizon, in the figure and in Needs attention.

## Tasks

- [x] `T1` — Figure wording and the over-allocated months line (AC-1)
  Files: modules/insights/server/health-stats.ts, modules/insights/server/health.ts
- [x] `T2` — Timesheets over the horizon and certifications following the switch (AC-2, AC-3)
  Files: modules/insights/server/health-people.ts, modules/insights/server/health-attention.ts, modules/insights/server/health-rows.ts
- [x] `T3` — Tests (AC-1, AC-2, AC-3)
  Files: modules/insights/tests/health-stats.test.ts

## Verify

**Verdict:** PASS

- AC-1: pass — Utilisation 84% with its meaning and target; over-allocated shows "Oct, Nov · none in Dec"; `health-stats.test.ts`
- AC-2: pass — Timesheets in draft names the horizon; `health-stats.test.ts`
- AC-3: pass — certifications read the 90-day or 12-month range and say so; `health-stats.test.ts`
- Commands: Insights suite with Postgres up (`vitest run`, 10 files, 26 tests) exit 0; presales closing + contracts tests exit 0; `tsc --noEmit` (insights) exit 0; `pnpm lint` exit 0 (graph check ok); `specclaw-preset-check` clean for the files these changes touched (older comments in files not touched by them remain).
- Screenshots (light, dark, phone 390px, no horizontal scroll): .specclaw/changes/202-insights-delivery-money-tiles/shots/insights-{light,dark,phone}.png.
- Review: not run in this change; one combined review runs at the end (module-end on 204).


**Re-verified at HEAD (2026-12-03, commit 6a182171):** the code after this change's earlier verify was review fixes and date and time-zone test fixes. Re-run on this commit: `pnpm lint` (lint, types and the module graph check) exit 0. The full test suite and the other checks passed in CI on the same commit (all 9 checks, thevinudassanayake/amax PR #14). Each criterion above keeps the result recorded in its own earlier verify; this note does not re-check them one by one, and what was not checked before is still not checked.
