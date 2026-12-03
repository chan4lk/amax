# 201 · Briefs given to the build agent (kept for the specclaw backfill)

**Recorded:** 2026-11-26. The code for this change was built **directly on the product owner's instruction ("no specclaw flow, do it fast, I will tell you when to use specclaw")**. The proposal in `change.md` is therefore a backfill, and its approval is **pending**. Nothing here was approved, committed or reviewed.

The two briefs below are the exact instructions the build agent received, in order. Use them to write the Tasks and the Verify section when this goes through specclaw.

---

## Brief 1 (main build)

Change the REAL Insights tab code directly (user's folder Documents/amax, branch claude/up-to-date-with-main). The user has explicitly said: NO specclaw flow, no proposal, no mock, do it fast, they will say when to use specclaw. Do NOT commit, push, or touch git history; leave the existing .specclaw/changes/201-* files and the mock edit as they are. Edit source files only.

WHAT TO BUILD. The Insights page card 'Projects at risk' (modules/insights/ui/Risks.tsx, tabs Delivery / Commercial / People). Rebuild the Delivery and Commercial views (People: see Brief 2, which replaces "keep People as it is"). User's requirements, strict:

1. Today those rows are typed sample rows (fixtures: risk('delivery'|'commercial',...) in modules/insights/fixtures/data.ts) with a typed score (71%, 34%, 12%, 48%, 22%), typed 'Due Nov 14', typed 'worse' trend and typed sentences. Remove the typed rows and stop loading them; show NO percent score unless its formula is shown, and no invented numbers. The user said the score 'according to what?' and 'due Nov 14 has no meaning': drop both.
2. Everything must be understandable INSIDE the Insights tab. The user must not have to go to the Projects or Finance tab to get the basic idea. So each project's story shows the real facts inline with their meaning, read from the other tabs through their contracts. Delivery: health, sprint (name, done of total, start and end dates), next release (as stored; say plainly when there is no date), rolled-back deployments that are not voided (environment, date, note), the project manager, leave of the people allocated to the project (approved AND pending, with dates and status), and when the work ends if the data has it (say so in one plain line if there is no project end date). Commercial: contract kind and value, invoiced amount and share (invoices ÷ contract value), unpaid invoices with due dates, overdue invoices (number, what for, due date, amount, days late = the page's today minus due date, nothing paid), ready-to-invoice drafts, unpaid-not-due-yet, and the margin as stored in Projects (say it is a stored value). Add small read-only contract functions in the owning modules' contracts.ts where needed (Delivery: sprint, deployments, release; Finance: overdue/unpaid invoices and drafts; Leave: pending and approved leave), following each module's existing contract style and permission checks. Insights imports only contracts. Keep the module graph valid (pnpm check:graph / lint).
3. Click-to-explain: each fact is expandable in place, showing where it comes from (tab and table) and the exact rows and numbers.
4. The TREND (worse / steady / better / new) must be computed and explained. The background risk scan job (modules/insights/server/risk.ts) must compute and store the Delivery and Commercial rows (keys risk:delivery:<KEY> and risk:commercial:<KEY>) with the facts it used, in the same run that writes People risks. The trend compares these facts with the same key's previous stored row. Rule, shown in words on the page: 'worse' when a red fact appeared or grew since the last run (health to At risk, more rolled-back deployments, an overdue invoice appeared or days late grew), 'better' when one cleared or shrank, 'steady' when nothing changed, 'new' when there is no earlier run. Always show WHY in words: each changed fact, from what to what, with dates. 'Needs attention' (red) only for: project health At risk, an open rolled-back deployment, an overdue invoice. Other facts are plain, not judged. Verify the rule with a unit test using two synthetic runs.
5. Design: a cool, non-block, non-table design: one story per project drawn as a vertical rail, verdict chip and trend line on top, facts on the rail, an 'Ask amax' IntentButton and a PinButton per story, light and dark, phone friendly, keyboard and screen-reader friendly, reduced motion respected. No forms or writes. A one-line 'how this is decided' explanation under the card header. Use the repo's design tokens and components.
6. A PM sees only the projects they manage; Admin sees all. Finance facts need finance:read: anyone else gets one line 'Finance facts are for Finance and Leadership'. A tab that is not installed leaves its facts out with one line. Nothing else on the Insights page is removed or reworded.
7. Tests and verification: update and add vitest tests in modules/insights/tests; fix tests that asserted the removed sample rows; run the Insights tests, pnpm lint and typecheck. Run the job once so the live page shows computed rows. Verify on localhost:3000 as PM and as Admin with screenshots at 1400 and 400 wide, light and dark, with every number matching the database (FLT sprint 5 of 16; FLT UAT rolled back 14 Oct; INV-0912 $18,315 due 7 Oct, 9 days late; ready to invoice $14,200; invoiced 72% FLT and 55% CON; margins 29.6, 38.2, 41.0; Nimal pending leave 27 to 30 Oct).

---

## Brief 2 (added while the agent was working: People view)

The People view of Projects at risk must ALSO get the new design, and show WHICH PEOPLE are at risk, in the same tab, not weird, not a lot of information, cool design. Today it only says e.g. 'Contoso Portal 5% risk to the plan' and which person is most at risk is unknown.

New People view: one story per project (same rail/story style), with the project's risk figure kept (its formula shown in words; the job already computes it) and under it the INDIVIDUAL people ranked from most to least at risk. Each is one line with a simple bar: name, the leave that causes it (dates, approved), days lost, allocation percent on the project, and their share of the project's plan at risk. Per-person share = (that person's leave weekdays in the window × their percent) ÷ the project's planned total (the terms the job already sums: lost = sum(days × percent), planned = sum(20 × percent)), so the per-person shares add up to the project's leave part, and the page says so in words. The hours-drop part (project hours, not by person) stays a project-level line.

Extend the risk scan job to store the per-person breakdown in the People row's data (people[]: name, personId, leave ranges, days, percent, share) so the page renders it with no extra calls; the People risk row key, percent and trend stay compatible. Click a person to expand the exact numbers (the leave rows, allocation percent, the formula with their numbers). Names come from the People tab (listPeople), 'Someone' only if not found. Respect scope (PM sees own projects; leave visibility follows the Leave contract). Pin and Ask amax per story. Test the per-person math in a unit test and verify on the live page against the database (Ayesha 3 days leave 19–21 Oct × 30% on Contoso = 90, etc., expected values from SQL).

---

## The product owner's own words behind these (2026-11-26, summarised)

- The risk score such as 71% has no stated basis; "Due Nov 14" has no meaning; the trend (worse or steady) does not say how it is calculated.
- Everything needed for the basic idea must be in the Insights tab, not in another tab. The tab has a lot of stuff and is confusing.
- Show the real project facts (sprint, project end, leave dates) and explain where each number comes from. No fake numbers.
- The People block should show which individual people carry the risk, with a good, calm design.

---

## Brief 3 (added while the agent was working: buttons minimum)

The UI must be clean and BUTTONS MINIMUM across the whole Insights tab (not only the risks card). Everything that can be done through amax (chat) should be done through amax. Audit every button, link-button and control on the Insights page (Board pack, the horizon switch, the risk tab switch, the per-row Ask amax / Review / Plan recovery / Open buttons, Discuss with amax on briefing points, pins, job on/off switches and anything else) and for each decide: if amax can already do the same through chat (a tool exists or is easy to add as a read tool or chat rule/suggestion, and the repo rule "chat does the writes" stays true) and removing the button makes the page cleaner, REMOVE it or fold it into the single Ask amax entry per story or section, and make sure the chat can do it (add the chat suggestion or tool prompt so nothing is lost). If removing a button is not worth it (a read-only control such as a filter, tab, sort or navigation that is clearer as a control, or amax cannot do the same), keep it. Do not remove anything that would lose a capability, and do not remove pins (repo rule 2). For the new Delivery, Commercial and People stories: at most ONE Ask amax button per project story plus the pin, and no per-fact buttons. The final reply must list every button removed or merged (and how amax now does it) and every button kept with the reason.

Product owner's words: "UI should be clean, buttons should be minimum. Everything that can be done through amax is done through amax. Figure out making the buttons minimum. If it is worth it, make a button disappear. If it is not worth it for inside tabs, don't do it."
