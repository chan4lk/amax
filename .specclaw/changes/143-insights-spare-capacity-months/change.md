# Insights: Spare capacity by month, with the deals that could land

**Change:** 143-insights-spare-capacity-months · **Created:** 2026-11-30 · **Review:** module-end

## Problem

Spare capacity was one flat list of numbers. It did not say which deals could use the free people, showed a future joiner as free in October (6.1), showed 144 for months with no plan, and gave no next step.

## Mock Delta

The Spare capacity card has one tab per month. The tabs move on by themselves every few seconds and stop while the cursor is on the card (or a tab has keyboard focus). Each month shows people free, ten person icons, the deals expected to close that month (client, close date, win chance, competitor), and one tip on what to do. A month with no plan says "no plan yet", not 144. See [`143-insights-spare-capacity-months`](../../mock/index.html#143-insights-spare-capacity-months).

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
- Screenshots (light, dark, phone 390px, no horizontal scroll): .specclaw/changes/141-insights-delivery-money-tiles/shots/insights-{light,dark,phone}.png.
- Review: one combined loop for 138 and 140 to 143, run once at the end (143 is `module-end`; 140, 141 and 142 are `covered-by 143-insights-spare-capacity-months`, and 138 reviewed no differently). Rounds 1 to 3 ran with `--since a938b6db` over the Insights commits: 0 blockers, and 6, 3 and 1 majors, fixed one round at a time. The final pass (round 4, 4 of 5 passes) reviews the whole change against `main`.

**Stop (blockers open, recorded for the product owner).** The final pass reports 5 blockers, all in Allocations code that belongs to #133 (`modules/allocations/server/overcheck.ts`, `ui/Header.tsx`, `ui/Conflicts.tsx` twice, `ui/board.css`). This branch is stacked on #133, which is not merged, so against `main` the final pass counts #133's code as part of this change. This change does not touch Allocations (0 files differ from #133). The product owner decided on 2026-12-03 to stop the loop here and not change that code in this PR: those findings are #133's to fix and re-review. Three of the five were `minor` or `major` in #133's own review (124).

Open majors in the Insights code, not fixed in this change: the Commercial scan treats "the manager cannot read finance" as "no risk" and retires the row; Spare capacity counts every person as 1.0 FTE where Allocations uses the HR capacity; `wide()` (who sees every project) still decides from "manages no project", which waits for a product decision. Open minors are in `follow-ups.md`.

