# Insights: three plain answers first, the detail in tabs

**Change:** 139-insights-calm-design · **Created:** 2026-11-25

## Problem

The Insights page is 6,000 pixels tall with 27 blocks and 13 headings. The top has seven numbers in different units that
sit side by side without saying how they relate: "0 of 3 on plan" next to "HR Insights is 79% behind plan", and Money shows
three dollar figures. Some words are not clear ("on plan", "FTE", "ready to invoice"). A PM or leader who opens it has to
read everything to learn how the work is going.

The page should answer three questions in plain words first, say what to do this week, and keep the rest one click away.

## Mock Delta

What changes on screen, and where to see it: [`139-insights-calm-design`](../../mock/index.html#139-insights-calm-design)

- One plain sentence at the top says how the work is going, with an "Ask amax" button.
- Three equal cards answer "Are projects on track?", "Is anyone overloaded?" and "Is money coming in?". Each has one big number, one line in plain words and a pin.
- "Do this week" lists at most three things to act on, each with an "Ask amax" button.
- Everything else on the page today moves into five tabs: People, Projects, Money, Skills and market, Agent work. One tab shows at a time. Nothing is removed.

## Acceptance Criteria

1. **AC-1** The page opens with one plain sentence that says how delivery, people and money are doing, built from the same numbers as the three cards, with an "Ask amax" button.
2. **AC-2** Three cards answer "Are projects on track?", "Is anyone overloaded?" and "Is money coming in?". Each shows one big number, one line of plain words and a PinButton that resolves to its record.
3. **AC-3** "Do this week" shows at most three items. Each has an "Ask amax" button that opens chat with the record pinned. The page has no form and no write control.
4. **AC-4** Every section and number that is on the Insights page today is still on it. Delivery health goes to card 1 and the Projects tab; Money to card 3 and the Money tab; Over-allocated to card 2; Utilisation, Timesheets open and Certifications expiring to a numbers row on the People tab; the full Needs attention list of 7 behind a "Show all" link under Do this week; the rest inside the five tabs (People, Projects, Money, Skills and market, Agent work). The 90 days / 12 months switch and Board pack stay at the top.
5. **AC-5** One tab's content shows at a time. The tabs work with the keyboard (arrow keys), are marked `aria-selected`, and the page works in light and dark and has no sideways scroll at 390 px.
6. **AC-6** At 1440 px the sentence, the three cards and "Do this week" fit in about one screen (no more than 900 px) before the tabs.
7. **AC-7** No number appears without a unit and a short meaning, and no unexplained abbreviation (people, not FTE). The numbers are scoped as they are today: a PM sees their own projects, an Admin sees everyone.

## Tasks

## Verify
