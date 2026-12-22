# Chat: a personal welcome, by name, time of day and page

**Change:** 209-chat-welcome · **Created:** 2026-12-12 · **Review:** covered-by 210-people-add-conversation-polish

**Source:** the product owner's welcome-screen request (2026-12-12) with its reference image
(Amax_People_Assistant_Onboarding_UI.png). Stacked on `feature/people-add-person` at `ec8809c5` (205 and 206).
A UI change only: no new tool, no data, schema or permission change, no AI call.

Size waiver: stacked on 205 and 206; 209's own diff is +230 / −20 production lines. Approved by the product owner
2026-12-13.

## Problem

An empty amax chat shows a bare log, a row of plain chips and "Type, or tap amax and talk". It doesn't greet the person,
say what it can help with on this page, or feel like an assistant. The product owner asked for a friendly, personal
welcome (first name, time of day, the page's assistant) that keeps every chip and action exactly as they work today.

## Mock Delta

What changes on screen, and where to see it: [`209-chat-welcome`](../../mock/index.html#209-chat-welcome)

Seven chat panels. Pages themselves don't change.

- **Morning, afternoon and evening on /hr (desktop; evening in dark):** a soft purple hero with the waving robot, a
  "People assistant" pill, the greeting ("Good morning, Maya! ☀️"), a purple subtitle, the People intro, then
  "Try asking me…" and today's five chips as rounded pills with small icons. The input reads
  "Ask amax anything about your people…".
- **Reopen on /time (desktop, light):** a second empty chat in the same browser session greets "Welcome back, Dinesh! ✨";
  the pill reads "Time assistant", the intro is generic ("Ask me anything about Time."), and only Time's own chips show.
- **Mobile, light and dark:** full screen under 860 px; the welcome scrolls inside the conversation area and the input
  stays below it. With no name on the account: "Hey there! 👋".
- **After tapping Add a person:** the welcome goes and 206's question flow starts, unchanged.

## How it works today (findings)

- **Welcome, open and close:** `apps/web/components/shell/Shell.tsx` mounts `Chat` (`apps/web/components/chat/Chat.tsx`).
  Opening from **Ask amax** or the shortcut bumps `fresh`, which starts a new conversation; the previous one stays in
  **History** (`History.tsx`, server actions in `app/actions/chat-history.ts`). Opening from a pin or intent keeps the
  current conversation. Closing doesn't clear anything. There is no welcome: an empty `c-log` and the chips under it.
- **Name:** `Shell` already has `profile.name`, from the session's `Viewer.name` (`lib/profile.ts`). `Chat` gets only
  `userId`; this change passes the name too. No name is ever written in code.
- **Timezone:** amax stores no per-user timezone (only legal entities have one), so the browser's zone is used.
- **Page:** `pageContext(pathname)` → `pageInfo()` (`apps/web/lib/page-context.ts`) matches the path to a module route
  on the server and returns `module`, `page` (the route title, e.g. "People", "Time") and the page's suggestions.
- **Chips:** each module's `chatSuggestions` (on /hr: `modules/hr/chat-suggestions.ts`), filtered on the server to tools
  the viewer may use, card chips first, at most three others; `Suggestions.tsx` then adds "What can you help me do here?".
  On /hr: **Add a person** (only with `hr:person:create`), **Whose probation ends this month?**, **Show this quarter's
  joiners**, **Who reports to me?**, **What can you help me do here?**. Labels, order, rules and actions stay as they are.
  Pages with no module route (Home, Settings) get no chips today and still get none.
- **Mascot:** `packages/ui/src/components/Mascot.tsx` (the robot in the header and the talk button). The welcome uses an
  original larger variant of it, same shapes and colour tokens, with a waving arm.
- **Header and dock:** History and Close exist (no Expand, so none is added). The dock keeps Pick from the screen, the
  talk button and New conversation. No "+" or microphone is added.

## Greetings (picked in the browser, no AI)

`{name}` is the first word of the display name. With no name the greeting is "Hey there! 👋" and the pair's subtitle stays.
Emojis are wrapped `aria-hidden`.

| Group | Greeting | Subtitle |
|---|---|---|
| Morning 05:00–11:59 | Good morning, {name}! ☀️ | Ready to make today productive? |
| | Rise and shine, {name}! 👋 | Let's get things moving! |
| | Morning, {name}! ☕ | What's first on your list today? |
| | Hello, {name}! 🌤️ | Let's start the day on the right foot. |
| | Good morning, {name}! 👋 | What can I take off your plate this morning? |
| Afternoon 12:00–17:59 | Hey {name}! 👋 | What shall we work on today? |
| | Good afternoon, {name}! 😊 | How can I make your afternoon easier? |
| | Hi {name}! 🌿 | How's your day going so far? |
| | Good afternoon, {name}! ☀️ | Let's keep the day moving. |
| | Hi {name}! 💜 | What's next on your list? |
| Evening 18:00–04:59 | Good evening, {name}! 🌙 | Let's wrap up the day together. |
| | Hey {name}! Wrapping up for the day? | Anything I can help you finish? |
| | Evening, {name}! ✨ | Let's tie up any loose ends. |
| | Hi {name}! 🌙 | What can I help you with this evening? |
| | Good evening, {name}! 😊 | What would you like to finish before tomorrow? |
| Reopen | Welcome back, {name}! ✨ | I'm ready when you are. |
| | Good to see you again, {name}! 😊 | Ready to get things done? |
| | Hey again, {name}! 👋 | What can I help with next? |
| | Nice to see you, {name}! 👋 | Where shall we pick up? |
| | Hi again, {name}! 💜 | What shall we look at now? |

The first welcome in a browser session picks from the current time-of-day group. A later welcome in the same session
picks from the current time-of-day group and the Reopen group together, so time-of-day greetings keep appearing all day.
The last pair's id is kept in `sessionStorage` (inside try/catch) so the next welcome never repeats it.

## Acceptance Criteria

1. **AC-1** When chat is open, signed in, not showing History and the conversation is empty, it shows the welcome in this
   order: the page's assistant pill, greeting, subtitle, intro, "Try asking me…", the chips, then the existing input.
   On /hr the pill is "People assistant" and the intro "Your friendly People assistant. Ask me anything about your team,
   joiners, probation and more." Elsewhere the pill is "{page} assistant" and the intro "Ask me anything about {page}.";
   with no page, "amax" and "Ask me anything."
2. **AC-2** The greeting uses the signed-in person's first name from the session, and "Hey there! 👋" when there is
   none. No name appears in code.
3. **AC-3** Greeting and subtitle are a matching pair from the table above, chosen by the browser's local time with the
   stated bands (04:59 evening, 05:00 morning, 11:59 morning, 12:00 afternoon, 17:59 afternoon, 18:00 evening). The
   first welcome of a browser session picks from the time-of-day group; a later one picks from that group and Reopen
   together. A new welcome never repeats the previous pair; the pair stays the same while that welcome is shown. If
   `sessionStorage` fails, a pair is still chosen.
4. **AC-4** Hydration-safe: nothing time- or random-based runs on the server or in the first render. The server HTML
   and the first client render match and the browser console shows no hydration warning.
5. **AC-5** The chips are exactly the ones `pageInfo` returns today plus "What can you help me do here?", in the same
   order, with the same labels, permission rules and actions. They keep the list label "Suggestions for this page".
   They are rounded pills with a small icon (from the chip's kind, or an icon hint on the module's suggestion), with
   hover and focus states, wrapping on narrow screens.
6. **AC-6** Tapping a chip or sending a message removes the welcome and the conversation continues as today (the person's
   message, amax's reply, the input, History). **Add a person** starts 206's question flow, and chips stay hidden while a
   card or question is open, as in 205 and 206. The welcome never clears or resets a conversation.
7. **AC-7** Reopening keeps today's rules: Ask amax or the shortcut starts a new conversation (so the welcome shows) with
   the previous one in History; a pin or intent reopens the current conversation, which shows instead of the welcome.
8. **AC-8** The input keeps its behaviour; its placeholder is "Ask amax anything about your people…" on /hr, "Ask amax
   anything about {page}…" elsewhere and "Ask amax anything…" with no page. No "+" or microphone control is added. On
   mobile the input never covers the conversation.
9. **AC-9** Motion: the robot waves once as the panel opens, the greeting fades in, chips rise in, chips lift slightly on
   hover. With `prefers-reduced-motion` none of it moves.
10. **AC-10** Accessibility: WCAG 2.2 AA in light and dark (axe), keyboard-complete with visible focus, labels on
    icon-only buttons, emojis hidden from screen readers, and the greeting announced once (not on every render).
11. **AC-11** No AI call, no new tool and no data or schema change. Every existing test passes, including 205's and
    206's chat specs.

## Files to change

| File | Change |
|---|---|
| `apps/web/components/chat/Welcome.tsx` (new) | The welcome: pill, robot, greeting, subtitle, intro, "Try asking me…" and the chips |
| `apps/web/components/chat/greetings.ts` (new) | The pairs and the pick (time band, reopen, no repeat), pure functions |
| `apps/web/components/chat/use-greeting.ts` (new) | Picks after mount when a welcome opens; `sessionStorage` in try/catch |
| `apps/web/components/chat/Suggestions.tsx` | Title, icons and pill styling; same items, order, label and callbacks |
| `apps/web/components/chat/Chat.tsx` | Shows `Welcome` on an empty conversation; takes `name`; page-aware placeholder |
| `apps/web/components/shell/Shell.tsx` | Passes `profile.name` to `Chat` |
| `packages/ui/src/components/MascotWave.tsx` (new) | The larger waving robot, original SVG on the existing mascot tokens |
| `packages/ui/src/styles/chat.css` | Welcome, pill and chip styles; motion under `prefers-reduced-motion: no-preference` |
| `packages/core/src/module.ts`, `apps/web/lib/page-context.ts` | Optional `icon` on a chat suggestion and an optional module `chatWelcome` (assistant name, intro, placeholder subject), carried in `PageInfo` |
| `modules/hr/chat-suggestions.ts`, `modules/hr/module.ts` | Icon hints for the four People chips and People's welcome text; labels and actions untouched |

## Testing strategy

- **Unit (`greetings.ts`):** each band edge; the first welcome picks only from the time-of-day group; a later one picks
  from the time-of-day and Reopen groups together (both appear across many picks, never another band's); no repeat
  across 50 picks; first name from "Maya Fernando"; the no-name fallback; a throwing `sessionStorage`.
- **Component:** server render of `Welcome` contains no greeting or time-based text; the client sets it after mount and
  keeps it across re-renders; the chips render the given items in order with their labels.
- **Page context:** `/hr` carries People's welcome text and the four chips with icon hints for Maya, and no Add a person
  for a PM; another page carries its route title and no welcome text.
- **Browser (Edge, isolated `amax_e2e` database):** welcome on /hr with "Maya"; the five chips in order; Add a person
  starts 206's flow and the welcome goes; a typed message keeps History; reopen picks a different pair; mobile viewport
  keeps the input below the log; reduced motion; axe in light and dark; no hydration warning in the console.
- **Regression:** the full web, chat, HR and core suites, and 205's and 206's chat specs unchanged.

## Risks

- **Hydration mismatch** if anything time- or random-based reaches the first render. Mitigation: picked only in an effect,
  a fixed-height placeholder in the first render, and a test for both renders.
- **Double announcements:** the log is a live region. The greeting is set once per welcome and not re-rendered.
- **205/206 specs** find chips by "Suggestions for this page" and by button name; both are kept.
- **Duplicate SVG ids:** `Mascot` uses a fixed gradient id; the new robot uses `useId`.
- **Emoji rendering** differs by platform; emojis are decorative and the text reads without them.
- **Size:** about 300 production lines, under the 400-line cap.

## Not in this change

- Any change to a chip's label, order, permission or action; new chips; 208's People Overview, Probation and Find chips.
- Document upload, AI extraction, voice and attachments.
- How Ask amax opens (it keeps starting a new conversation, AC-7).

## Decisions (product owner, 2026-12-12)

1. Lower-case "amax" in the placeholder: "Ask amax anything about your people…".
2. Today's behaviour stays: Ask amax starts a new conversation and the old one stays in History.
3. 208's welcome part is dropped. Its People Overview, Probation and Find an employee answers can come later as their
   own change.
4. A reopen picks from the time-of-day and Reopen groups together, never repeating the last pair.
5. Two pairs replaced with neutral ones ("Nice to see you, {name}!" and "What can I help you with this evening?").
6. Mobile shows the same chips as desktop, wrapped.

## Tasks

<!-- Added by plan, UI first, then backend, then integration, in tasks.md's task-line
     format: checkbox, `Tn`, em dash, title; then indented Files: and optional Depends: lines. -->

- [x] `T1` — The welcome screen: pill, robot, intro, "Try asking me…", restyled chips, placeholder and motion, shown on an empty conversation (AC-1, AC-5, AC-6, AC-7, AC-8, AC-9)
  Files: apps/web/components/chat/Welcome.tsx, packages/ui/src/components/MascotWave.tsx, packages/ui/src/styles/chat.css, apps/web/components/chat/Suggestions.tsx, apps/web/components/chat/Chat.tsx, apps/web/components/shell/Shell.tsx, packages/core/src/module.ts, apps/web/lib/page-context.ts, modules/hr/chat-suggestions.ts, modules/hr/module.ts, apps/web/tests/chat-welcome-209.test.ts
- [x] `T2` — The greeting: first name or "Hey there! 👋", time-of-day pairs, reopen from time-of-day + Reopen together, never the last pair, sessionStorage in try/catch, picked only after mount (AC-2, AC-3, AC-4)
  Files: apps/web/components/chat/greetings.ts, apps/web/components/chat/use-greeting.ts, apps/web/components/chat/Welcome.tsx, apps/web/tests/greetings-209.test.ts
  Depends: T1
- [x] `T3` — Browser check in Edge on the isolated amax_e2e database: welcome for Maya, five chips in order, Add a person starts 206's flow, History kept, reopen pair changes, mobile, reduced motion, axe light/dark, no hydration warning; then the full regression run (AC-10, AC-11)
  Files: apps/web/tests/e2e/chat-welcome-209.spec.ts, apps/web/playwright.auth.config.ts, apps/web/playwright.config.ts
  Depends: T1, T2

## Verify

<!-- Filled by verify: a **Verdict:** PASS|FAIL line, then one `- AC-n: pass|fail — evidence`
     line per criterion, quality before → after, preset check, and screenshot paths
     (or "compared by eye: <who>"). -->

**Verdict:** PASS — every AC passes. The size gate passes with the product owner's waiver (2026-12-13). 209 is
stacked on 205 and 206, so the count against origin/main (1339) includes their waived lines. 209's own diff against
206's verify commit (`ec8809c5`) is +230 / −20 production lines.

The first verify run had no waiver and was recorded FAIL on the size gate only. The re-run after the waiver, on the
same code (`97fca70d`; only `.specclaw/` changed) gave:
- size: exit 0
- `pnpm lint`: exit 0
- preset check: unchanged, 0 findings on lines 209 added

- AC-1: pass — `chat-welcome-209.test.ts` AC1 (the order, People's pill and intro, `{page} assistant`, no page → "amax"); e2e `chat-welcome-209.spec.ts` checks the pill on /hr; `shots/app.png`.
- AC-2: pass — `greetings-209.test.ts` AC2 (first name from the session, "Hey there! 👋" with none; no name in code); e2e greeting contains "Maya".
- AC-3: pass — `greetings-209.test.ts` AC3 (band edges 04:59/05:00/11:59/12:00/17:59/18:00, reopen picks from the time group + Reopen, no repeat over 50 picks, throwing sessionStorage still picks); e2e reopen shows a different pair.
- AC-4: pass — `greetings-209.test.ts` AC4 (server render has an empty `cw-hello`); e2e and the screenshot run record 0 hydration warnings.
- AC-5: pass — `chat-welcome-209.test.ts` AC5 (the real `@amax/hr/module` chips, order, labels, actions, icons); `hr-open-card-205.test.ts` (`toMatchObject`, same labels, prompts, actions and order); e2e 5 chips in order.
- AC-6: pass — e2e: sending "Who reports to me?" removes the welcome; Add a person starts 206's flow and the welcome and chips are gone; `add-conversation-206.spec.ts` and `chips-after-add.spec.ts` pass.
- AC-7: pass — e2e: close and Ask amax again shows a new welcome, and History holds the earlier message.
- AC-8: pass — `chat-welcome-209.test.ts` AC8 (placeholders); e2e placeholder on /hr; at 390×844 all 5 chips and the log's bottom ≤ the input's top; `shots/app-mobile.png`.
- AC-9: pass — CSS motion only under `prefers-reduced-motion: no-preference`; e2e under reduced motion reads `animationName: none`.
- AC-10: pass — e2e axe clean in light and dark, colour contrast on; emoji in an `aria-hidden` span; greeting announced once (`use-greeting.ts`); `shots/app-dark.png`.
- AC-11: pass — no tool, schema or data change; no model call (welcome and chips are client and existing tools); every suite below passes except core's `ac5-adapters`, which is the same Windows path failure as on 205's and 206's base.

Commands, run on `97fca70d`. `DATABASE_MIGRATE_URL` was the Postgres maintenance database. The tests created only
throwaway `amax_test_*` databases, plus `amax_e2e`. The main `amax` database was not touched.
- `pnpm lint`: exit 0.
- `pnpm build`: exit 0. The build's copy of the mock (`apps/mock/public/mock/index.html`) was restored.
- vitest, per package:
  - web 484/484, exit 0
  - chat 69/69
  - hr 111/111
  - ui 2/2
  - core 194/195, exit 1: `ac5-adapters`, the Windows backslash path check, which fails on the base too
- Playwright in Edge, against `next start` on 3501 with a freshly reset `amax_e2e`: 7/7.
  - `one-card-205`
  - `people-205`
  - `suggestions` ×2
  - `add-conversation-206`
  - `chat-welcome-209`
  - `chips-after-add`
- During build, the regression set ran: 32/35. The 3 `delivery` failures came from chat.spec's proposal running first. On a fresh `amax_e2e`, with `amx.setup` and `delivery` only, all of them passed.
- `specclaw-preset-check .`: exit 1 for the repo, but 0 of the 58 flagged lines in 209's files are lines 209 added. They are older comments, and `Chat.tsx` was already 501 lines before 209.
- `specclaw-quality-scan . --gate`: not_run (exit 126, jq "Argument list too long" on Windows, as in 206).
- `specclaw-verify size .specclaw 209-chat-welcome`, two runs:
  - without the waiver: exit 1, "size cap: 1339 production lines against origin/main @ 486c06a352 is over the 400-line cap."
  - with it: exit 0, "…over the 400-line cap, with the waiver in .specclaw/changes/209-chat-welcome/change.md".
- Review: specclaw-review isn't installed, so no review loop has run. A fork PR's CI `review-gate` needs one for this change before it can merge.

Screenshots:
- `shots/app.png`: /hr light, Maya, evening
- `shots/app-dark.png`
- `shots/app-mobile.png`: 390×844, dark
- `shots/mock.png`: mock section 209

The app matches the mock: the pill, the robot, the greeting and its subtitle, the intro, "Try asking me…", the five icon pills in order, and the placeholder. The live greeting pair differs from the mock's examples, because it's picked from the table at run time.

Quality: not_run (specclaw-quality-scan exit 126: jq "Argument list too long" on Windows, as in 206)

- Re-verified 2026-12-18 after the review loop, with 210 at 7c7e273e and 3020363b: PASS. Lint, build, unit tests and Edge e2e 12/12 on a fresh `amax_e2e`. Details in 210's `## Verify` ("Re-verify after the review loop").
