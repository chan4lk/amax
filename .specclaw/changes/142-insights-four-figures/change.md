# Insights: the four stat figures say what they mean

**Change:** 142-insights-four-figures · **Created:** 2026-11-30 · **Review:** covered-by 143-insights-spare-capacity-months

## Problem

The four figures under the health band did not say what they measured. Utilisation showed the planned share (97%) as if it were real. Over-allocated listed months without saying which months were clear. Timesheets counted last week only, so the horizon switch changed nothing. Certifications always said "next 90 days", even on the 12-month view.

## Mock Delta

Utilisation shows the real figure from Reports (billable ÷ available, this month so far) beside its target. Over-allocated names the months that have someone over 100% and says "none in" the others. Timesheets in draft counts draft and rejected sheets over the chosen horizon, with the waiting-for-approval count. Certifications expiring follows the 90-day or 12-month switch. See [`142-insights-four-figures`](../../mock/index.html#142-insights-four-figures).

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

<!-- Filled by verify. -->
