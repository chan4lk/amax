# Chat gives the release note's download and offers pins; "N running" shows which agents

**Change:** 159-note-download-pins-running-agents · **Created:** 2026-12-04 · **Review:** change

## Problem

- **No download in chat.** A user asked amax chat for a release note ("Give me the release note for CON v9.8.97641,
  PROD"), and the answer had no download link. `get_release_note` returns the `.docx` path, but chat's Markdown
  renders no links at all. A link the model writes shows as plain text, or the model leaves it out. 158's mock
  promised a "Download .docx" in chat.
- **Nothing to pin from chat.** Chat gives no easy way to keep what it just read. The user has to find the record's
  pin on a page.
- **"N running" leads nowhere.** The Overview's Agent activity badge (157) says "4 running" but names no agent and
  links nowhere; its only control is a pin. The jobs it counts are listed in the Agent jobs card on `/suggestions`,
  but nothing leads there.

## Mock Delta

What changes on screen, and where to see it: [`159-note-download-pins-running-agents`](../../mock/index.html#159-note-download-pins-running-agents)

- A release note answer ends with a **Download PROD .docx** button, taken from the tool's result, not from the
  model's text.
- Under it, **Pin** chips: "Pin Orbit Notes v0.12.0" and "Pin PROD release note · v0.12.0". One click adds the pin to
  chat's context, as a page's pin button does.
- A link the model writes to an amax page (`[Release v0.12.0](/delivery/releases/ORB/v0.12.0)`) is a real link.
- On the Overview, **"4 running"** is a link to the Agent jobs card on Suggestions (`/suggestions#agent-jobs`). On
  hover or focus it lists the jobs that are on, with each one's next run. The card puts the jobs that are on first.

## Acceptance Criteria

1. **AC-1** When a turn runs `get_release_note` and the note is offered, the reply shows a download button labelled
   "Download PROD .docx" or "Download UAT .docx". Its href is the tool result's `download` path, and the model's text
   can't change it. The button shows even when the model's text doesn't mention the link.
2. **AC-2** When the note isn't offered, there's no button, and chat says the reason the tool returned. One test
   covers the offered case and one the refused case.
3. **AC-3** Chat's Markdown renders `[label](href)` as a link only when the href is an in-app path: it starts with
   one `/` and isn't `//`. Any other href (`http:`, `javascript:`, `//host`, a relative path) stays plain text. A unit
   test covers each case, and the rendering stays React elements, never HTML.
4. **AC-4** After a reply, chat offers up to 3 pin chips for records the turn read with pinnable read tools, newest
   read first. Each chip reads "Pin" and the record's label, and adds that exact `PinRef` (tool and args) to chat's
   context, like `PinButton`. A record already pinned isn't offered. A release note answer offers the release
   (`get_release`) and the note (`get_release_note` with its env).
5. **AC-5** Pin chips come only from tool results the viewer was allowed to read in that turn. A failed or refused
   read offers no chip. Chips go away once the user sends the next message, as quick replies do (084).
6. **AC-6** On the Overview, the "N running" badge is a link to `/suggestions#agent-jobs`, named "N running agent
   jobs: see which" (amended in build: the name starts with the visible "N running", WCAG 2.5.3). The badge keeps its pin to `list_agent_jobs`, as a separate control. The Agent jobs card has
   `id="agent-jobs"` so the link lands on it.
7. **AC-7** On hover or keyboard focus, the badge shows the jobs that are on: each job's title and next run, at most
   5, then "and N more". Screen readers get the same list through the link's description. The list comes from the
   same `list_agent_jobs` read as the count, so it always has N jobs.
8. **AC-8** The Agent jobs card lists the jobs that are on first, then the paused ones. Each row says when it last
   ran and when it runs next ("Last ran 09:00 · Next 10:00"), or "Not run yet".
9. **AC-9** "Running count unavailable" and the hidden badge at 0 stay as 157 made them. A viewer who can't read agent
   jobs gets no badge and no link.
10. **AC-10** The download button, pin chips, badge link and job list are keyboard-operable, have accessible names
    ("Download PROD .docx release note for v9.8.97641", "Pin Contoso Portal v9.8.97641 to chat"), respect reduced
    motion, and work in light and dark themes. (Amended in build: each name starts with the visible label, WCAG 2.5.3,
    as 158's download links do.)
11. **AC-11** End to end:
    - Ask chat for a completed release's PROD note. The reply has the download button, whose href answers 200 with
      the `.docx` content type, and a pin chip that adds the release to chat's context.
    - On the Overview, focus the "N running" badge. Its list shows N job titles. Following the link lands on the
      Agent jobs card.
12. **AC-12** The `159-note-download-pins-running-agents` mock section is added, and the deployed mock copy stays
    balanced.

Out of scope: download buttons for other tools' files, download buttons and pin chips on a reply reopened from History
(offers aren't saved with the turn; they last for the session, review round 1), and
tracking runs in progress. amax keeps no record of a run while it runs, so "running" still means "switched on" (157's
open question to the product owner).

## Tasks

- [x] `T1` — Chat panel: Markdown renders `[label](/path)` as a link for in-app paths only (no `//`, no scheme, no relative path); an amax reply shows its download buttons and up to 3 "Pin …" chips (a role=group "Suggested pins") that add the exact PinRef to chat's context, skip ones already pinned, and go once the next message is sent; keyboard, names, both themes (AC-1, AC-3, AC-4, AC-5, AC-10)
  Files: apps/web/components/chat/Markdown.tsx, apps/web/components/chat/Chat.tsx, apps/web/components/chat/ReplyExtras.tsx, packages/ui/src/styles/chat.css, apps/web/tests/chat-markdown.test.ts, apps/web/tests/chat-reply-extras-159.test.ts
- [x] `T2` — Overview badge and Agent jobs card: "N running" becomes a link to `/suggestions#agent-jobs` ("N agent jobs running: see which"), its pin a separate control; a hover and focus list of the jobs that are on (title and next run, at most 5, then "and N more") from the same read as the count, also the link's description; the card gets `id="agent-jobs"`, lists the jobs that are on first, and each row says "Last ran … · Next …" or "Not run yet"; 157's unavailable and hidden states stay (AC-6, AC-7, AC-8, AC-9, AC-10)
  Files: apps/web/components/overview/ActivityFeed.tsx, apps/web/components/overview/RunningBadge.tsx, apps/web/lib/agent-activity.ts, apps/web/app/(app)/page.tsx, apps/web/app/(app)/overview.css, apps/web/components/agents/AgentJobsCard.tsx, apps/web/tests/overview-activity-card-157.test.ts, apps/web/tests/overview-agent-activity-157.test.ts, apps/web/tests/overview-card-pins-157.test.ts, apps/web/tests/overview-running-jobs-159.test.ts
- [x] `T3` — Tool contract: a read tool may declare `offers(result, input)` returning the files it serves (`{ href, label, name }`, href an in-app path) and the pins its result offers (PinRef list); without `offers`, a tool with a record pin spec offers its record's pin from `pin.of`; `get_release_note` offers its download when the note is offered, and pins for the release (`get_release`) and the note (itself, with its env) (AC-1, AC-2, AC-4)
  Files: packages/core/src/module.ts, packages/core/src/index.ts, packages/mcp/src/offers.ts, packages/mcp/src/index.ts, modules/delivery/pins.ts, modules/delivery/mcp.ts, modules/delivery/tests/release-note-offers-159.test.ts
- [x] `T4` — Chat engine: collect each successful read call's offers during the turn (a failed or refused read offers nothing), dedupe by pin key, drop ones already pinned, newest read first, cap pins at 3; return `downloads` and `pinOffers` on ChatTurn, through the chat action to the panel; the model's text never sets them (AC-1, AC-2, AC-4, AC-5)
  Files: packages/chat/src/engine.ts, packages/chat/src/offers.ts, packages/chat/src/index.ts, packages/chat/tests/turn-offers-159.test.ts
  Depends: T3
- [x] `T5` — End to end and mock: scripted chat asks for a completed release's PROD note; the reply's download button answers 200 with the .docx content type, and a pin chip adds the release to chat's context; on the Overview, focusing "N running" shows N job titles and the link lands on the Agent jobs card; the deployed mock copy matches (AC-11, AC-12)
  Files: apps/web/tests/e2e/release-note.spec.ts, apps/web/tests/e2e/overview.spec.ts, packages/ai/src/scripted.ts, .specclaw/mock/index.html, apps/mock/public/mock/index.html
  Depends: T1, T2, T4

Build notes:

- **Offers, not text.** A read tool may declare `offers(result, input)` (core `ToolOffers`: files and pins). `offersOf`
  in `@amax/mcp` applies it, or falls back to a record pin spec's `of`, and drops any file whose href isn't an in-app
  path (the same rule as the web's `inApp`). The chat engine records each read call that returned (a thrown read
  records nothing), and `turnOffers` gives the turn's `downloads` and up to 3 `pinOffers`, newest read first, none
  already pinned. The chat action already spreads the turn, so it needed no change.
- **Chat panel.** `ReplyExtras` sits under an amax reply: download links (`download` attribute) and a "Suggested pins"
  group whose chips call `openChat({ pin })`, exactly as a page's `PinButton` does. Chips render only while no later
  message was sent. Markdown links only in-app paths, through `lib/in-app`.
- **Running badge.** `runningAgents` returns the jobs that are on (title, next run, zone), not a count, so the list
  and the number come from one read. `RunningBadge` holds the link, its pin and the tooltip (`role="tooltip"`,
  `aria-describedby`), shown on `:hover` and `:focus-within`, with the transition only without reduced motion.
- **Scripted model.** "release note for <KEY> <version>, PROD|UAT" calls `get_release_note`, for the chat e2e.
- **Names.** The accessible names start with the visible label (WCAG 2.5.3): AC-6 and AC-10 amended.
- **Tests run in build** (DATABASE_MIGRATE_URL at the dev Postgres): delivery `release-note-offers-159`,
  `release-note-158`, `mcp-registry`, `chat` (56/56); chat `turn-offers-159`, `answers`, `pin-args-158` (7/7), the
  whole chat package serially 65/66 (`trace-store-down` › `job_run` failed once and passes alone, 11/11, untouched by
  159); web chat, Overview, agents and suggestions tests (13 files, 67/67); `tsc --noEmit` in core, mcp, chat, ai,
  delivery and web; `check:graph` ok; module standard ok (23 modules); `mock-balanced-116` (4/4).
- **Not run in build:** the two new e2e tests (`release-note.spec.ts` 159, `overview.spec.ts` 159). They need the
  signed-in e2e server with the scripted model; verify runs them. The Overview one skips, with its reason, when no
  agent job is on in the database.
- **Git:** nothing committed or branched here; `specclaw-build setup` (worktree-per-change) and the per-task commits
  were skipped. The changes are left in the working tree.

## Verify

**Verdict:** PASS
Review: CLEAN — 4 rounds, final pass 0b6f8a28f8, models opus/opus; last round 0/0/2 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix (`base_branch` 9a7219cb, 158's head, for the runs; config restored after). Passes that ran: 4 (1, 2, 3, 4 final), under the five-pass cap. Round 2's major (two scratch e2e files committed by mistake) was fixed by deleting them in b58ba374, but the tool keeps a finding whose file is gone ("carried: file renamed or deleted") and carries it into a final pass after a not-proven round. With the product owner's approval, the final pass ran with `review.fix_proof: off` for that run only, so it reviewed the whole change fresh; the setting was removed after. The final pass's two minors are in follow-ups.

- AC-1: pass. `release-note-offers-159.test.ts` (the offered note's download: href, label, name). `chat-reply-extras-159.test.ts`: a download link with `download` and its name; one off amax isn't shown. `turn-offers-159.test.ts` (Postgres, fake model): the turn's `downloads` come from the read's result, with no link in the model's text. E2E (159 release-note test): the scripted chat reply has "Download PROD .docx release note for <version>", and its href answers 200 with the .docx content type. Shots `app-chat-light.png`, `app-chat-dark.png`.
- AC-2: pass. A refused note offers no download and only the release's pin; a missing note offers nothing (`release-note-offers-159.test.ts`). The reason is the tool's own `reason` field (158's AC-4 tests).
- AC-3: pass. `chat-markdown.test.ts` (159 AC3): an in-app path is an `<a>`; `https:`, `javascript:`, `//host`, `/\host` and a relative path stay as text. One `inApp` rule in `@amax/core` (review round 1) serves Markdown, ReplyExtras, chat-move, chat-outcome and mcp's offers.
- AC-4: pass. `turn-offers-159.test.ts`: up to 3 new pins, newest read first, none already pinned, the exact args. `pin-offers-all-159.test.ts`: over every pinnable read tool in the registry, an offered pin's args parse as its tool's input (`get_proposal_event` offers none). E2E: the chip "Pin Contoso Portal <version> to chat" adds that pin to chat's context.
- AC-5: pass. A thrown read offers nothing (`get_broken` in `turn-offers-159.test.ts`); chips go once a later message is sent (`chat-reply-extras-159.test.ts`, `live: false`).
- AC-6: pass (amended in build). `overview-running-jobs-159.test.ts`: the link to `/suggestions#agent-jobs` named "N running agent jobs: see which", its pin a separate button. E2E: Enter lands on `/suggestions#agent-jobs` with the Agent jobs card.
- AC-7: pass. Unit: at most 5 jobs, "and N more", no "next" for a job with no next run (verify fix). E2E: focus shows N titles (N ≤ 5); Escape hides the list with focus on the link, with focus on the page, and with focus on another control (Ask amax); the pointer can move onto the list (review rounds 1–3, WCAG 1.4.13). Shots `app-running-light.png`, `app-running-dark.png`.
- AC-8: pass. Unit: `id="agent-jobs"`, the jobs that are on first, "Last ran … · Next …" and "Not run yet · Next …". Shot `app-agent-jobs.png`.
- AC-9: pass. Unit: no badge with none on, "Running count unavailable" when the read fails; the 157 tests (card, pins, agent activity) pass with the jobs list.
- AC-10: pass (amended in build). Names start with the visible label (download, chips, badge). Keyboard: the e2e drives focus, Escape and Enter. Reduced motion: the tooltip's transition is only under `prefers-reduced-motion: no-preference`. Light and dark shots.
- AC-11: pass. Both 159 e2e tests pass against the signed-in e2e server (scripted model, `amax_e2e`, :3502); the Overview one ran (4 agent jobs on), not skipped.
- AC-12: pass. The 159 mock section is in both copies; `cmp` reports them identical; `mock-balanced-116` 4/4. Shot `mock.png`; the app matches it (the mock's tooltip and job rows were matched to the code in verify).

Commands (exit codes):

- Delivery `release-note-offers-159`, `release-note-158`, `mcp-registry`, `chat` (Postgres): 0 (56/56). After the review fixes, `release-note-offers-159`: 0 (2/2).
- Chat `turn-offers-159`, `answers`, `pin-args-158`: 0 (7/7). The whole chat package serially: 65/66 at build; `trace-store-down` › `job_run` failed once and passes alone (11/11); 159 doesn't touch it.
- Web: `chat-markdown`, `chat-reply-extras-159`, `overview-running-jobs-159`, `pin-offers-all-159` and the three 157 Overview tests: 0. The chat, Overview, agents and suggestions tests at build: 0 (13 files, 67/67).
- `npx tsc --noEmit` in core, mcp, chat, ai, delivery and web: 0. `node scripts/check-graph.mjs`: ok. `node scripts/check-module-standard.mjs --root .`: ok (23 modules).
- `npx playwright test` (scratch config at :3502 over a fresh `amax_e2e`): 159 ×2, 158 AC-9, 157/008: pass. Also chat (8), pins, suggestions (2): pass. 068's step "v1.8.0 failed in UAT" in Waiting on you fails, as in 157's verify; 159 doesn't touch Waiting on you.
- `specclaw-verify size` (base 9a7219cb): 0, 272 production lines at build (over half the cap).
- `specclaw-preset-check .`: 1. Repo-wide comment and file-length rules; in 159's files only the comment rule, as across the repo.
- `specclaw-quality-scan . --gate`: 2. The complexity tool (lizard) did not run; 872 duplicated lines, none in 159's files.
- Not run: the full `turbo run test`. On this host it has known host-only failures, so CI is the faithful full run.

Screenshots: `shots/app-chat-light.png`, `shots/app-chat-dark.png`, `shots/app-running-light.png`, `shots/app-running-dark.png`, `shots/app-agent-jobs.png`, `shots/mock.png`. The app matches the mock.

Quality: 872 → 872 duplicated lines (none in 159's files).
