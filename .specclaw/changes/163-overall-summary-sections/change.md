# Overall summary in three sections: decisions, alerts, recently completed releases

**Change:** 163-overall-summary-sections · **Created:** 2026-12-04 · **Review:** change

## Problem

162 made the Overview's first card an "Overall summary", but it is still one wide six-column table. On a normal laptop
it scrolls sideways, long titles squeeze into narrow cells, an alert row has an empty checkbox column, and a release
row repeats its project and person. It reads as a crowded data table, not a summary to act on.

Assumed, open with the product owner:
- Approvals (timesheets waiting for you) sit in Pending decisions, marked "Approval", since both can be approved in
  bulk.
- The waiting badge: under 2 days neutral, 2 to 6 days amber, 7 days or more red.
- The colours are the app's own tokens (light and dark), not new hex values.

## Mock Delta

What changes on screen, and where to see it: [`163-overall-summary-sections`](../../mock/index.html#163-overall-summary-sections)

- One card, three sections, each with its own heading and count: Pending decisions, Active alerts, Recently completed
  releases. There is no table and no sideways scroll.
- Pending decisions: compact rows. Each has a checkbox, the title, then the project and who raised it as one
  metadata line, a waiting badge, its action and its pin. "Select all" and "Approve selected" sit in the section's
  header.
- Active alerts: one amber card per alert, with a warning icon, its title and a short line, and its action (and Not
  now).
- Recently completed releases: an activity list with a green check, release and version, "Completed Nov 20 · by Ravi
  Perera", Export and a pin, and "View all" to the completed releases.
- Under 640 px, everything stacks: metadata under the title, actions under the text, and nothing overlaps.

## Acceptance Criteria

1. **AC-1** **Sections.** The Overall summary card holds up to three sections, in this order: Pending decisions,
   Active alerts and Recently completed releases. Each is a `section` with a level-3 heading and the number of its
   items. A section with nothing in it isn't shown. With nothing at all, the card says "Nothing is waiting on you".
   The card keeps its heading and its place.
2. **AC-2** **Pending decisions.** Decisions and approvals are a list, oldest first, at most 6, with "Oldest 6 of N"
   below them as today. Each row has:
   - a checkbox;
   - the title (long titles wrap);
   - one metadata line with the project and who raised it, agents marked as today;
   - a waiting badge;
   - its action (Ask amax with the record pinned) and its pin.
   An approval also carries an "Approval" tag. The waiting badge is neutral under 2 days, amber from 2 days and red
   from 7 days. It reads its tone out loud (for example "Waiting 8 d, overdue"), not by colour alone.
3. **AC-3** **Selection.** "Select all" and "Approve selected" sit in the Pending decisions header and cover only its
   rows. They work as today: chat opens with the chosen records pinned and "Approve these N items". Alerts and
   releases have no checkbox.
4. **AC-4** **Active alerts.** Each alert (a nudge such as "Connect GitHub") is its own amber card with a warning
   icon, its title, its detail, its action, "Not now" and its pin. Alerts still lead over decisions in the six-row limit
   (116), so a nudge is never cut off.
5. **AC-5** **Recently completed releases.** At most 5, newest first, each with:
   - a success mark;
   - project and version;
   - "Completed <day> · by <person or agent>";
   - Export (158's PROD note, only when offered, with the same accessible name as in 162);
   - its pin.
   The section header keeps the group's pin (`list_recent_releases`) and adds "View all", a link to
   `/delivery/releases?status=completed`.
6. **AC-6** **No sideways scroll, any width.** At 1440, 1024, 768 and 375 px wide the card never scrolls sideways and
   no text, badge or button overlaps another. Under 640 px a row stacks: its metadata under the title, its actions
   under the text.
7. **AC-7** **Look.** The card uses the app's tokens only, in light and dark:
   - the card's radius and padding, subtle borders between rows and sections, and no new shadows;
   - section headings at 15 px, with the same button height in every row;
   - rows and buttons show a hover state, and motion respects reduced motion.
8. **AC-8** **Accessibility.** axe finds no WCAG 2.2 AA violations on the Overview in light or dark. Every control
   works from the keyboard, focus is visible, and each section is labelled by its heading.

## Tasks

- [x] `T1` — The card in three sections: Pending decisions (compact rows, metadata line, waiting badge with its tone read out, Approval tag, Select all and Approve selected in the header, the six-row limit), Active alerts (amber cards with icon, action, Not now and pin), Recently completed releases (success mark, Export, pin, the group pin and View all from the group's `href`); empty sections hidden; no table and no sideways scroll; rows stack under 640 px; tokens only, light and dark, hover and focus states (AC-1, AC-2, AC-3, AC-4, AC-5 screen, AC-6, AC-7)
  Files: packages/core/src/overview.ts, apps/web/components/overview/WaitingTable.tsx, apps/web/components/overview/WaitingGroup.tsx, apps/web/app/(app)/overview.css, apps/web/tests/overview-summary-groups-162.test.ts, apps/web/tests/overview-sections-163.test.ts
- [x] `T2` — Delivery gives the releases section its "View all" link (`/delivery/releases?status=completed`) on the group, and a release row reads "Completed <day> · by <person or agent>" (AC-5)
  Files: modules/delivery/server/completed.ts, modules/delivery/server/overview.ts, modules/delivery/tests/completed-releases-162.test.ts
  Depends: T1
- [x] `T3` — End to end and mock: the Overview e2e at 1440, 1024, 768 and 375 px (no sideways scroll, nothing overlapping), the sections, selection, alerts, Export and View all, and axe in light and dark; update the 068 and 162 e2e for the sections; sync the mock copy (AC-1 to AC-8)
  Files: apps/web/tests/e2e/overview.spec.ts, apps/mock/public/mock/index.html
  Depends: T2

## Verify

**Verdict:** PASS

- AC-1: pass — `overview-sections-163.test.ts` AC1 (three sections in order, each labelled by its heading with its count, no table); e2e "162 and 163" finds the regions by heading.
- AC-2: pass — decisions and approvals in one list, oldest first, six at most; the badge table (5 h, 1 d, 36 h, 47 h neutral; 2 d, 156 h, 167 h amber; 7 d red, read out as overdue; an unparsable date shows "–"); the count and "Oldest 6 of N" table covers alerts filling and overflowing the six.
- AC-3: pass — Select all and Approve selected in the Pending decisions header (unit AC3); e2e selects and sends "Approve these N items".
- AC-4: pass — each alert an amber card with icon, action, Not now and pin, no checkbox (unit AC4); the Active alerts count covers every alert, not only those in the six.
- AC-5: pass — at most five (`OVERVIEW_RELEASES`, shared by Delivery and the card; 162 test sends 7, shows 5), newest first, "Completed <day>" and "by <who>" marked when an agent, Export by keyboard downloads the PROD note, View all links to `/delivery/releases?status=completed` (`completed-releases-162.test.ts`, e2e).
- AC-6: pass — e2e at 1440, 1024, 768 and 375 px: no sideways scroll, nothing overlapping.
- AC-7: pass — tokens only; shots in light and dark, and at 375 px dark.
- AC-8: pass — axe clean on the Overview in light and dark (e2e).

Commands:
- `vitest run --config ../../vitest.config.ts --dir .` in apps/web with the test DB: 59 files, 516/516 passed (exit 0) at 21e3d24b.
- `vitest run tests/completed-releases-162.test.ts` in modules/delivery with the test DB: 5/5 (exit 0).
- `tsc --noEmit` in apps/web, modules/delivery, packages/core: exit 0.
- `playwright test overview.spec.ts -g "162 and 163"` against the e2e server: 1 passed (exit 0) at 21e3d24b.
- `specclaw-verify size`: exit 1 against origin/main, because the stacked branch carries 067–163. This change alone is 183 added and 83 removed production lines since 162 (`aa72b4a2..21e3d24b`, tests, mock and `.specclaw` left out), under the 400 cap.
- `specclaw-preset-check`: exits 1 repo-wide on the existing comment and max_lines rules; the files this change touches are under the 80-line cap.
- Review: CLEAN — 4 rounds, final pass 21e3d24b73, models opus/opus; last round 0/0/3 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix. Open minors are in `follow-ups.md`.

Shots: `shots/app-light.png`, `shots/app-dark.png`, `shots/app-375-dark.png`, `shots/mock.png`, `shots/mock-375.png`.

Quality: 872 → 872 duplicated lines (no refactor needed)
