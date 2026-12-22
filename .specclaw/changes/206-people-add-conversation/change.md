# People: Add person as a conversation, one question at a time with the card's own controls

**Change:** 206-people-add-conversation · **Created:** 2026-12-11 · **Review:** covered-by 210-people-add-conversation-polish

**Source:** `docs/requirements/amax_PRD_People_v1.3.md`, Part A: FR-04.3, FR-05, FR-06 (summary and Confirm) and FR-08
(no letter, "Fill it all at once", AI off). Decisions D6 and D7. Stacked on 205 (branch `specclaw/205-people-add-person`).

Size waiver: granted by the product owner 2026-12-11. 206 is stacked on 205, and the size check against origin/main
includes 205's already-waived production lines. 206's own diff against the 205 branch is +114 / −21 production lines (+113 / −20 before the e2e config fix),
within the 400-line limit.

## Problem

205 shows every Add person field at once on one card. The Architect asked for a conversation: amax asks only for what
it doesn't have, one question at a time. Each question must use the same control and checks as the 205 card, so
nothing new has to be learned and no answer is checked differently.

## Mock Delta

What changes on screen, and where to see it: [`206-people-add-conversation`](../../mock/index.html#206-people-add-conversation)

Three chat screens on `/hr`. The People page itself doesn't change.

- **Screen 1, a question:** amax asks "Which department are they joining?" under it is 205's Department typeahead (typing
  "cul" suggests "People and Culture", the list ends with "+ Add new department"), and the chips **Fill it all at once**
  and **Cancel**. A small "2 of 7" shows progress.
- **Screen 2, a probation question:** after Probation was picked, "When does their probation end?" with 205's 3 months,
  6 months and 1 year chips counted from the start date, and a typed date.
- **Screen 3, the summary:** 205's summary card with every answer, the same-name warning above **Confirm**, and **Edit**
  (opens the 205 card), **Cancel** and **Confirm**.

## Acceptance Criteria

1. **AC-1** The **Add a person** chip and the page's **Add person** button start the question flow in the chat, with no
   model call. The flow opens with a short line from amax and asks the first question at once.
   - The opening message and the **Upload letter** / **No letter, ask me** chips of PRD FR-01.1 come with the letter
     upload change. Until then, starting an add is the "No letter, ask me" path (PRD FR-08.1): every field starts Missing.
2. **AC-2** amax asks one question at a time, in the card's field order: Name, Role, Department, Start date, Contract
   type, Probation end date (only when Probation was picked), Reporting manager, Working region. Only fields that are
   Missing or Needs confirmation are asked. The optional Company email isn't asked; it stays on the card.
3. **AC-3** Each question shows **the same control as the 205 card** for that field, built from the card's own field
   definition (`modules/hr/server/add-person-card.ts`):
   - Role and Department: typeahead matching anywhere, "Did you mean …?", "+ Add new role" / "+ Add new department".
   - Start date: Today, Next Monday and 1st of next month chips, or a typed date.
   - Contract type: Permanent / Probation. Probation end date: 3 months, 6 months (picked by default) and 1 year from the
     start date, or a typed date.
   - Reporting manager: "Name · Title" suggestions from active people.
   - Working region: Sri Lanka / Australia, only the regions the viewer may add to.
4. **AC-4** Each answer is checked with **the same checks as the 205 card** (205's `checkCardEdits`). A wrong answer shows
   205's message under the control and the flow stays on that question. The same-name warning shows under the Name
   question and doesn't block.
5. **AC-5** The flow can start from a draft whose fields carry a status (Found, Needs confirmation or Missing). Found
   fields are skipped; a Needs confirmation question shows the draft's value in the control, ready to accept. This is
   what the letter-reading change will use. A test starts the flow from such a draft.
6. **AC-6** **Fill it all at once**, shown with every question, opens the 205 card with every answer so far. From there
   205's card and summary work as today.
7. **AC-7** After the last answer, 205's summary card shows every answer, with the same-name warning above **Confirm**.
   **Edit** opens the 205 card with all values. **Cancel** ends the add. Only **Confirm** runs `add_person`. A test
   checks `add_person` runs once, on Confirm, and never on an answer, Fill it all at once, Edit or Cancel.
8. **AC-8** Asking, answering, Fill it all at once, Edit and Cancel make no model call: a test counts zero gateway calls
   through a whole add. With AI switched off or no API key, the flow works the same.
9. **AC-9** One add at a time: while a question or the card is open, the chips stay hidden (205), and asking to add a
   person again goes back to the open question instead of starting another. Focus moves to each new question's control;
   the flow is keyboard-complete and announced to screen readers.
10. **AC-10** 205's tests that expect the chip or button to open the full card are updated to expect the first question.
    Every other 205 test passes unchanged.

## Not in this change

- Uploading and reading the letter, salary removal before AI, and read-and-discard (PRD FR-01 to FR-03, FR-06.4,
  FR-09). They are the next changes.
- A typed sentence keeps 205's behaviour: it pre-fills the card.
- Start probation for an existing employee (its own change, 207).

## Tasks

<!-- Added by plan, UI first, then backend, then integration, in tasks.md's task-line
     format: checkbox, `Tn`, em dash, title; then indented Files: and optional Depends: lines. -->

- [x] `T1` — Question step on chat form cards: one field at a time with the card's own control and checks, n of 7, Fill it all at once, a draft's statuses (AC-2, AC-3, AC-4, AC-5, AC-6)
  Files: packages/core/src/module.ts, apps/web/components/chat/review-step.ts, apps/web/components/chat/FormQuestion.tsx, apps/web/components/chat/FormConfirm.tsx, apps/web/components/chat/CardForm.tsx, packages/ui/src/styles/chat.css, apps/web/tests/ask-step-206.test.ts, apps/web/tests/form-question-206.test.ts
- [x] `T2` — Add person opens as questions: the opening line, then the first question, no model call; summary and Confirm as 205; one add at a time (AC-1, AC-7, AC-8, AC-9)
  Files: packages/chat/src/engine.ts, modules/hr/server/add-person-card.ts, apps/web/tests/add-conversation-206.test.ts
  Depends: T1
- [x] `T3` — 205's tests follow the question-first add (AC-10)
  Files: apps/web/tests/hr-open-card-205.test.ts, apps/web/tests/e2e/one-card-205.spec.ts, apps/web/tests/e2e/chips-after-add.spec.ts
  Depends: T2
- [x] `T4` — A whole add by questions in the browser, keyboard only, with axe in light and dark (AC-1, AC-7, AC-9)
  Files: apps/web/tests/e2e/add-conversation-206.spec.ts, apps/web/playwright.auth.config.ts, apps/web/playwright.config.ts, apps/web/components/chat/FormQuestion.tsx
  Depends: T3

## Verify

<!-- Filled by verify: a **Verdict:** PASS|FAIL line, then one `- AC-n: pass|fail — evidence`
     line per criterion, quality before → after, preset check, and screenshot paths
     (or "compared by eye: <who>"). -->

**Verdict:** PASS — every AC passes. The size gate passes with the product owner's waiver (2026-12-11): 206 is
stacked on 205, so the count against origin/main (1115) includes 205's waived 1010 lines; 206's own diff against
`specclaw/205-people-add-person` is +114 / −21 production lines. The first verify run had no waiver and was recorded FAIL.

- AC-1: pass — `apps/web/tests/add-conversation-206.test.ts` AC1 (amax's opening line, first question Name, 1 of 7, zero model calls); e2e `add-conversation-206.spec.ts` in Edge.
- AC-2: pass — `apps/web/tests/ask-step-206.test.ts` AC2 (order, probation end only after Probation, email never asked).
- AC-3: pass — `apps/web/tests/form-question-206.test.ts` AC3 (text, typeahead, probation chips from the 205 card).
- AC-4: pass — `form-question-206.test.ts` AC4 (a wrong answer blocks Next; the same-name warning doesn't).
- AC-5: pass — `ask-step-206.test.ts` AC5 (Found skipped, Needs confirmation flagged, all Found goes to the summary).
- AC-6: pass — `form-question-206.test.ts` AC6 (Fill it all at once opens the card with the answers so far).
- AC-7: pass — `add-conversation-206.test.ts` AC7 (answers and Cancel add nobody; Confirm adds once, probation saved); e2e reaches the summary and Confirm by keyboard.
- AC-8: pass — `add-conversation-206.test.ts` (a provider that throws, zero calls through a whole add).
- AC-9: pass — e2e: a second Add person returns to the open question (one `form.cq`), focus moves to each control, keyboard only, axe clean in light and dark.
- AC-10: pass — `hr-open-card-205.test.ts`, `one-card-205.spec.ts`, `chips-after-add.spec.ts` updated; every other 205 test unchanged and passing.

Fixed during build/verify: Enter while a check ran did nothing (Next now waits for the check); a pick question kept
the previous question's text (each question gets a fresh control); the 206 spec was on both e2e sides (154's test).

Commands (DATABASE_MIGRATE_URL set to the dev server; tests use throwaway `amax_test_*` databases and `amax_e2e`):
- vitest per package: core 194/195 (exit 1 — `ac5-adapters`, the Windows backslash path check, fails on 205's base too); chat 69/69; hr 111/111; web 476/477 before the 154 fix, then `e2e-configs-154` 42/42.
- `pnpm lint` exit 0. `pnpm --filter @amax/web build` exit 0.
- Playwright in Edge against `next start` on 3501 (`global-auth.ts` run by hand on Windows): 4/4 — `one-card-205`, `people-205`, `add-conversation-206`, `chips-after-add`.
- `specclaw-preset-check .` exit 1 for the repo; none on a line 206 added, no touched file over 80 lines.
- `specclaw-quality-scan . --gate`: not_run (exit 126, "jq: Argument list too long" on Windows).
- `specclaw-verify size .specclaw 206-people-add-conversation`: "size cap: 1115 production lines against origin/main @ 486c06a352 is over the 400-line cap." exit 1; with the waiver, "…over the 400-line cap, with the waiver in …/change.md" exit 0.
- Re-run after the waiver: `pnpm lint` exit 0; web 477/477; chat 69/69.
- Review: specclaw-review not installed; the suggestion helper printed its install tip.
- Local `amax` database checked read-only: 202 People records (14 Left), unchanged.

Screenshots: `shots/app.png` (first question), `shots/app-question-2.png`, `shots/app-question-2-dark.png`, `shots/mock.png`.
They match mock section 206 (opening line, one question, n of 7, the 205 control, earlier answers above); the step
count sits above the question instead of beside it.

Quality: not_run — specclaw-quality-scan stops with "jq: Argument list too long" on Windows, so the build refactor step had nothing to act on.

- Re-verified 2026-12-18 after the review loop, with 210 at 7c7e273e and 3020363b: PASS. Lint, build, unit tests and Edge e2e 12/12 on a fresh `amax_e2e`. Details in 210's `## Verify` ("Re-verify after the review loop").
