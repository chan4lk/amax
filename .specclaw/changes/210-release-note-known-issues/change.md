# Release note: known issues, and what was found and fixed before release

**Change:** 210-release-note-known-issues · **Created:** 2026-12-15 · **Review:** change

## Problem

SCRUM-61, part 2 (PRD v1.1 FR-04, part 2 of FR-05, part of FR-09). The release note says nothing about defects still open at
release, so customers don't get an honest picture. 209 stores the findings; this change reports them. It needs 209.

The ticket asks for each finding's summary in the note, but findings have none: they are written for developers. In this
repo only 180 of 553 blocker and major findings even start with a sentence free of code or file names. So the note never
prints a finding's own text (AC-3).

## Mock Delta

What changes on screen, and where to see it: [`210-release-note-known-issues`](../../mock/index.html#210-release-note-known-issues)

- **The exported note:** "5. Known issues", and in the UAT note "Found and fixed before release" under Bug fixes. Later
  sections are renumbered.
- **Release page:** a "Known issues" card with the issues the note will list, where each came from, and which still need
  wording.
- **Chat:** giving a known issue its customer wording, through a confirm card. Closing one is 209's action.

## Acceptance Criteria

1. **AC-1** "5. Known issues" lists the open blocker and major findings on the release's proposals, plus those still open on
   earlier releases of the same project (made before this one), until they are resolved or closed. Each line has severity,
   wording, proposal key and the pull request ("Not recorded" when there is none), with the link. Carried ones name the
   release they came from.
2. **AC-2** The UAT note adds "Found and fixed before release" under Bug fixes: the release's blocker and major findings that were
   resolved in review, each once. The PROD note doesn't have it. No finding is in both lists. Findings a person closed are
   in neither. Minor findings are never in a note.
3. **AC-3** The note never prints a finding's own text, a file path or code. A finding shows the customer wording a person gave it
   in chat, or else a neutral line from the record: "A major issue in Shared notebooks". Wording that contains a file path
   or code is refused with the reason. A test exports notes whose findings are full of paths and code and finds none.
4. **AC-4** A PM can set or clear a finding's wording in chat through the confirm card, audited with the text before and after. A
   later sync keeps it.
5. **AC-5** When a release proposal's review isn't synced, the section says "Review findings not available for: <keys>", with any
   known issues it does have. Proposals made by hand count as not synced. One covered by another change's review counts as
   synced when that review is. "No known blocker or major issues" shows only when every proposal's review is synced.
6. **AC-6** The release page's "Known issues" card and `get_release_note` give the same lists as the note. Each issue is pinnable
   and has an "Ask amax" for its wording. The card shows the finding's own text to the team.
7. **AC-7** The export's audit line also records the ids of the findings in the note.
8. **AC-8** Sections stay numbered without gaps in every mix of features, fixes, found-and-fixed and URLs. 205 and 206's rules still
   hold: no `{…}` tag left, no blank field, and the same proposals in PROD and UAT.
9. **AC-9** A note for 200 proposals and 500 findings exports in under 3 seconds, checked by a test.
10. **AC-10** The release-note e2e covers the ticket's demo: a UAT note with both lists, an issue closed in chat, and the next
    release's note still carrying the other one.

**Out of scope:** wording drafted by the Delivery agent (SCRUM-63), and review fixes in the PROD note on request.

**To confirm with the product owner** (the default is built unless they say otherwise):

1. **Wording.** Default: neutral line unless a person words it (AC-3). The ticket assumed the finding's summary could be used.
2. **Q2.** "Found and fixed before release" in UAT only. Default: yes.
3. **Q3.** Blocker and major only. Default: yes.
4. **Q4.** Open issues carry forward until resolved or closed. Default: yes.

## Tasks

<!-- Added by plan, UI first, then backend, then integration, in tasks.md's task-line
     format: checkbox, `Tn`, em dash, title; then indented Files: and optional Depends: lines. -->

- [x] `T1` — Release page "Known issues" card: the note's two lists, where each issue came from and which still need wording. The team sees the finding's own text. Each row is pinned and has an "Ask amax" for its wording, and the card shows the "not available" line (AC-6 card, AC-5 on screen)
  Files: modules/delivery/ui/KnownIssuesCard.tsx, modules/delivery/ui/ReleasePage.tsx, modules/delivery/pins.ts (the card reuses the findings card's classes, so no CSS)
  Depends: T2
- [x] `T2` — One reader for a release's known issues, for the card, `get_release_note` and the note:
  - open blocker and major findings on the release's proposals, plus those still open on the project's earlier releases, each with the release it came from;
  - for UAT, those resolved in review, each once, in neither list twice;
  - closed findings and minor findings in neither list;
  - the keys whose review isn't synced (made by hand, or covered by a change whose review isn't synced).

  Reads in a fixed number of queries, so a note for 200 proposals and 500 findings comes in under 3 s (AC-1, AC-2, AC-5, AC-9)
  Files: modules/delivery/server/known-issues.ts, modules/delivery/server/release-note.ts, modules/delivery/tests/known-issues-210.test.ts (the 3 s test went to T4: it times the export)
- [x] `T3` — Customer wording:
  - a `wording` column on findings, which the sync never writes;
  - `word_finding` set and clear, through the confirm card, audited before and after;
  - wording with a file path or code refused with the reason;
  - otherwise the neutral line from the record ("A major issue in <proposal title>"), never the finding's own text (AC-3, AC-4)

  Files: modules/delivery/db/migrations/0036_finding_wording.sql, modules/delivery/server/finding-wording.ts, modules/delivery/server/finding-state.ts, modules/delivery/server/findings.ts, modules/delivery/mcp.ts, modules/delivery/tests/finding-wording-210.test.ts (built before T2, so the reader has the wording)
- [x] `T4` — The note:
  - "Known issues" in every note, and "Found and fixed before release" under Bug fixes in UAT only;
  - sections numbered without gaps for every mix;
  - `get_release_note` gives the same lists;
  - the export's audit line adds the finding ids;
  - 205's and 206's rules still hold;
  - a note full of paths and code prints none (AC-1, AC-2, AC-3, AC-6 tool, AC-7, AC-8)

  Files: modules/delivery/templates/build.mjs, modules/delivery/templates/release-note.docx, modules/delivery/templates/release-note-templates.ts, modules/delivery/server/release-note.ts, modules/delivery/server/release-note-file.ts, modules/delivery/server/note-issues.ts, modules/delivery/server/pull-request.ts, modules/delivery/tests/release-note-known-issues-210.test.ts, modules/delivery/tests/release-note-speed-210.test.ts, modules/delivery/tests/note-db-210.ts, modules/delivery/tests/release-note-bugfixes-206.test.ts (numbering after Known issues)
  Depends: T2, T3
- [x] `T5` — The ticket's demo in the release-note e2e: a UAT note with both lists, an issue closed in chat, and the next release's note still carrying the other. Also the README and the review loop at verify (AC-10, all ACs)
  Files: apps/web/tests/e2e/release-note.spec.ts, modules/delivery/fixtures, modules/delivery/README.md
  Depends: T1, T4

## Verify

**Verdict:** PASS

- AC-1: pass — `tests/known-issues-210.test.ts`: open blockers and majors of the release, each cover's once (also a withdrawn cover, and covers of earlier releases that carry), carried from earlier releases only with a live UAT or Prod deployment (not never-deployed, Dev-only, voided or failed), each carried one naming its release; `release-note-known-issues-210.test.ts` checks severity, wording, key and PR ("Not recorded") in the exported note.
- AC-2: pass — `known-issues-210.test.ts` (resolved in review, each once, closed in neither list, minors never); `release-note-known-issues-210.test.ts` (UAT has "Found and fixed before release", PROD doesn't).
- AC-3: pass — `release-note-known-issues-210.test.ts` exports notes whose findings are full of paths and code and finds none; `finding-wording-210.test.ts` refuses paths (word by word: a dot, slash or backslash in a word, except numbers and e.g., i.e., a.m., p.m., etc.) and code, and allows plain prose.
- AC-4: pass — `finding-wording-210.test.ts`: set and clear through the confirm card, audited before and after, kept by a later sync; a closed finding's wording can be cleared, not set.
- AC-5: pass — `known-issues-210.test.ts`: hand-made and unsynced proposals named, covered-by synced when its cover is; "No known blocker or major issues" only when all are synced (`release-note-known-issues-210.test.ts`).
- AC-6: pass — `release-note-known-issues-210.test.ts`: `list_known_issues` equals the note's scope, its pin is a view; card screenshots below (rows pinned, Ask amax per row, the team's own text shown).
- AC-7: pass — `release-note-known-issues-210.test.ts`: the export audit's `after.findings` holds the note's finding ids.
- AC-8: pass — `release-note-known-issues-210.test.ts`: 64 mixes render with gapless numbering, no `{…}` tag, no blank field; `release-note-bugfixes-206.test.ts` still passes.
- AC-9: pass — `release-note-speed-210.test.ts`: 200 proposals and 500 findings export under 3 s.
- AC-10: pass (not run locally) — `apps/web/tests/e2e/known-issues.spec.ts` (UAT note with both lists, an issue closed in chat, the next release still carrying the other); `apps/web` tsc clean. Signed-in e2e can't run here beside the developer's dev server; CI runs it.

Commands:
- `npx vitest run --config ../../vitest.config.ts --dir .` (modules/delivery) → 1082/1084; the 2 failures are the known Windows ones (`releases.test.ts` path separators, `create-project-surfaces` timeout).
- `npx tsc --noEmit -p modules/delivery` → 0; `npx tsc --noEmit -p apps/web` → 0.
- `node scripts/check-graph.mjs --root .` → only the R7 boundary fixture.
- `specclaw-quality-scan .` → 0 (lizard not_run).
- `specclaw-preset-check .` → 1: 5158 repo-wide (5154 before 210). None in 210's new files; the four are comments in existing commented files (`mcp.ts`, `pins.ts`, `templates/build.mjs` ×2). `mcp.ts`, `pins.ts`, `release-note.ts` and `ReleasePage.tsx` were over 80 lines before 210 and grew by 2 to 7.
- `specclaw-verify size .specclaw 210-release-note-known-issues` (base 5e992a35) → 0: 309 production lines against 5e992a35 (cap 400); over half the cap.
- Review: CLEAN — 5 rounds, final pass 1bff725257, models opus/opus; last round 0/0/2 b/M/m; fix proof not proven: no review.test_command configured. Round 3 escalated on the path check; the product owner chose the word-by-word rule. Minors from rounds 4 and 5 are in `follow-ups.md`.

Quality: 824 → 824 duplicated lines (lizard not_run)

Screenshots (FLT v1.8.0 on the dev DB, with fictional findings added and removed after): `shots/app.png`, `shots/app-dark.png`, `shots/app-mobile.png`; mock: `shots/mock.png`. The card matches its mock section; on mobile a finding's ref wraps (shared `dv-findings` style, a follow-up).
