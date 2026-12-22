# People: Add person, polished conversation (start choice, chat bubbles, option cards, summary, Done)

**Change:** 210-people-add-conversation-polish · **Created:** 2026-12-13 · **Review:** change

**Source:** the product owner's request of 2026-12-13, with the reference image Amax_People_Assistant_Workflow.png
(the top row). It comes before 207 (Start probation), which will reuse its parts.

**Base:** `feature/people-add-person` at `eb8e0a9f`, the 209 verify commit, which holds 205, 206 and 209. The build
worktree is stacked on that commit, as 209's was on 206. It becomes the fourth PR, after 209.

Size waiver: UI polish of the Add person flow with shared parts for 207, granted by the product owner 2026-12-13.

**What kind of change:** UI and conversation flow only.
- No schema, data, permission or write-logic change.
- No AI call.
- No upload.
- Not 207.

## Problem

206 asks one question at a time, but the questions sit inside a form card under a "Confirm · Add to HR" heading, with
a yellow Next button and small chips. It doesn't look or read like the friendly amax conversation in the reference.
The flow also has no clear start ("upload or type?"), and it ends in a one-line receipt instead of a clear success
screen.

## Mock Delta

What changes on screen, and where to see it:
[`210-people-add-conversation-polish`](../../mock/index.html#210-people-add-conversation-polish)

Seven frames, in light, plus a phone frame in dark:
1. **Start:** "How would you like to add a new person?", with two option cards.
   - **Upload a document:** disabled, labelled Coming soon.
   - **Enter details manually:** starts the questions.
2. **Questions:** amax chat bubbles with the robot avatar and "n of N". Your answers appear as your own bubbles. The
   "Confirm · Add to HR" heading and the form card are gone. A purple **Continue →** button, with Fill it all at once
   and Cancel as quiet links.
3. **Start date:** Today, Next Monday and 1st of next month, each with its worked-out date, plus "Or choose a specific
   date" with a picker.
4. **Contract type:** two large radio cards with icons. Permanent: "A regular, ongoing role." Probation: "A trial
   period before permanent employment."
5. **Probation length:** 3 months, 6 months, 1 year or Other (custom), with "Probation ends on <date>" worked out.
6. **Summary:** every answer with a green ✓. **Edit** and **✓ Add person**, Cancel as a quiet link, the same-name
   warning, and "Nothing is saved until you confirm."
7. **Done:** the robot, "Done! ✓", the name, 205's figures line, **View their profile** and **Add another person**.

A table under the frames lists the parts 207 will reuse.

## How it works today (findings)

| Area | Today | File |
|---|---|---|
| Card definition | `add_person`'s card: the fields, `REQUIRED`, the `ASK` questions, the review title, `look` ("Add to HR", the "Add another person" chip). | `modules/hr/server/add-person-card.ts` |
| Stages | `FormConfirm` runs three stages: `form` (205 card), `ask` (206 questions) and `summary` (`FormReview`). `startStage` picks `ask` when `form.ask.open`, which `openCard` sets. | `apps/web/components/chat/FormConfirm.tsx`, `ask-step.ts`, `review-step.ts` |
| Question | `FormQuestion` shows the answers so far as a small list, "n of N", the question, 205's `Field`, then a yellow **Next** (**Review** on the last step), Fill it all at once and Cancel. | `FormQuestion.tsx` |
| Heading | `ConfirmCard` always draws "Confirm · Add to HR" and the card title above the form. | `ConfirmCard.tsx` |
| Contract type | A `chips` field (Permanent / Probation), drawn as small pills. | `FormChips.tsx` |
| Dates | A `date` field: a native date input plus quick-pick chips. The start chips come from `startChips(region.today)`, the region's own today (205's rule). Probation end is the start + 3, 6 or 12 months via `addMonths`, or a typed date. | `FormDate.tsx`, `form-dates.ts`, `modules/hr/server/add-person-options.ts` |
| Summary | `FormReview`: the title, a list, the same-name warning, then Edit, Cancel and Confirm. | `FormReview.tsx` |
| After Confirm | `confirmAction` runs `add_person` once. The card becomes `CardReceipt` ("✓ <figures line>" and an "Add another person" chip). The result already carries `employeeNo`. A result's `open: {label, url}` is already drawn as a link button after Done (`chat-outcome.ts` `openOf`). | `CardReceipt.tsx`, `apps/web/lib/chat-outcome.ts`, `modules/hr/server/services.ts` |
| Button colour | `.btn.primary` is the app-wide yellow. | `packages/ui/src/styles/components.css` |

## Acceptance Criteria

1. **AC-1 Start choice.**
   - Opening Add person (the chip, the page's button, the welcome chip or "Add another person") shows "How would you
     like to add a new person?" with two option cards.
   - **Upload a document** shows Coming soon. It is `aria-disabled` and does nothing on click, Enter or Space.
   - **Enter details manually** starts 206's questions at "1 of N".
   - Opening makes no AI call.
2. **AC-2 Questions as chat bubbles.**
   - Each question is an amax bubble with the robot avatar and "n of N".
   - Each answer so far is a user bubble, in order.
   - No "Confirm · Add to HR" heading or card title shows during the start and question steps, and there is no form
     card.
   - The order, the skip rules (found and optional fields) and the checks are 206's: a wrong answer blocks Continue,
     and the same-name warning doesn't.
3. **AC-3 Continue.**
   - The purple **Continue →** replaces Next. The last step keeps **Review →**.
   - Enter submits, and a pending check is waited for, as today.
   - Fill it all at once and Cancel work as today.
   - The app-wide yellow `.btn.primary` is unchanged.
4. **AC-4 Contract type.**
   - Permanent and Probation are two large option cards with an icon and their description.
   - They form a radio group: arrow keys move, Space picks, and the picked card is purple.
   - Permanent asks no probation question (N stays 7). Probation adds the length question (N is 8).
5. **AC-5 Start date.**
   - Today, Next Monday and 1st of next month each show their date as "(14 Dec 2026)".
   - The dates are worked out from the same today that sets today's chips (decision D1), never fixed text.
   - "Or choose a specific date" opens the date picker.
   - 205's date checks are unchanged.
6. **AC-6 Probation length.**
   - "How long should the probation be?" offers 3 months, 6 months (the default), 1 year and Other (custom). Other
     opens the end-date picker.
   - "Probation ends on <date>" shows the start + N months by 205's `addMonths` rule.
   - An end date on or before the start gives 205's message.
7. **AC-7 Summary.**
   - Every filled field has a green ✓. An empty optional field reads "Not given", with no tick.
   - **Edit** opens 205's full card.
   - **✓ Add person** is the only step that writes. **Cancel** ends the add.
   - It shows "Nothing is saved until you confirm" and the same-name warning.
   - `add_person` runs once, on Add person, and never on start, answers, Edit or Cancel.
8. **AC-8 Done.**
   - Only after the server reports the add succeeded, the card shows:
     - "Done! ✓"
     - the person's name
     - 205's done line, **once** (the figures, or "joins on … joining soon"), with no other line repeating the date
     - **View their profile**, linking to `/hr/p/<employee no>`
     - **Add another person**, which opens AC-1's start
   - A failed add shows today's error, and no Done.
9. **AC-9 Reusable parts for 207.**
   - The bubbles, option cards, date options, length pills, ticked summary and Done card are generic: their text comes
     from the card definition, with no HR words inside them.
   - Each part's 207 use is listed in the mock.
   - 207's proposal and state are untouched.
10. **AC-10 Accessibility and layout.**
    - Keyboard-complete, with visible focus.
    - Labelled radio groups, with selected states announced.
    - The disabled upload is read as "Upload a document, Coming soon, unavailable".
    - New bubbles are announced once.
    - axe is clean in light and dark, including colour contrast.
    - Motion is off with reduced motion.
    - At 390 px there is no sideways scroll, and the input never covers the conversation.
    - On narrow screens the chat input's placeholder stays on one line and ends with "…" instead of wrapping.
11. **AC-11 Nothing else changes.**
    - No schema, data, permission or write-logic change, and no new dependency.
    - A provider that throws sees 0 calls through a whole add.
    - 205's and 206's unit and e2e tests pass. The only edits are listed under "Test plan": labels, the extra start
      step and the heading.

## Components

**Changed**

| Part | Change |
|---|---|
| `FormConfirm.tsx`, `ask-step.ts`, `review-step.ts` | A new `start` stage before `ask` when the card defines `ask.start`. "manual" goes to `ask`; "upload" is never sent. |
| `FormQuestion.tsx` | Draws the answers so far and the current question as bubbles, and shows **Continue →**. Its logic (`asking`, next, waiting for a check) is unchanged. |
| `FormChips.tsx` | Uses the new option cards when the field's options have descriptions; otherwise pills, as today (region stays pills). |
| `FormDate.tsx` | In the question flow:<br>• date chips become date options with their worked-out date<br>• month chips become length pills with "Ends on <date>" and Other (custom)<br>The 205 card keeps today's look. |
| `FormReview.tsx` | Ticks, Edit plus the action button, Cancel quiet, and "Nothing is saved…". |
| `ConfirmCard.tsx` | Hides the "Confirm · …" heading and title for a card with `ask.open`, while open. Other modules' cards are unchanged. |
| `CardReceipt.tsx` | A Done variant for cards whose `look` asks for it. The receipt stays as today for every other card. |

**New**

| Part | What it is |
|---|---|
| `ChatBubbles.tsx` | `AskBubble` and `AnswerBubble` |
| `OptionCards.tsx` | A radio group of large cards, with a disabled + badge state |
| `DateOptions.tsx` | Date options with worked-out dates, plus a picker |
| `DoneCard.tsx` | The success screen |
| `packages/ui/src/styles/chat-steps.css` | Their styles, with purple `.btn-continue`, light and dark, reduced motion. A new file because of the 80-line rule. |

**Card definition (UI text only)**

| Part | Change |
|---|---|
| `packages/core/src/module.ts` | Optional fields:<br>• `CardAsk.start` (question and options with a description, icon and "soon")<br>• a description and icon on `chips` options<br>• `CardLook.success` |
| `modules/hr/server/add-person-card.ts` | Fills those in:<br>• the start choice<br>• the contract descriptions<br>• the question wording (D2)<br>• the review button "Add person"<br>• the Done look |

**Server: one small addition, only if approved (D4).** `add_person`'s tool result gains
`open: { label: "View their profile", url: "/hr/p/<no>" }`, using the `open` link the chat already draws. The write,
its checks and its audit are unchanged. Without it, Done shows only **Add another person**.

## How 205 and 206 behaviour is kept

- The same `AddPersonInput`, `REQUIRED`, `checkCardEdits`, `refuseAdd`, scope checks, `probationProblem` and
  same-name warning. No server write path changes.
- The same question order, the same skip rules (`asking`) and the same wait for a check before moving on. The new
  parts only change how a question and its answers are drawn.
- Fill it all at once and Edit still open 205's full card with every value. The 205 card's own look is unchanged.
- Only the summary's Add person runs `add_person`, through the existing `confirmAction` (one write, audited).
- The page's Add person button, the chips' permissions (`hr:person:create`) and the welcome chips are unchanged.

## Implementation plan (draft; tasks are set at `/specclaw:plan`)

1. **T1:** the shared parts and their CSS: bubbles, option cards, date options, length pills, Done card.
2. **T2:** the start stage, questions as bubbles, Continue, the heading hidden (AC-1 to AC-3).
3. **T3:** contract cards, start-date options, probation length (AC-4 to AC-6).
4. **T4:** the summary with ticks, the Done card, and the profile link if D4 is approved (AC-7, AC-8).
5. **T5:** e2e in Edge on `amax_e2e` and the 205 and 206 test updates (AC-9 to AC-11).

## Test plan

Unit and Postgres tests run on throwaway `amax_test_*` databases, and e2e runs in Edge on a freshly reset
`amax_e2e`. Nothing runs against the main `amax` database.

| What | How |
|---|---|
| 205 and 206 unchanged | The full web, chat and hr suites. The 206 unit tests (`ask-step`, `form-question`, `add-conversation`) keep their rules. Only these change: "Next" → "Continue", one click on Enter details manually first, and no "Confirm · Add to HR" during questions. |
| Manual flow | e2e as Maya: Add a person → start → Enter details manually → answer every step → summary → Add person → Done. |
| Start choice | Unit: Upload is `aria-disabled` and Enter or Space on it does nothing. e2e: the badge shows. |
| Contract type | Unit: Permanent gives N = 7 with no length question; Probation gives N = 8. e2e: arrow keys move the radio. |
| Start dates | Unit: the dates come from the given today. Fixed todays (a Saturday, a Monday, 31 Jan, 31 Dec) give the right Today, Next Monday and 1st of next month, and nothing is hardcoded. |
| Probation length | Unit: 6 months from 2026-12-14 ends 2027-06-14. 31 Aug + 6 months follows 205's rule. Other opens the picker. An end before the start gets 205's message. |
| Edit, Cancel, Confirm | Unit: Edit opens the card with the values, Cancel adds nobody, and Add person calls `onConfirm` once. |
| No write before Confirm | Postgres: the person count is unchanged through start, answers, Edit and Cancel, and +1 only after Add person (as 206's AC-7 test). |
| Successful add | e2e on `amax_e2e` only: Done shows the name. View their profile opens `/hr/p/<no>` (if D4). Add another person shows the start. |
| No AI | A provider that throws sees 0 calls through a whole add. |
| Keyboard | e2e: the whole flow by keyboard only, with focus moving to each new question. |
| axe | e2e: start, a question, the summary and Done, in light and dark, with colour contrast on. |
| Screenshots | `shots/` gets desktop light and dark, and phone 390×844, for the start, a question, contract, dates, length, the summary and Done, compared with mock 210. |

## Risks and points to decide

| # | Point | Recommendation |
|---|---|---|
| D1 | You asked for dates "in the user's local timezone". Today's chips use the **region's** today, which is what the server checks against. | Keep the region's today, so a date shown is a date the server accepts. For HR in Sri Lanka the two are the same. |
| D2 | **Question wording.** The reference reads "What contract type should they be on?" and "How long should the probation be?". 206 asks "Are they permanent or on probation?" and "When does their probation end?". | Use the reference wording. Only the text changes, not the logic. |
| D3 | **Last step's button.** | **Review →** on the last question, so you know the next screen saves nothing. **Continue →** everywhere else. |
| D4 | **View their profile** needs the new employee number on screen. The result has it, but the client doesn't get it today. | Add an `open` link to `add_person`'s tool result. It's a small server addition, but not write logic. Or drop the link for now. |
| R1 | **Size.** About 350–450 production lines, including the shared parts. | May pass the 400 cap; a waiver may be needed, as for 205, 206 and 209. |
| R2 | **Bubbles are drawn inside the card**, not saved as chat messages. | History reopens the card at its step, as today. Typing in the main box during the flow still goes to the AI, as today, and is out of scope. |
| R3 | **One extra click.** 206 opens on Name; 210 opens on the start choice. | 206's e2e and unit tests get that one step. |
| R4 | **Order.** The reference asks contract type before start date. You asked to keep 206's order. | Keep it: name, role, department, start date, contract, (probation length), manager, region. The mock follows it. |
| R5 | **Colour.** Purple Continue is only in this flow. | The app-wide yellow primary button is untouched, so other modules don't change. |

## Decisions (product owner, 2026-12-13)

210 was approved as written, with these decisions:
- **D1:** keep the region's today for the date options.
- **D2:** use the reference wording, "What contract type should they be on?" and "How long should the probation be?".
- **D3:** **Review →** on the last question, **Continue →** everywhere else.
- **D4:** yes, `add_person`'s tool result gets the `open` link to the profile.

Two tweaks:
- The Done screen shows 205's done line once and doesn't repeat the date (AC-8).
- On narrow screens the input placeholder stays on one line, ending in "…" (AC-10).

The size waiver is approved in advance (see the top).

## Not in this change

- Document upload or reading: Upload is Coming soon only.
- 207 (Start probation): its proposal and status are untouched.
- AI calls.
- The typed fallback.
- The welcome text change.
- Any schema, data, permission or write change.

## Tasks

- [x] `T1` — Shared step parts and their styles, generic for 207: chat bubbles, option cards, date options, length pills, the Done card, purple Continue, and the one-line placeholder (AC-9, AC-10)
  Files: apps/web/components/chat/ChatBubbles.tsx, apps/web/components/chat/OptionCards.tsx, apps/web/components/chat/DateOptions.tsx, apps/web/components/chat/DoneCard.tsx, packages/ui/src/styles/chat-steps.css, packages/ui/src/styles/index.css, packages/ui/src/styles/chat.css, apps/web/tests/chat-steps-210.test.ts
- [x] `T2` — Start choice, questions as bubbles, Continue → / Review →, no "Confirm · …" heading during the flow, and the reference wording (AC-1, AC-2, AC-3)
  Files: packages/core/src/module.ts, apps/web/components/chat/FormConfirm.tsx, apps/web/components/chat/ask-step.ts, apps/web/components/chat/review-step.ts, apps/web/components/chat/FormQuestion.tsx, apps/web/components/chat/ConfirmCard.tsx, modules/hr/server/add-person-card.ts, apps/web/tests/start-choice-210.test.ts, apps/web/tests/form-question-206.test.ts, apps/web/tests/ask-step-206.test.ts
  Depends: T1
- [x] `T3` — Contract-type cards, start-date options with their dates from the region's today, and probation length with the worked-out end date (AC-4, AC-5, AC-6)
  Files: apps/web/components/chat/FormChips.tsx, apps/web/components/chat/FormDate.tsx, apps/web/components/chat/form-dates.ts, modules/hr/server/add-person-card.ts, apps/web/tests/steps-210.test.ts
  Depends: T1, T2
- [x] `T4` — Summary with ticks, Edit, ✓ Add person and Cancel, and the Done card showing 205's done line once (AC-7, AC-8)
  Files: apps/web/components/chat/FormReview.tsx, apps/web/components/chat/CardReceipt.tsx, apps/web/components/chat/Chat.tsx, modules/hr/server/add-person-card.ts, apps/web/tests/summary-done-210.test.ts
  Depends: T1, T2
- [x] `T5` — Backend: `add_person`'s tool result carries `open: View their profile → /hr/p/<employee no>`, with the write, its checks and its audit unchanged (AC-8, D4)
  Files: modules/hr/mcp.ts, apps/web/tests/add-person-open-210.test.ts
  Depends: T4
- [x] `T6` — Integration: e2e in Edge on `amax_e2e`, and the 205 and 206 specs updated only for the start step, the Continue label and the hidden heading (AC-1 to AC-8 end to end, AC-10, AC-11)
  Files: apps/web/tests/e2e/add-person-polish-210.spec.ts, apps/web/tests/e2e/add-conversation-206.spec.ts, apps/web/tests/e2e/one-card-205.spec.ts, apps/web/tests/e2e/chips-after-add.spec.ts, apps/web/tests/add-conversation-206.test.ts, apps/web/playwright.auth.config.ts, apps/web/playwright.config.ts
  Depends: T1, T2, T3, T4, T5

## Verify

<!-- Filled by verify: a **Verdict:** PASS|FAIL line, then one `- AC-n: pass|fail — evidence`
     line per criterion, quality before → after, preset check, and screenshot paths
     (or "compared by eye: <who>"). -->

**Verdict:** PASS (2026-12-13, at e454e227, with the product owner's size waiver)

- AC-1: pass — `start-choice-210` AC-1 (start choice, Upload `aria-disabled` with Coming soon, no check call); e2e `add-person-polish-210`: the heading shows, a click on Upload does nothing, focus is on Enter details manually, and "Let's add them…" appears only after it is picked. Shot `app.png`.
- AC-2: pass — `start-choice-210` AC-2 (amax bubble with n of N, no "Confirm · Add to HR" or title in the flow, other cards keep it); 206's order, skip and check tests unchanged and passing; e2e answer bubbles. Shots `q-dates.png`, `q-length.png`.
- AC-3: pass — `start-choice-210` AC-3 (purple Continue →, Review → on the last step, the yellow `.btn.primary` unchanged, no stale "Fill this in" while a check runs); 206 keyboard e2e (Enter submits, waits for the check).
- AC-4: pass — `steps-210` AC-4 (two radio cards with icons and descriptions, N = 7 / 8); e2e ArrowDown picks Probation and the step reads 5 of 8. Shot `q-contract.png`.
- AC-5: pass — `steps-210` AC-5 (Today, Next Monday, 1st of next month from four fixed todays, picker option, 205's date check); e2e each option's description is a date. Shot `q-dates.png`.
- AC-6: pass — `steps-210` AC-6 (6 months default, 2026-12-14 + 6 = 14 Jun 2027, 31 Aug follows `addMonths`, end before start gets 205's message); e2e Other (custom) opens the picker. Shot `q-length.png`.
- AC-7: pass — `summary-done-210` AC-7 (ticks, Not given, Edit / Add person / Cancel, warning, "Nothing is saved…", no write on render); 206's Postgres AC-7 (+1 only after Confirm). Shot `summary.png`.
- AC-8: pass — `summary-done-210` AC-8 (Done!, name, 205's line once, link, Add another person; none on error or cancel); `add-person-open-210` (one add, `open` → `/hr/p/<no>`); e2e link href and Add another person returns to the start. Shot `done.png`.
- AC-9: pass — `chat-steps-210` AC-9 (no HR words in the shared parts; text from props); reuse table in the mock; 207's folder untouched.
- AC-10: pass — `chat-steps-210` AC-10, e2e axe in light and dark on start, contract, summary and Done; `add-person-mobile-210` (390 px: no sideways scroll, one-line placeholder with ellipsis, no animation with reduced motion, input below the questions). Shots `app-dark.png`, `app-mobile.png`. 0 hydration warnings.
- AC-11: pass — no schema, data, permission, dependency or write-logic change (`add_person` only adds `open` to its result); 206's Postgres test with a throwing provider: 0 calls; 205/206/209 suites and e2e pass with only the listed label and start-step edits.

Commands (exit codes):
- `pnpm lint` 0; `pnpm build` 0.
- Web unit (`apps/web`, vitest) 497/497 at e454e227; chat 69/69, hr 111/111, ui 2/2 at 912efe85 (later commits change only web files); core 194/195: `ac5-adapters` fails on Windows only, as before 210.
- Unit and Postgres tests ran on throwaway `amax_test_*` databases.
- e2e in Edge on a freshly reset `amax_e2e` (port 3501): delivery 22/22 first; then one-card-205, people-205, suggestions ×2, add-conversation-206, add-person-polish-210, add-person-mobile-210, chat-welcome-209, chips-after-add 9/9. Chat, chat-first, pins and releases passed 32/35 in the regression run at 65d2b6d5; the 3 failures were delivery tests that only fail after chat.spec adds a proposal (138 → 139) and pass on a fresh database, as in 209.
- `specclaw-preset-check .` exit 1: 4726 repo-wide findings, the same count as at 209. None are on lines 210 added; the one on a file 210 touched is `Chat.tsx`'s length (506 lines before 210, 508 now).
- `specclaw-quality-scan . --gate` exit 126: not_run (jq "Argument list too long" on Windows).
- `specclaw-verify size` exit 0: 1586 production lines against origin/main @ 486c06a352 (it counts 205, 206 and 209 too), over the 400 cap, with the waiver line.
- Local review: `specclaw-review` isn't installed, so no review loop ran.

Screenshots (`shots/`): app.png (start), q-dates.png, q-contract.png, q-length.png, summary.png, done.png, app-dark.png, app-mobile.png, and mock.png (mock section 210). The app matches the mock's layout and states. Small differences: answer bubbles show the date only ("14 Dec 2026", not "Next Monday (14 Dec 2026)"), the summary says "Probation" without "(6 months)", the start hero has no robot, and the date options have no calendar icon.

Quality: not_run (build, 2026-12-13): `specclaw-quality-scan` stopped in jq with "Argument list too long" on Windows, so there was no duplicate count and no refactor.

### Review loop (specclaw-review, 2026-12-17 to 2026-12-18)

One loop on `feature/people-add-person` reviewed the whole PR A branch: **205-people-add-person, 206-people-add-conversation, 209-chat-welcome and 210-people-add-conversation-polish**. 205, 206 and 209 declare `**Review:** covered-by 210-people-add-conversation-polish` (the product owner's choice, 2026-12-17), because a round without `--since` always reviews the whole branch.

- Pass 1 (round 2, bc05d262): 0 blockers, 11 majors, 3 minors. All 11 majors fixed in 58fa5453, each with a table-driven test.
- Pass 2 (round 3, --since bc05d262): 4 majors, 2 minors. Fixed in d87ccd78 (Edge e2e for Escape, History and a failed page read; service test for probation inference).
- Pass 3 (round 5, --since 58fa5453): escalate (exit 4) on the region start value, 2 majors. Stopped and asked; the product owner chose the redesign: one start rule for choice questions and a region refusal at edit and confirm (fe01736d).
- Pass 4 (round 6, --since d87ccd78): 1 major (closed pick lists), fixed in a8cd3e49; 1 pre-existing major and 1 minor to follow-ups.md.
- Final pass (round 7, --final, a8cd3e49): 0 blockers, 3 majors, 7 minors.
- Rounds 1 and 4 returned not_run (Windows could not start `claude`; then a reply with no findings) and are not counted. 5 counted passes, the cap.
- Fix proof: not proven, because no `review.test_command` is configured; every fix's test was checked by hand to fail without its fix.

**Stop at the five-pass cap (AGENTS.md).** No blocker is open. The product owner chose (2026-12-18) to record the stop and go to the PR. Open majors after the final pass, for a later change:
- `modules/hr/server/add-person-card.ts:19`: the card checks don't validate `joinedOn` as YYYY-MM-DD or `workEmail` as an email, so a bad value fails only at Confirm and the card closes instead of returning to the field.
- `modules/hr/ui/Directory.tsx:11`: the list says "All N people" when the query is capped at 1000 rows.
- `modules/hr/server/add-person-options.ts:17`: two entities in one country get the same region label (also in follow-ups.md, pre-existing).
- The 7 minors are in follow-ups.md.

`specclaw-review verdict --change 210-people-add-conversation-polish`: OPEN, exit 1 (the final pass was not clean), so no clean-loop PR status.

### Re-verify after the review loop (2026-12-18, at 7c7e273e and 3020363b)

The review fixes changed the chat form and keyboard behaviour, so 205, 206, 209 and 210 were verified again on this branch. **Verdict: PASS** for every AC above, with the review loop stopped at the cap (open majors above).

- `specclaw-validate-change` 0 for all four changes. `pnpm lint` 0; `pnpm build` 0.
- Unit tests at 7c7e273e: chat 75/75, hr 138/138, ui 2/2, web 531/531; core 194/195 (`ac5-adapters`, Windows only, as before). Postgres tests ran on throwaway `amax_test_*` databases.
- Edge e2e on a freshly reset `amax_e2e` (port 3501), 12/12: one-card-205, people-205, suggestions ×2, add-conversation-206, add-person-mobile-210, add-person-polish-210, chat-welcome-209, chips-after-add, and the 3 new review-keys-210 tests (Escape closes an open pick list first; an open card asked for again closes History; a failed page read drops the last page's suggestions).
- `specclaw-preset-check .` exit 1 for the repo. At 7c7e273e it found one new finding: the round-2 link fix had taken `Markdown.tsx` to 81 lines. 3020363b folds that helper into one line (78 lines); the count is back to 4726, and web 531/531, `tsc` and lint pass again. No finding is on a line the review fixes added, except the lengths of files that were already over 80 lines (`Chat.tsx`, `modules/hr/server/services.ts`, which went from 151 to 148).
- `specclaw-quality-scan . --gate` exit 126: not_run (jq on Windows, as before).
- `specclaw-verify size` exit 0 for all four: 4888 production lines against origin/main @ 486c06a352, over the 400 cap, with each change's waiver line.
- `pnpm build` 0 again at 3020363b.
- Screenshot `shots/app-head.png`: the question stage (2 of 7, Role pick list open) at HEAD. It matches mock section 210; the only visible change from the review is that the closed pick list starts empty.
