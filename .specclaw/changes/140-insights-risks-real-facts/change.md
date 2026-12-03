# Insights: Projects at risk, computed from real data

**Change:** 140-insights-risks-real-facts · **Created:** 2026-11-26 · **Review:** covered-by 143-insights-spare-capacity-months

**Status:** backfill. The product owner told the build to go ahead without the specclaw flow (2026-11-26, "I will tell you when to use specclaw") and asked for this proposal on 2026-11-29. The code is built and was shown on screen; **approval is pending**. `agent-briefs.md` keeps the first build instructions, which describe an earlier design that was replaced, so this page is the source of truth.

## Problem

The three tabs of "Projects at risk" on Insights showed typed sample rows: a risk percentage nobody could explain (71%, 48%), a typed "worse" trend, typed sentences, a "Due Nov 14" with no meaning, and People risks that looked only at one month and named no person. A reader could not tell what the number meant, where it came from or what to do. Delivery now says how late a project will be against its go-live date, Commercial says how much is invoiced, and People says who is away and how much that costs the plan, all computed by the daily risk scan from the real tabs.

## Mock Delta

The card keeps its title, its Delivery / Commercial / People switch and its pin. Under it each tab is one slim line per project, worst first, so ten or twenty projects still read at a glance. Each line has a tinted accent (red, amber or green; violet for Commercial), the project name and its date or contract kind, a one-line headline, a bar, a big percentage with a plain label, Ask amax (See more on People) and a pin. Nothing opens on click and nothing shows a formula or a money amount. See [`140-insights-risks-real-facts`](../../mock/index.html#140-insights-risks-real-facts).

**Out of scope** (separate, uncommitted work on the same page, to get its own change): the health board tiles (Delivery health ring, Money as percentages, Planned utilisation, Over-allocated months, Timesheets) and the page-wide Reports-style restyle.

## Acceptance Criteria

1. **AC-1** Each of the three tabs lists one line per project the viewer may see (a PM sees the projects they manage, Admin sees all), worst first, so the card stays short with many projects. A project without the data its tab needs gets no line, and a line the scan can no longer support (go-live passed, no open tasks, no contract) is retired at the next run instead of staying (a permission-checked, audited write; a project the scan could not evaluate keeps its row, and the trend compares with an earlier day, so a rerun does not reset it). A PM sees only the projects they manage on the read side as well. The typed Delivery and Commercial sample rows are gone from the seed data.
2. **AC-2** Delivery reads each active project through Delivery's `contracts.ts` (new `listProjectSchedules`): go-live date, sprint start, sprint tasks done, and the tasks still open on the project's proposals that are not released or withdrawn. Delivery gains one column, `delivery.project.go_live_date` (migration 0025), seeded for the three demo projects (HR Insights also gets its Kanban cycle dates so a pace exists). The schedule read takes a reader and the project ids it is asked about, and applies the reader's `delivery:read` scope. A new write tool, `set_go_live_date` (Admin or the project's PM, through `defineService`), sets, changes or clears the date from chat.
3. **AC-3** The Delivery percentage is the share of the needed time that is missing: pace is sprint tasks done divided by days since the sprint start (at least 1); days needed is open tasks divided by pace; days left is go-live minus today; risk is 1 minus days left over days needed, between 0 and 95 (95 when nothing is done). A project with no go-live date, no sprint start, no open tasks or a go-live date already past gets no row. The result is stored by the daily risk scan as `risk:delivery:<KEY>`, as the project's manager, with the figures it used. A unit test covers the formula and the no-row cases.
4. **AC-4** A Delivery line shows the name, "Live <date>", the trend, a headline ("18 days late. Done about Nov 10." / "On time, N days to spare." / "Nothing finished yet."), "Today · <date>" and "Goal · <date>", a progress bar toward the goal flag at its right end (solid is where the work will be on goal day, striped red is what is still missing, a dot marks it with "You will be here on <goal>"), and the percentage labelled "of the time is missing". Projects whose go-live is beyond the horizon (90 days, or 365 for 12 months) are left out.
5. **AC-5** The Delivery trend compares the new percentage with the project's previous stored row: "worse" when it rose by 5 points or more, "better" when it fell by 5 or more, otherwise "steady" (also on the first run). It shows "↓ worse" in red, "↑ better" in green and "steady" in yellow, and the same labels are used on the other tabs.
6. **AC-6** Commercial reads each project's contract through Finance's `listContractRefs` (finance:read per legal entity) and stores `risk:commercial:<KEY>` with only percentages: invoiced share of the contract value and the share still to invoice, plus the contract kind; a project with several contracts in one currency is added together, and the line says when other currencies were left out. The row needs `finance:read`, so others do not see it. No amount appears in the stored row or on screen; a unit test checks the row contains none. The line reads "72% invoiced. 28% still to invoice." with a violet bar and the percentage labelled "invoiced".
7. **AC-7** People covers the days from tomorrow to the project's go-live date, or to today plus 90 when it has none or it is later, month by month (a project with no working day left before go-live gets no People row): for each person and month, planned work is the working days of that month inside the window times their allocation percent, and lost work is their approved leave days in the same stretch times it. The project's percentage is lost over planned, or the drop in logged hours if that is higher, capped at 95. A person with two allocation rows for the same project and month counts their leave once. The row stores up to four people with days, dates and share of the gap, and how many are away.
8. **AC-8** A People line shows the project and its client, the label "Away · until go-live <date>" (or "next 90 days"), the two people with the biggest effect as initials badges ("5 days", the first tagged "biggest effect") and "+N more", a thin bar of plan on track against at risk, and the percentage labelled "of the plan at risk". It has no trend. Its button reads "See more".
9. **AC-9** Every line has a PinButton that resolves to its insight, and one amax button. The Ask amax prompts are conversational and never explain a formula: Delivery asks for a short summary and suggestions marked 🔴 now, 🟠 soon, 🟢 keep an eye on; Commercial asks how it is going so far in words with no numbers, amounts or percentages; People (See more) asks who else is away and how much each person matters. The Insights chat rules say the same, so replies follow it.
10. **AC-10** Insights imports other modules only through their `contracts.ts` (Delivery, Finance, Allocations, Leave, HR, Time); `pnpm check:graph` passes. The tabs work in light and dark and at phone width, with keyboard use and reduced motion respected.
11. **AC-11** Nothing else on Insights is removed or reworded by this change. Existing tests that asserted the old sample rows are updated; the Insights tests pass.

## Tasks

- [x] `T1` — The three slim-line views of Projects at risk: Delivery bar and headline, Commercial shares, People badges with See more, trend labels and the Ask amax prompts (AC-1, AC-4, AC-5, AC-8, AC-9, AC-10, AC-11)
  Files: modules/insights/ui/Risks.tsx, modules/insights/ui/insights.css
- [x] `T2` — Delivery data: the go-live column, the schedule read through Delivery's contract and the seeded dates (AC-2)
  Files: modules/delivery/db/migrations/0025_go_live_date.sql, modules/delivery/contracts.ts, modules/delivery/fixtures/index.ts
- [x] `T3` — The daily risk scan computes and stores the Delivery, Commercial and People rows, and the typed sample rows are removed from the seed (AC-1, AC-3, AC-6, AC-7)
  Files: modules/insights/server/risk.ts, modules/insights/fixtures/data.ts
  Depends: T2
- [x] `T4` — Chat rules for answers to the Ask amax prompts (AC-9)
  Files: modules/insights/chat-rules.ts
- [x] `T5` — Tests: formula and no-row cases, trend carry-over, Commercial shares with no amounts, and the existing tests updated for the new rows (AC-3, AC-6, AC-11)
  Files: modules/insights/tests/delivery-risk.test.ts, modules/insights/tests/agents.test.ts, modules/insights/tests/insights.test.ts, modules/insights/tests/standard.test.ts
  Depends: T3
- [x] `T6` — Review round 1 fixes: the go-live write tool, retiring unsupported rows, per-manager visibility, computed trend, one count per person and month, summed contracts, scoped schedule read (AC-1, AC-2, AC-5, AC-6, AC-7)
  Files: modules/delivery/mcp.ts, modules/delivery/server/go-live.ts, modules/delivery/server/schedule.ts, modules/insights/server/store.ts, modules/insights/server/risk.ts, modules/insights/server/risk-delivery.ts, modules/insights/server/risk-commercial.ts, modules/insights/server/risk-people.ts, modules/insights/ui/RiskPeople.tsx, modules/insights/tests/delivery-risk.test.ts, modules/insights/tests/agents.test.ts
  Depends: T5
- [x] `T7` — People risk counts leave only up to the project's go-live date (AC-7, AC-8)
  Files: modules/insights/server/risk-days.ts, modules/insights/server/risk-people.ts, modules/insights/server/risk.ts, modules/insights/ui/RiskPeople.tsx, modules/insights/tests/delivery-risk.test.ts, modules/insights/tests/agents.test.ts
  Depends: T6
- [x] `T8` — Tests for the review fixes (PM-only visibility, a person counted once, the go-live tool and the scoped schedule read), the READMEs for what 140 added, and the mock's People line (AC-1, AC-2, AC-7)
  Files: modules/insights/server/risk-days.ts, modules/insights/server/risk-people.ts, modules/insights/server/store.ts, modules/insights/tests/delivery-risk.test.ts, modules/delivery/tests/go-live.test.ts, modules/delivery/README.md, modules/insights/README.md, .specclaw/mock/index.html
  Depends: T7
- [x] `T9` — Review round 2 fixes: retiring rows is an audited service, projects the scan could not evaluate keep their row, the trend baseline is an earlier day, the schedule read applies the reader's scope, one definition of a wide viewer, several currencies are said, contracts are read once per manager, the summary counts projects (AC-1, AC-2, AC-3, AC-5, AC-6)
  Files: modules/insights/server/write.ts, modules/insights/server/risk.ts, modules/insights/server/risk-rows.ts, modules/insights/server/risk-commercial.ts, modules/insights/server/store.ts, modules/delivery/server/schedule.ts, modules/insights/tests/agents.test.ts, modules/insights/tests/delivery-risk.test.ts, modules/delivery/tests/go-live.test.ts
  Depends: T8
- [x] `T10` — Round 3 fixes done early, before the review was dropped from this change: retiring a risk emits an event, a row the scan could not refresh is marked "not refreshed", a partial-currency Commercial row says so in its data, and tests drive the scan (AC-1, AC-3, AC-6)
  Files: modules/insights/contracts.ts, modules/insights/module.ts, modules/insights/server/write.ts, modules/insights/server/risk.ts, modules/insights/server/risk-commercial.ts, modules/insights/ui/RiskPeople.tsx, modules/insights/tests/agents.test.ts
  Depends: T9

## Verify

**Verdict:** PASS

- AC-1: pass: one slim line per project, worst first, on all three tabs (`shots/app*.png`); a row is retired when its project stops qualifying, a project the scan could not refresh is marked "not refreshed" (`tests/risk-scan.test.ts`); a PM sees only managed projects (`delivery-risk.test.ts` AC1); the typed Delivery and Commercial sample rows are gone from the seed.
- AC-2: pass: migration 0025, `listProjectSchedules(tx, reader, ids)` and the `set_go_live_date` tool; an Admin or the project's PM sets, changes and clears it, audited, others refused (`modules/delivery/tests/go-live.test.ts`).
- AC-3: pass: the formula and every no-row case (`delivery-risk.test.ts` AC3); live rows 72%, 50%, 13% match the database.
- AC-4: pass: headline, bar, goal flag and the "of the time is missing" label on `shots/app.png`, light and phone-dark. The 90-day / 12-month cut-off was checked only by reading the code.
- AC-5: pass: trend thresholds (`delivery-risk.test.ts` AC4 AC5); arrows and colours on the screenshot.
- AC-6: pass: shares only, no amount in the stored row, `finance:read`, several contracts summed and other currencies named (`delivery-risk.test.ts` AC6); `shots/app-commercial.png`.
- AC-7: pass: window ends at the go-live date, a person counted once per month (`delivery-risk.test.ts` AC7); live rows Fleet Tracker 50% and HR Insights 45% match the working in the proposal.
- AC-8: pass: `shots/app-people.png`, "Away · until go-live Oct 23", initials badges, "See more", no trend.
- AC-9: pass for the prompts: each Ask amax / See more button puts its question in the chat box (checked in a browser); the chat rules are in. The wording of amax's replies was not read.
- AC-10: pass: lint and the module graph check exit 0; imports go through contracts only; light desktop and dark phone screenshots for all three tabs.
- AC-11: pass: nothing else on the page was removed; the Insights tests and the go-live test pass (30 tests).

**Commands:** `tsc --noEmit` exit 0; `vitest run modules/insights modules/delivery/tests/go-live.test.ts modules/delivery/tests/manager-107.test.ts` 30 passed; `pnpm lint` exit 0; `specclaw-preset-check .` leaves 2 violations in files 140 owns, both old lines it did not write (a comment in `write.ts`, one older long test file is no longer over 80 lines). Build: not run (the dev site uses the same output folder; CI builds it).

**Quality:** `specclaw-quality-scan` could not run on this machine (its jq call fails on Windows with "argument list too long"; jscpd's report is not read). I ran its two tools directly on 140's files: lizard `-C 15 -L 60` gave no warnings and jscpd found 0 clones in `modules/insights/server` and `ui`.

**Review:** not run in this change. The model review runs once over the whole Insights work at the end, when the owner says. Rounds 1 to 3 were run earlier and their fixes are in T6 to T10; their files were removed.

**Decisions left to the owner:** (1) who counts as a "wide" viewer: an Admin, or anyone who manages no project, sees every project, the same rule the health board (138) uses; (2) the scan reads Finance and Delivery as a trusted system job, and visibility is enforced when the rows are read (`needs` and the managed-project rule).

**Screenshots:** `.specclaw/changes/140-insights-risks-real-facts/shots/` (`app.png`, `app-commercial.png`, `app-people.png`, `*-phone-dark.png`, `mock.png`).

**Re-verified at HEAD (2026-12-03, commit 6a182171):** the code after this change's earlier verify was review fixes and date and time-zone test fixes. Re-run on this commit: `pnpm lint` (lint, types and the module graph check) exit 0. The full test suite and the other checks passed in CI on the same commit (all 9 checks, thevinudassanayake/amax PR #14). Each criterion above keeps the result recorded in its own earlier verify; this note does not re-check them one by one, and what was not checked before is still not checked.
