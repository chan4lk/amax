# Insights: a health board across the company, then the agent briefing

**Change:** 200-insights-health-board · **Created:** 2026-11-20 · **Review:** covered-by 204-insights-spare-capacity-months

## Problem

The Insights tab (change 026) is a weekly agent briefing: points, risks, opportunities, talent, market, trends and the recurring jobs. Almost all of it is written text recorded by agents. The real numbers that the other modules already hold, such as hours, billing, allocations, pipeline, certifications, hiring and access reviews, barely appear, so a project manager or admin cannot open the tab and see at once how delivery, people and money are doing, or what needs them this week.

## Mock Delta

Insights is rebuilt top to bottom the way Reports and Allocations were. A health board goes on top: a title row, the original sentence, two hero cards (Delivery health, Money), four figures, spare capacity by month beside a Needs attention list, and a Coming up timeline. Everything already on the page stays below it unchanged. Open `.specclaw/mock/index.html#200-insights-health-board`.

## Acceptance Criteria

1. **AC-1** The page reads top to bottom: title row (Insights and the scope chip, Everyone or My projects), the original sentence, the band of two hero cards, four figures, spare capacity beside Needs attention, Coming up, then the existing sections in their current order.
2. **AC-2** Delivery health shows how many projects are on plan, behind plan and over plan this month, using the same hours-against-plan figures as Reports. A PM sees only the projects they manage; an Admin sees all.
3. **AC-3** Money shows ready to invoice and invoiced against contract value, by currency. Only people who can read finance see it. Anyone else sees one line saying money is for Finance and Leadership, never zeros.
4. **AC-4** The four figures are utilisation against the target, over-allocated people in the chosen horizon, timesheets not yet submitted for last week with the number waiting for approval, and certifications expiring in 90 days. Each comes from its own module's contract and shows a dash with a note when the viewer may not read it.
5. **AC-5** The chart shows spare capacity (people free, in FTE) for each month of the chosen horizon, with a line giving the open pipeline and its weighted value.
6. **AC-6** Needs attention lists one ranked row per problem with a coloured dot, problems first: people over 100%, projects behind or over plan, timesheets not submitted or waiting, certifications expiring, the access review lag (Admin), open joiner and leaver checklists, and open roles. A row the viewer may not read is left out, not shown empty. Experience-score drops and mandatory-training completion are not included.
7. **AC-7** Coming up lists, in date order, one line per event with a date pill: certifications expiring and joiners and leavers in the next 30 days.
8. **AC-8** Every card, figure, list row and timeline line has a pin that resolves through the read tool `get_health` to that exact part.
9. **AC-9** `get_health` returns the figures with the page path to show, `show_insights` opens the page at a horizon, the module has chat rules and suggestions, and the bot answers "how is delivery doing" and "what needs me this week" from tool figures only.
10. **AC-10** Every figure follows its source module's own permission. Admin and anyone without managed projects see everyone; a PM sees their own projects and the people on them.
11. **AC-11** Nothing that was on the page before is removed or reworded: the sentence, the horizon switch, Board pack, the briefing with Discuss with amax, risks with their tab, opportunities, talent, market, trends and the recurring agent jobs with their switch.
12. **AC-12** The page works in light and dark and on a phone with no sideways scroll, and has no form or write.
13. **AC-13** When a module is not installed, its card or row is left out with one line saying so.

## Tasks

- [x] `T1` — Health data layer: delivery, money, people, attention and coming rows from the other modules' contracts (AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-10, AC-13)
  Files: modules/insights/server/health.ts, health-delivery.ts, health-money.ts, health-people.ts, health-attention.ts, health-rows.ts, health-stats.ts, health-scope.ts, health-types.ts, modules/reports/contracts.ts, modules/insights/module.ts
- [x] `T2` — The health board on the Insights page, above the existing sections (AC-1, AC-11, AC-12)
  Files: modules/insights/ui/Health.tsx, HealthBand.tsx, HealthStats.tsx, HealthSpare.tsx, HealthNeeds.tsx, HealthComing.tsx, health.css, health-lists.css, InsightsPage.tsx
- [x] `T3` — Read tools, pins, chat rules and suggestions (AC-8, AC-9)
  Files: modules/insights/health-tool.ts, mcp.ts, pins.ts, chat-rules.ts, chat-suggestions.ts, module.ts
- [x] `T4` — Tests for the board (AC-1 to AC-9)
  Files: modules/insights/tests/health.test.ts

## Verify

**Verdict:** PASS

Automated: the Insights tests pass (16, of which 7 are new and cite AC-1 to AC-9), the Reports tests still pass (29), the type-check is clean for insights, reports and web, and the module graph check reports only the known false positive under packages/testing/boundaries.

- AC-1: pass — test "AC1 AC4 AC6 …"; screenshots of the page as Admin, as PM, in dark and on a phone are in `shots/`.
- AC-2: pass — test "AC2 delivery health …"; the three project rows match the Reports page for the same viewer.
- AC-3: pass — tests "AC3 AC10 a PM who may not read finance …" and "AC3 an Admin sees money …".
- AC-4: pass — test "AC1 AC4 AC6 …" checks the four figures in order.
- AC-5: pass — test "AC5 spare capacity …" (3 months for 90 days, 12 for 12 months).
- AC-6: pass — ranking checked by test; the access-review, checklist and open-role rows were seen on the screen. Experience drops and mandatory-training completion are not built.
- AC-7: pass — test "AC7 coming up …".
- AC-8: pass — test "AC8 AC9 a pin names one part …"; the pins were not clicked in a browser.
- AC-9: pass — test "AC8 AC9 …"; the real bot was asked "How is delivery this month?" and "What needs my attention this week?" as the PM and both answers matched the board and stayed within the PM's projects.
- AC-10: pass — test "AC3 AC10 …" (a PM with one project sees scope mine, one project, no money). pm.demo also holds Leadership, so it can read finance and sees the Money card; a PM without Leadership does not.
- AC-11: pass — the briefing, risks, opportunities, talent, market, trends and recurring jobs are on the page below the board in the screenshots.
- AC-12: pass — light, dark and 390 px screenshots show no sideways scroll. Keyboard use and reduced motion were not checked with a tool.
- AC-13: not checked — implemented with installed() checks but not tried with a module switched off.

Not run: the specclaw-review loop (tool not installed), the quality scan (needs jq), the browser e2e spec and `next build`. Compared by eye: not yet by a person.

**Re-verified at HEAD (2026-12-03, commit 6a182171):** the code after this change's earlier verify was review fixes and date and time-zone test fixes. Re-run on this commit: `pnpm lint` (lint, types and the module graph check) exit 0. The full test suite and the other checks passed in CI on the same commit (all 9 checks, thevinudassanayake/amax PR #14). Each criterion above keeps the result recorded in its own earlier verify; this note does not re-check them one by one, and what was not checked before is still not checked.
