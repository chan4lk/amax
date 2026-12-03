# Insights: Delivery health and Money tiles, and the page look

**Change:** 202-insights-delivery-money-tiles · **Created:** 2026-11-30 · **Review:** covered-by 204-insights-spare-capacity-months

## Problem

The two cards at the top of Insights read badly. Delivery health counted this month's logged hours against plan ("0 of 3 on plan, HR Insights is 79% behind plan"), which looks backward and repeats what Reports shows. Money showed three dollar figures. The page opened with a small title and no summary, and the colours did not match Reports.

## Mock Delta

The Delivery health card shows a gradient ring and three tinted groups (On track, Tight, Behind), each naming its projects, fed by the same go-live look-ahead as Projects at risk. The Money card shows one big percentage and a split block: invoiced and still to invoice, with no amounts. The page opens with a small label ("Next 90 days · from Oct 16"), a big title and one summary line, and the cards and switch use the Reports look. See [`202-insights-delivery-money-tiles`](../../mock/index.html#202-insights-delivery-money-tiles).

## Acceptance Criteria

1. **AC-1** Delivery health counts the projects the Delivery tab of Projects at risk judged against their go-live date, inside the chosen horizon (90 days, or 12 months), as On track, Tight and Behind. It shows a ring and three groups, each naming up to three projects, and says "No project has a go-live date in this window" when there are none. A PM sees only their projects.
2. **AC-2** A project is Behind from 60% risk, Tight from 25% risk, and On track under 25% risk. This is the product owner's rule (confirmed 2026-12-02): days late do not change the level, so a project under 25% risk is On track even if the scan expects it a day late.
3. **AC-3** Money shows the invoiced share and the share still to invoice as percentages, with a split block that fills the card and "Invoices are ready to send" when drafts are waiting. No amount appears on the board. Someone who may not read finance sees one line, "Money is for Finance and Leadership".
4. **AC-4** "Needs attention" no longer lists delivery projects (they are on Projects at risk). `get_health` returns the Delivery counts as onTrack, tight and behind with each project's late days and go-live date, and the chat rules describe delivery that way.
5. **AC-5** The page opens with a small label showing the horizon and the date, the title "Insights", and one summary line (projects on track, people over 100%, certifications expiring), above the original sentence. The cards and the horizon switch use the Reports look, in light and dark and at phone width, with reduced motion respected.
6. **AC-6** Nothing else on Insights is removed or reworded by this change; the Insights tests pass.

## Tasks

- [x] `T1` — The Delivery health ring and groups, the Money split, and the page header and look (AC-1, AC-3, AC-5)
  Files: modules/insights/ui/HealthBand.tsx, modules/insights/ui/health.css, modules/insights/ui/InsightsPage.tsx, modules/insights/ui/insights.css
- [x] `T2` — Delivery health from the go-live look-ahead, the level rule, Needs attention, `get_health` and the chat rules (AC-1, AC-2, AC-4)
  Files: modules/insights/server/health-delivery.ts, modules/insights/server/health-types.ts, modules/insights/server/health.ts, modules/insights/server/health-rows.ts, modules/insights/health-tool.ts, modules/insights/chat-rules.ts
- [x] `T3` — Tests for the level rule and the new Delivery health, and the README (AC-2, AC-6)
  Files: modules/insights/tests/delivery-level.test.ts, modules/insights/tests/health.test.ts, modules/insights/README.md

## Verify

**Verdict:** PASS

- AC-1: pass — ring 1/3 with groups On track 1 (HR Insights), Tight 1 (Contoso Portal), Behind 1 (Fleet Tracker); `health.test.ts` AC2
- AC-2: pass — `delivery-level.test.ts` table (60 / 25 / under 25)
- AC-3: pass — Money shows 54% invoiced, 46% still to invoice, no amounts; `health.test.ts` AC3
- AC-4: pass — Needs attention has no delivery rows; `get_health` returns onTrack, tight, behind
- AC-5: pass — label, title, summary line and Reports look in all three screenshots
- AC-6: pass — the Insights suite passes
- Commands: Insights suite with Postgres up (`vitest run`, 10 files, 26 tests) exit 0; presales closing + contracts tests exit 0; `tsc --noEmit` (insights) exit 0; `pnpm lint` exit 0 (graph check ok); `specclaw-preset-check` clean for the files these changes touched (older comments in files not touched by them remain).
- Screenshots (light, dark, phone 390px, no horizontal scroll): .specclaw/changes/202-insights-delivery-money-tiles/shots/insights-{light,dark,phone}.png.
- Review: not run in this change; one combined review runs at the end (module-end on 204).


**Re-verified at HEAD (2026-12-03, commit 6a182171):** the code after this change's earlier verify was review fixes and date and time-zone test fixes. Re-run on this commit: `pnpm lint` (lint, types and the module graph check) exit 0. The full test suite and the other checks passed in CI on the same commit (all 9 checks, thevinudassanayake/amax PR #14). Each criterion above keeps the result recorded in its own earlier verify; this note does not re-check them one by one, and what was not checked before is still not checked.
