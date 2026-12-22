# People: Add person card, live figures, People management list, joiner and probation statuses

**Change:** 205-people-add-person · **Created:** 2026-12-06 · **Review:** covered-by 210-people-add-conversation-polish

Size waiver: one feature from PFR v0.2, granted by the product owner 2026-12-11. The shared card controls (typeahead,
dates, summary step) ship with the People screens they serve; splitting them after the build would only reorder
finished commits. 1010 production lines against origin/main @ 486c06a352.

**Source:** `docs/requirements/Amax_People_Page_Requirement_v0.2.md.pdf` (PFR v0.2, 6 Dec 2026), which revises the PM's
v0.1 (`docs/requirements/Amax_People_Page_Requirement.pdf`, screenshots of areas A–H). FR numbers below are the PFR's.

## Problem

Adding a person today goes through 107's card: name, work email, title, free-text department and entity. The card has no
start date, contract type, probation end, reporting manager or suggestions, and it never writes a probation record. So a
new probation joiner never reaches On probation or "reviews due". The Directory lists everyone alphabetically rather than
the latest joiners. Its statuses don't cover the PFR's timeline ("Joined, probation", "On probation", review overdue),
and the month a probation ends isn't highlighted.

## Mock Delta

What changes on screen, and where to see it: [`205-people-add-person`](../../mock/index.html#205-people-add-person)

The mock shows the flow as five numbered screens, one under another. Nothing about adding a person is on the People
page itself: it all happens in the Ask amax chat panel on the right.

- **Step 1, the People page:** the real layout:
  - Title, summary line, All entities filter and the yellow **Add person** button.
  - Four cards in one row: Headcount, Joiners and leavers Q4, On probation and Documents missing.
  - People by department and Joiners and leavers, both as bar charts.
  - **People management**, renamed from Directory: the ten latest joiners, newest first, with **See more**. Rows show
    the new statuses. A probation ending this month is a light amber row with "⚠ Review due"; an overdue one is light
    red with "⚠ Review overdue".
- **Step 2, the chat opens:** **Ask amax** in the top bar opens the chat panel showing only four suggestion chips: Add a
  person, Whose probation ends this month?, Show this quarter's joiners, Who reports to me?
- **Step 3, the Add person card:** the **Add a person** chip, or the page's **Add person** button, shows the card in the
  chat. It has:
  - A name warning under Name when the name already exists, with the existing person's role and department; the summary
    card repeats it above Confirm.
  - Typeahead for Role (ending "+ Add new role"), Department (ending "+ Add new department") and Reporting manager
    ("Maya Fernando · Delivery manager"). Focusing an empty one shows its whole list, scrollable.
  - Company email (optional) under More details, with the hint "Links their amax sign-in. You can add it later."
  - Start date chips.
  - Permanent and Probation buttons. Probation reveals the end date chips: 3 months, 6 months and 1 year.
  - Sri Lanka and Australia buttons.
  - **Add Nimal Perera** and **Cancel** buttons.
- **Step 4, the summary card:** every answer listed, with **Edit**, **Cancel** and **Confirm**.
- **Step 5, after Confirm:** amax lists the figures that changed, and the page updates:
  - Headcount 186 → 187, and On probation 11 → 12.
  - Engineering 114 → 115, and December's Joiners bar 1 → 2.
  - Nimal Perera at the top of People management, "Joined, probation".

## Acceptance Criteria

**Add person card, summary and Confirm (area A; FR-0.1, 0.2, 1.1–1.12, 1.15)**

1. **AC-1** The People page itself never holds the chat, the suggestions or the card; it keeps its layout.
   - On `/hr`, **Ask amax** in the top bar opens the chat panel on the right. Before anything is typed, it shows four
     suggestion chips: "Add a person", "Whose probation ends this month?", "Show this quarter's joiners" and "Who reports
     to me?".
   - The three question chips answer straight from the records, with no model call (amendment, T12); a typed question
     still goes to the model. Each answer is a short line and a list, and each name links to `/hr/p/<employeeNo>`:
     - **Whose probation ends this month?** Open probations ending this month: name, role, department, end date.
       None: "No probation reviews are due this month."
     - **Show this quarter's joiners** People who joined this quarter, newest first: name, role, department, start
       date; then anyone with a future start under "Joining soon". None: "Nobody has joined this quarter yet."
     - **Who reports to me?** People whose reporting manager is the signed-in person: name, role, department. None:
       "Nobody reports to you yet."
     - They read with `hr:read` through the same reads as the page, so their counts match the On probation and Joiners
       cards.
   - The **Add a person** chip and the page's yellow **Add person** button both show one Add person card in the chat.
     Both appear only for viewers with `hr:person:create`.
   - The card holds Name, Role, Department, Start date, Contract type, Probation end date (only when Probation is
     picked), Reporting manager and Working region. Under **More details** it has **Company email (optional)**, with the
     hint "Links their amax sign-in. You can add it later." (Q14).
   - Filling and checking the card makes no model call. A test counts the gateway calls while the card is edited.
   - Once a person is added, or the card is cancelled, an **Add another person** button under amax's message opens a new
     empty card the same way, with no model call.
   - The chips show on every empty chat on `/hr`, including after **New conversation** and after closing and reopening
     amax. A chat request that fails never leaves the chat stuck as busy.
   - While an Add person card is open (not yet confirmed or cancelled), the chips are hidden so the card has the chat's
     full height; they come back once it is confirmed or cancelled, or the chat is empty. With a card open, the page's
     **Add person** button opens no second card: it scrolls to the open one and focuses its first empty field.
2. **AC-2** Role, Department and Reporting manager suggest matches as the user types, matching anywhere in the name.
   Typing "cul" suggests "People and Culture".
   - Focusing one while it is empty shows its whole list, which scrolls; typing narrows it.
   - The Role list ends with "+ Add new role", as Department's does; a close existing role is offered first.
   - Manager suggestions are existing active people, shown as "Name · Title", for example "Maya Fernando · Delivery
     manager". Role allows free text. Department and manager must come from their list, except for a new department
     (AC-3).
   - The card can be completed by keyboard alone: Tab between fields, ↑ ↓ and Enter in a suggestion list. Suggestions
     appear within 300 ms.
3. **AC-3** The Department list ends with "+ Add new department".
   - A name close to an existing one asks first ("Did you mean Engineering?"). Closeness ignores case and spacing, and
     allows a small edit distance.
   - Only a viewer with `hr:person:create` (HR, Admin) can add one. It's recorded in the audit as part of the add.
   - Once the person is added, the new department appears as its own bar in People by department.
4. **AC-4** Start date offers Today, Next Monday and 1st of next month chips, and accepts a typed date, past or future.
   - Contract type is two pills, Permanent and Probation. Picking Probation reveals Probation end date with 3 months,
     6 months and 1 year chips, and 6 months picked by default. That's a placeholder until People and Culture confirm
     Q1.
   - A chip counts from the start date: 5 Jan 2027 + 6 months = 5 Jul 2027. If that day doesn't exist, it uses the
     month's last day: 31 Aug 2026 + 6 months = 28 Feb 2027 (Q8).
   - Changing the start date recalculates the end date. A typed end date overrides the chip. The end date must be after
     the start date.
   - Working region is two pills, Sri Lanka and Australia, one for each legal entity.
5. **AC-5** Each field is checked as it changes. A missing or invalid value shows a plain message under that field
   saying what to fix.
   - A name that matches an existing person, ignoring case, shows a warning under Name as soon as it is typed:
     "⚠ Nimal Silva is already in People (Tech lead, Engineering). Check this is someone new." It names the existing
     person's role and department so they can be told apart. It stays while other fields have problems, and it never
     blocks the add (B1).
   - The summary card repeats the same warning above **Confirm**.
   - Working region and Department offer only what the viewer may add people to (their `hr:person:create` scope). A
     region or department outside it, from a sentence for example, shows a plain message under the field as soon as it
     is there, with no model call, and **Add <name>** stays disabled: "You can't add people to Australia (Lumen Labs
     Pty Ltd). Ask an admin who manages Australia." The add itself refuses in the same words, never "forbidden: … data
     scope".
   - The card's **Add <name>** button is enabled only when every required field is valid. The card also has
     **Cancel**.
6. **AC-6** **Add <name>** saves nothing. It shows a summary card in the chat listing every answer: Name, Role,
   Department, Start date, Contract type, Probation end date (Probation only), Reporting manager and Working region. It
   has three buttons (FR-1.3, FR-1.4):
   - **Edit** goes back to the card with every value still filled in.
   - **Cancel** ends the add.
   - **Confirm** is the only step that creates the person.

   **Cancel** on the card or the summary, or closing the chat before Confirm, adds nobody and changes no figure.
   A test checks that `add_person` runs once, on Confirm, and never on **Add <name>**, Edit or Cancel.
7. **AC-7** A typed sentence shows the same card pre-filled with what was understood, then the same summary and Confirm,
   for example "Add Nimal Perera as QA Engineer in Engineering from Jan 5, probation, reporting to Maya, Sri Lanka"
   (Q12).
8. **AC-8** Confirm runs `add_person` through `defineService`. It writes the person, their employment (contract
   `permanent`) and, for Probation, an open `hr.probation` row ending on the card's date. The audit names who added
   them and when. amax's message then depends on the start date:
   - **Today or earlier:** it lists every figure that changed: "Nimal Perera added. Headcount is now 187 (174 Sri Lanka,
     13 Australia). Joiners this quarter: 6. On probation: 12. Engineering: 115. Joiners in December: 2."
   - **Future start:** "Nimal Perera joins on Jan 5. They're shown as joining soon and will be counted in Headcount
     from that date."

**Figures update (areas B–F; FR-2.1–2.6)**

9. **AC-9** Within 2 seconds of confirming, and without a manual reload, the People page shows figures recalculated on
   the server from the same records. Leaver figures never change.
   - **Headcount (B):** the total and the chosen region's count, once the start date is reached.
   - **Joiners (C):** the joined count for the start date's quarter. A future start appears as "N more join <date>".
   - **On probation (D):** includes the new person, and "reviews due this month" includes them if their probation ends
     this month.
   - **People by department (E):** the chosen department's bar and the total.
   - **Joiners and leavers chart (F):** the Joiners bar for the start month, and the "joined" and "net" header.
   - **The page summary sentence.**

   Tests:
   - Adding a Permanent Sri Lanka Engineering joiner today raises Headcount, the Sri Lanka count, the Engineering bar and
     this month's Joiners bar by one, and leaves On probation unchanged.
   - Adding a Probation joiner also raises On probation by one.

**People management list (area G; FR-3.1–3.4)**

10. **AC-10** The Directory card is renamed **People management**. It lists the ten people with the latest start dates,
   newest first, never more than ten. Its columns stay Person, Role, Department, Entity, Manager, Status and Today, and
   each row keeps its pin.
   - A person just added appears at their start-date position as soon as they're confirmed.
   - **See more** opens the full list (`/hr/all`, and `/hr/e/<entity>/all` when filtered) until the separate People
     management page exists. The full list keeps the same order, newest start date first, then name. Its header reads
     "All N people · newest first", and **Show latest 10** goes back to `/hr` (or `/hr/e/<entity>`).

**Statuses and highlight (area H; FR-4.1–4.7)**

11. **AC-11** The Status chip is worked out from dates each time the page is read, with no manual change. In the
    entity's own today (109), it shows:
    - **Before the start date:** "Joining Jan 5".
    - **First 30 days from the start:** "Joined, probation" for a probation joiner, and "Joined Jan 5" (the start date,
      not today) for a permanent joiner.
    - **After 30 days:** "On probation" while the probation is open, otherwise "Active" (Q9).
    - **In the calendar month the probation ends:** "Probation ends on Jan 31". This beats "Joined, probation".
    - **After the end date with the probation still open:** "Probation review overdue" (Q10).

    Tests cover the day 30 and day 31 boundaries and the end-month rule.
12. **AC-12** A row whose probation ends this month has a light amber background, a warning icon and the text
    "Review due". An overdue row is light red with "Review overdue".
    - The colour is never the only signal: the icon and text are announced to screen readers.
    - Both rows meet WCAG 2.2 AA contrast in the light and dark themes.

## Not in this change

- **Smart defaults and drafts:** a department's head as manager, region from the manager, and a draft kept when the card
  closes (FR-1.13 and FR-1.14, both Could).
- **Filter, Org chart and Export on the list:** not on the built page. Waiting on Q6.
- **Other work:** documents created on add (Q7), notifying the manager (Q13), the People management page itself,
  leavers and the probation decision.

## Open questions and the answers this change assumes

| Q | Assumed here | Owner |
|---|---|---|
| Q1 | Default probation 6 months (placeholder) | People and Culture |
| Q2 | Counted from the start date; shown as joining until then | Product owner |
| Q5 | Holders of `hr:person:create` (HR role, Admin) | Product owner |
| Q8 | Start + N months; a missing day is the month's last day | People and Culture |
| Q9, Q10 | "Active" after the joined period; amber this month, red overdue | People and Culture, product owner |
| Q11 | No department head needed | Product owner |
| Q14 | Should HR add the company email when adding a person, or later when IT creates it? Assumed: optional on the card, under More details, and can be added later | People and Culture |

**Summary step:** PFR v0.2's FR-1.3 says "the card itself is the summary". This change adds a separate summary card with
Edit, Cancel and Confirm, as v0.1's FR-1.3 had, at the developer's direction (6 Dec 2026). Update the PFR to match.

## Delivery order

Plan splits the tasks in this order:
1. Add person card, summary and Confirm: AC-1 to AC-8.
2. Figures update: AC-9.
3. People management list: AC-10.
4. Statuses and highlight: AC-11 and AC-12.

## Tasks

<!-- Added by plan, UI first, then backend, then integration, in tasks.md's task-line
     format: checkbox, `Tn`, em dash, title; then indented Files: and optional Depends: lines. -->

**1. Add person card, summary and Confirm (AC-1 to AC-8)**

- [x] `T1` — Typeahead and date fields for chat form cards (AC-2, AC-4, AC-5)
  - A `pick` kind: options with an optional detail ("Maya Fernando · Delivery manager"), matching anywhere in the name,
    filtered in the browser so there's no server or model call. It can allow free text and end with an "add" item
    ("+ Add new department") that asks "Did you mean …?" for a close existing name.
  - A `date` kind: dated chips, or month chips counted from another field. The month chips recalculate when that field
    changes, a typed date overrides them, and the value must be after the start.
  - Keyboard: Tab between fields, ↑ ↓ and Enter in the list, with listbox ARIA.
  - Shared, tested helpers: `addMonths` (31 Aug + 6 months = 28 Feb), the anywhere-match filter and the closeness check.
  Files: packages/core/src/module.ts, packages/core/src/form-dates.ts, packages/core/src/form-match.ts,
  apps/web/components/chat/FormPick.tsx, apps/web/components/chat/PickList.tsx, apps/web/components/chat/PickAsk.tsx,
  apps/web/components/chat/pick-items.ts, apps/web/components/chat/FormDate.tsx, apps/web/components/chat/form-dates.ts,
  apps/web/components/chat/CardForm.tsx, apps/web/components/chat/form-values.ts, packages/ui/src/styles/chat.css,
  apps/web/tests/form-pick-205.test.ts, apps/web/tests/form-date-205.test.ts
- [x] `T2` — Summary step for form cards (AC-6)
  - A form with `review` makes its primary button ("Add Nimal Perera") show a summary of every answer instead of running
    the tool.
  - The summary's **Edit** goes back to the filled card, **Cancel** closes it, and only **Confirm** sends the write.
  - A test checks the tool runs once, on Confirm, and never on Add, Edit or Cancel.
  Files: packages/core/src/module.ts, apps/web/components/chat/FormConfirm.tsx, apps/web/components/chat/FormReview.tsx,
  apps/web/components/chat/review-step.ts, apps/web/components/chat/form-values.ts, packages/ui/src/styles/chat.css,
  apps/web/tests/form-review-205.test.ts
  Depends: T1
- [x] `T3` — The Add person card rebuilt (AC-1 card, AC-2, AC-3, AC-4, AC-5)
  - Fields, in order:
    - Name.
    - Role: pick from existing titles, free text allowed.
    - Department: pick, plus "+ Add new department".
    - Start date: Today, Next Monday and 1st of next month chips, counted in the entity's own today.
    - Contract type: Permanent or Probation.
    - Probation end date: shown only for Probation, with 3 months, 6 months (the default) and 1 year chips.
    - Reporting manager: pick from active people, as "Name · Title".
    - Working region: Sri Lanka or Australia, from the entities' countries.
  - Each field's own message on a missing or invalid value, and a non-blocking duplicate-name note.
  - The summary step (T2) turned on.
  Files: modules/hr/server/add-person-card.ts, modules/hr/server/add-person-options.ts, packages/core/src/module.ts,
  apps/web/components/chat/form-when.ts, apps/web/components/chat/CardForm.tsx, apps/web/components/chat/FormConfirm.tsx,
  apps/web/components/chat/review-step.ts, apps/web/components/chat/form-values.ts, modules/hr/tests/add-person-card-205.test.ts
  Depends: T1, T2
- [x] `T4` — Probation saved on add, and sentence pre-fill (AC-7, AC-8 write)
  - `AddPersonInput` and its draft gain `onProbation` and `probationEndsOn`. The end date is checked after the start
    date, and a missing end date on Probation is refused with a plain message.
  - `addPerson` writes an open `hr.probation` row in the same audited write, and a new department name is recorded in
    its `after`.
  - The tool description lets chat fill the card from a sentence.
  Files: modules/hr/server/add-person-card.ts, modules/hr/server/services.ts, modules/hr/mcp.ts, modules/hr/server/probation-on-add.ts,
  modules/hr/tests/add-person-205.test.ts
  Depends: T3
- [x] `T5` — amax's message after Confirm (AC-8 message)
  - A write tool may give a `doneLine` read after its write.
  - For add_person:
    - **Start today or earlier:** "Nimal Perera added. Headcount is now 187 (174 Sri Lanka, 13 Australia). Joiners
      this quarter: 6. On probation: 12. Engineering: 115. Joiners in December: 2." These come from `peopleStats`.
    - **Future start:** the joins-soon line.
  Files: packages/core/src/module.ts, packages/chat/src/engine.ts, apps/web/app/actions/chat.ts, modules/hr/mcp.ts,
  modules/hr/server/add-person-done.ts, modules/hr/server/services.ts, modules/hr/tests/add-person-done-205.test.ts
  Depends: T4
- [x] `T6` — Opening the chat on People (AC-1)
  - HR's chat suggestions on `/hr`: Add a person, Whose probation ends this month?, Show this quarter's joiners, and Who
    reports to Maya? "Add a person" shows only to viewers with `add_person`.
  - A suggestion can send its prompt when picked.
  - The "Add a person" chip and the page's **Add person** button open the card straight from the tool's card hook, with
    no model call. This replaces the one-question-at-a-time `hr.add-person` intent.
  - A test counts gateway calls while the card is opened and edited, and expects zero.
  Files: modules/hr/chat-suggestions.ts, modules/hr/module.ts, modules/hr/chat.ts, modules/hr/ui/PeoplePage.tsx,
  modules/hr/tests/hr.test.ts, packages/core/src/module.ts, packages/ui/src/components/PinButton.tsx,
  apps/web/lib/page-context.ts, apps/web/components/chat/Suggestions.tsx, apps/web/components/chat/Chat.tsx,
  apps/web/app/actions/chat.ts, packages/chat/src/engine.ts, packages/chat/src/index.ts,
  apps/web/tests/hr-open-card-205.test.ts
  Depends: T3
- [x] `T11` — Card fixes from testing (AC-1, AC-2, Q14)
  - The fourth chip is "Who reports to me?", so no name is hard-coded.
  - A pick field focused while empty shows its whole list (it scrolls, and the active option stays in view); typing
    narrows it. Role ends with "+ Add new role".
  - Work email becomes "Company email (optional)" with a hint that is always shown, still under More details.
  - B1: the same-name warning was a grey note below the card that went away whenever another field had a problem. A
    tool's `warn` hook now returns a field warning on every check, shown in amber under that field and above Confirm on
    the summary card, with the existing person's role and department. A name in the opening sentence warns at once.
  - Add another person: a card's look may name `again` (a label, a tool and a prompt). Its receipt, done or cancelled,
    shows that button, which opens the tool's card through the same no-model path as the chip.
  - Chips missing: a chat request that threw (for example "Failed to find Server Action" while the dev server
    rebuilds) left the chat marked busy, which hides the chips and skips the reset on reopen; a failed page read also
    cleared them. Requests now always end busy, and a failed page read keeps the chips it had.
  - Chips missing after Add a person → Confirm → close → reopen: not reproduced on the current code (the exact steps run
    in Edge three ways, and as an e2e spec). The hole that remained: `pageContext` turned any server error into "no
    page" (null), which cleared the chips with nothing asking again, so one failed read (a dev rebuild, say) left an
    empty chat. It now throws on failure, and chat retries the read up to four times without clearing the chips. The
    e2e spec `chips-after-add` covers the exact sequence.
  - Australia: the demo walkthrough (`apps/web/scripts/demo-extras.ts`) scopes all of Maya's roles to Lumen Labs Lanka
    on purpose, so adding to Australia is refused by entity scope, as intended; Sahan is an unscoped Admin. The card now
    offers only the regions and departments the viewer may add to, the propose check refuses anything else under its
    field, and the service throws an `AddScopeError` (still a `ScopeError`, so 403 and "denied" stay) in plain words.
  - Demo prep: an open form card hides the chips, and asking for the same card again (the page's **Add person** button,
    which works once chat is closed, since the open panel covers it) goes back to the open card and focuses its first
    empty field instead of making a second one. The focus waits for the panel to open.
  Files: apps/web/components/chat/open-card.ts, apps/web/tests/open-card-205.test.ts, apps/web/tests/e2e/one-card-205.spec.ts,
  apps/web/components/chat/page-read.ts, apps/web/tests/chips-page-read-205.test.ts,
  apps/web/tests/e2e/chips-after-add.spec.ts, apps/web/playwright.config.ts, apps/web/playwright.auth.config.ts,
  modules/hr/server/add-scope.ts, modules/hr/server/add-person-options.ts, modules/hr/server/services.ts,
  modules/hr/tests/add-scope-205.test.ts, modules/hr/tests/records.test.ts, modules/hr/tests/add-person-205.test.ts,
  apps/web/app/actions/chat.ts, apps/web/components/chat/while-busy.ts, apps/web/components/chat/Chat.tsx, apps/web/tests/chips-busy-205.test.ts,
  apps/web/components/chat/CardReceipt.tsx, apps/web/components/chat/ConfirmCard.tsx,
  modules/hr/server/add-person-card.ts, apps/web/tests/add-another-205.test.ts, packages/chat/src/field-check.ts, packages/chat/src/engine.ts, modules/hr/server/add-person-options.ts,
  modules/hr/mcp.ts, apps/web/components/chat/form-values.ts, apps/web/components/chat/FormConfirm.tsx,
  apps/web/components/chat/FormReview.tsx, packages/ui/src/styles/chat.css, apps/web/tests/form-warn-205.test.ts, modules/hr/chat-suggestions.ts, modules/hr/server/add-person-card.ts, packages/core/src/module.ts,
  apps/web/components/chat/pick-items.ts, apps/web/components/chat/PickList.tsx, apps/web/components/chat/CardForm.tsx,
  apps/web/tests/form-pick-205.test.ts, apps/web/tests/hr-open-card-205.test.ts,
  modules/hr/tests/add-person-card-205.test.ts, .specclaw/mock/index.html
  Depends: T6

- [x] `T12` — Question chips answer from the records (AC-1 amendment)
  - Beyond the PFR, at the developer's direction (7 Dec 2026): the three question chips answer with no model call, which
    saves AI cost on the questions people ask most and works without an API key. Typed questions still use the model.
  - A new read tool, `people_lists` (`probation_due`, `quarter_joiners`, `my_reports`), returns a reply with links and
    the people, so MCP clients get the same lists. A chip may name a read tool and its `answer` arguments; chat calls
    the tool and shows its reply, and the reply joins the conversation. Chat markdown renders in-app links.
  Files: modules/hr/server/people-lists.ts, modules/hr/server/people-list-reply.ts, modules/hr/mcp.ts,
  modules/hr/chat-suggestions.ts, packages/core/src/module.ts, packages/chat/src/engine.ts, packages/chat/src/index.ts,
  apps/web/app/actions/chat.ts, apps/web/lib/page-context.ts, apps/web/components/chat/Chat.tsx,
  apps/web/components/chat/Markdown.tsx, modules/hr/tests/people-lists-205.test.ts, apps/web/tests/hr-open-card-205.test.ts
  Depends: T6

**2. Figures update (AC-9)**

- [x] `T7` — Figures follow the new person (AC-9)
  - After Confirm, the page re-renders from `peopleStats` within 2 seconds, through the existing `revalidatePath`.
  - Tests compare the figures before and after each add:
    - **Permanent Sri Lanka Engineering joiner today:** Headcount, the Sri Lanka count, the Engineering bar, this
      month's Joiners bar, the quarter's joiners and the summary line each rise by one. On probation stays the same.
    - **Probation joiner:** On probation also rises by one, and so does "reviews due" when the probation ends this
      month.
    - **Future start:** "N more join <date>", and no Headcount change.
    - **New department:** a new bar.
    - **Leavers:** unchanged in every case.
  - No code change was needed: the page already reads every figure from `peopleStats`, and confirm's `revalidatePath`
    re-renders it. The test pins that behaviour.
  Files: modules/hr/tests/people-figures-205.test.ts
  Depends: T4

**3. People management list (AC-10)**

- [x] `T8` — Directory becomes People management (AC-10)
  - The card is titled "People management" and shows the ten latest start dates, newest first, never more than ten.
  - The columns and row pins are unchanged.
  - A new person appears at their start-date position.
  - **See more** opens `/hr/all`, or `/hr/e/<entity>/all` when the list is filtered to an entity.
  - From testing: the full list uses the same newest-first order, says "All N people · newest first", and has **Show
    latest 10** back to `/hr` (or `/hr/e/<entity>`).
  Files: modules/hr/server/queries.ts, modules/hr/ui/Directory.tsx, modules/hr/ui/PeoplePage.tsx,
  modules/hr/tests/people-management-205.test.ts
  Depends: T4

**4. Statuses and highlight (AC-11, AC-12)**

- [x] `T9` — The status timeline (AC-11)
  - Directory rows also carry the person's probation status and whether they joined on probation.
  - `statusChip` follows the timeline in the entity's own today: Joining <date>, Joined, probation, Joined <start date>,
    On probation, Active, Probation ends on <date> (which beats Joined, probation) and Probation review overdue.
  - Tests cover day 30, day 31 and the end month.
  - Built without new row fields: the open probation's end date the rows already carry says both whether the person is
    on probation and when it ends. Day 0 is the start date, so day 30 still reads "Joined" and day 31 moves on. The
    person page uses the same chip.
  Files: modules/hr/ui/parts.tsx, modules/hr/tests/status-timeline-205.test.ts
  Depends: T8
- [x] `T10` — Review due and overdue rows (AC-12)
  - A probation ending this month: a light amber row, a warning icon and "Review due". Overdue: a light red row and
    "Review overdue".
  - The text is read by screen readers, so the colour is never the only signal.
  - WCAG 2.2 AA contrast in the light and dark themes, checked with axe.
  - Built: `reviewOf` in parts.tsx decides due or overdue; the chip and the row use it, so they never disagree. The row
    colours reuse the warn and bad chip tokens. In a review row the grey "Today" text uses the normal text colour,
    because axe found it too faint on amber in dark mode.
  Files: modules/hr/ui/Directory.tsx, modules/hr/ui/parts.tsx, modules/hr/ui/hr.css, modules/hr/tests/review-rows-205.test.ts,
    modules/hr/tests/people-management-205.test.ts, apps/web/tests/e2e/people-205.spec.ts, apps/web/playwright.config.ts,
    apps/web/playwright.auth.config.ts
  Depends: T9

## Verify

**Verdict:** PASS (2026-12-11, commit e3daeb2a). The first run failed only on the size cap; the product owner granted the waiver at the top of this file, and `specclaw-verify size` now exits 0.
- AC-1: pass. `hr-open-card-205`, `open-card-205`, `add-another-205`, `chips-busy-205`, `chips-page-read-205` and `people-lists-205` (Postgres) pass; e2e `one-card-205` and `chips-after-add` pass.
- AC-2: pass. `form-pick-205`; `add-person-card-205` AC2 (Postgres).
- AC-3: pass. `add-person-card-205` AC3 (Postgres).
- AC-4: pass. `form-date-205`; `add-person-card-205` AC4 (Postgres).
- AC-5: pass. `form-warn-205`; `add-person-card-205` AC5; `add-scope-205` (Postgres).
- AC-6: pass. `form-review-205`.
- AC-7: pass. `add-person-205` AC7 (Postgres): the sentence's probation survives into the card's draft. The model's reading of the sentence is not tested end to end.
- AC-8: pass. `add-person-205` AC8 and `add-person-done-205` (Postgres).
- AC-9: pass. `people-figures-205` (Postgres): the figures, server side. The 2-second, no-reload timing isn't measured in a browser.
- AC-10: pass. `people-management-205` (Postgres).
- AC-11: pass. `status-timeline-205`.
- AC-12: pass. `review-rows-205`; e2e `people-205` with axe in light and dark.
- Commands:
  - `DATABASE_MIGRATE_URL=… pnpm turbo run test --filter=@amax/hr --filter=@amax/web --filter=@amax/chat --filter=@amax/core --continue --concurrency=2`. HR 111/111, chat 69/69, web 466/469, core 193/195. The five failures aren't in 205's files: timeouts on this machine (`agents-tools`, `baseurl`, `admin/review-052`, `secrets-ac2-leaks`) and the Windows path check `ac5-adapters`.
  - `pnpm lint`: exit 0. The graph check reports "0 modules" on Windows.
  - `pnpm --filter @amax/web build`: exit 0.
  - e2e in Edge against `amax_e2e`: 4/4 pass.
  - On Windows, `tests/e2e/global-auth.ts` never runs as a script, because `import.meta.url` doesn't match `file://${argv[1]}`. Its default export was called directly instead.
- Preset check: `specclaw-preset-check` finds no violation on any line this change added. Older comments, and files over 80 lines before this change, remain.
- Quality: not_run. `specclaw-quality-scan` stops with "Argument list too long" (jq on Windows).
- Size: `specclaw-verify size` reports 1010 production lines against origin/main @ 486c06a352, over the 400-line cap. The first run had no `Size waiver:` line and failed; with the waiver it exits 0.
- Review: `specclaw-review` isn't installed; `specclaw-suggest review` printed the install tip.
- Screenshots: `shots/app.png`, `shots/app-chips.png`, `shots/app-card.png`, `shots/app-card-dark.png` (Maya, the e2e data pinned to 16 Oct 2026), and `shots/mock.png`. Compared by Claude: same layout, cards, charts, People management list and Add person card as the mock.
- The local `amax` database was never written to: 202 People records before and after (Sri Lanka 175 active + 14 left, Australia 13).

- Re-verified 2026-12-18 after the review loop, with 210 at 7c7e273e and 3020363b: PASS. Lint, build, unit tests and Edge e2e 12/12 on a fresh `amax_e2e`. Details in 210's `## Verify` ("Re-verify after the review loop").
