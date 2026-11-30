# Follow-ups

Deferred by the review loop: minors and pre-existing findings.

- [minor B10] `modules/insights/server/risk-days.ts:4` `one` is exported but nothing uses it since the `how` text was removed. It is dead code; delete it. (round 1) <!-- fp:56e3cd1ef92b -->
- [minor style] `modules/insights/ui/RiskPeople.tsx:12` The badges are keyed on `x.name`. Two people with the same name, or two people who both fall back to 'Someone', get duplicate React keys and render wrongly. Key on the index or store the person id. (round 1) <!-- fp:71b6d95d1b62 -->
- [minor module-standard] `modules/delivery/contracts.ts:114` This one change edits two modules, delivery (migration, contract, fixtures) and insights. The module standard says a change touches only `modules/<name>/`, and contracts go first. Split the delivery contract and column into their own change, or record the exception in change.md. (round 1) <!-- fp:f47e1fb0a471 -->
- [minor design] `modules/insights/server/risk.ts:52` `n` counts stored rows, not projects at risk. One project can add up to three rows (delivery, commercial, people). Every contract gets a commercial row, and an 'on time' 0% delivery row is counted too. So the summary text '<n> projects at risk' is wrong. Count distinct project keys whose row signals risk instead. (round 1) <!-- fp:61f8e9b1a4be -->
- [minor AC-3] `modules/insights/server/risk-delivery.ts:22` The 'refactor' commit quietly dropped `since` (and `how`) from the stored data. AC-3 says the row is stored 'with the figures it used'. sprintStart, sprintDone and since no longer appear in the row, so the pace can't be re-derived from it. Store sprintStart, sprintDone and since again. (round 1) <!-- fp:b5eb26dcf114 -->
