# New release opens chat with the Releases page's suggestions

**Change:** 156-new-release-suggestions · **Created:** 2026-11-30 · **Review:** change

## Problem

On Releases (all projects, and a project's Releases tab), the "New release" button opens chat with the line "New
release: tell me the details and I'll fill it in." The line is misleading: the release card asks for the details, not
chat. And chat offers nothing on these pages, because Delivery has no chat suggestions for them. Raised by the product
owner, 2026-11-30.

## Mock Delta

What changes on screen, and where to see it: [`156-new-release-suggestions`](../../mock/index.html#156-new-release-suggestions)

The button stays as it is. After the click, chat shows the page's suggestion chips ("Create a release", "Which releases
are off track?") instead of the "tell me the details" line.

## Acceptance Criteria

1. **AC-1** Clicking "New release" on `/delivery/releases` or `/delivery/p/:key/releases` opens chat without the
   line "New release: tell me the details and I'll fill it in." (the button opens chat `quiet`, as New project does).
2. **AC-2** On a project's Releases tab, chat suggests "Create a release" (prompt "Create a release for this project",
   tool `create_release`) only when the viewer may create releases in that project (`delivery:release:create`).
3. **AC-3** On `/delivery/releases`, chat suggests "Create a release" (prompt "Create a release for ", tool
   `create_release`) only when the viewer may create releases in some project.
4. **AC-4** On both pages, chat suggests "Which releases are off track?" (tool `list_releases`) to everyone who can
   see the page.
5. **AC-5** End to end: Maya clicks "New release" on FLT's Releases tab, chat shows no "tell me the details" line,
   and the "Create a release" chip fills the message box with "Create a release for this project". (Amended in build: the
   scripted test model can't read the page's project, so sending isn't tested here; 124 tests the card itself.)
6. **AC-6** An engineer, who can't create releases, sees "Which releases are off track?" but not "Create a release" on
   both pages (unit test on the suggestions).

The chip is labelled "Create a release", not "New release" (product owner, during build). Its message, sent, gives
the New release card (146).

Out of scope: a release's own page (`releases/:projectKey/:version`). It has no New release button, and its pin
already offers recording a deployment.

## Tasks

- [x] `T1` — The New release button opens chat quiet, with no "tell me the details" line (AC-1)
  Files: modules/delivery/ui/ReleaseTable.tsx
- [x] `T2` — Release chat suggestions: Create a release on a project's Releases tab and on all releases, each gated by `delivery:release:create`; "Which releases are off track?" on both, with a unit test that Maya gets both and Kasun (engineer) only the off-track one (AC-2, AC-3, AC-4, AC-6)
  Files: modules/delivery/chat-suggestions.ts, modules/delivery/tests/release-suggestions-156.test.ts
- [x] `T3` — E2E: Maya clicks New release on FLT's Releases tab, sees no "tell me the details" line, and the Create a release chip fills the message box (AC-5)
  Files: apps/web/tests/e2e/delivery.spec.ts
  Depends: T1, T2

## Verify

**Verdict:** PASS
Review: CLEAN — 3 rounds, final pass 60002ff18d, models opus/opus; last round 0/0/1 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix (`base_branch` c5319bf1 for the runs, config restored after).

- AC-1: pass. The 156 e2e: after the click, chat has no "tell me the details" line (count 0); the screenshot run counts 0 in light and dark too.
- AC-2: pass. `release-suggestions-156.test.ts`: Maya on FLT's tab gets "Create a release · Create a release for this project"; with FLT closed she doesn't, and CON's tab still offers it (review round 1's fix: only an active project she may release in).
- AC-3: pass. The same test: on all releases Maya gets "Create a release · Create a release for "; with every project closed, she doesn't.
- AC-4: pass. "Which releases are off track?" on both pages, for Maya and for Kasun.
- AC-5: pass (amended in build). The 156 e2e (`delivery.spec.ts`, against the dev server with `AMAX_AI_PROVIDER=scripted`): the Create a release chip fills "Create a release for this project".
- AC-6: pass. Kasun (engineer) gets only the off-track question on both pages.

Commands (exit codes):

- `npx vitest run` on `release-suggestions-156`, `pin-offers`, `chat-106-a1`, `chat-081`, `proposal-suggestions` and `apps/web/tests/page-context.test.ts`: 0 (32/32)
- `npx playwright test -g "156 AC-5"` (scratch config at :3000): 0
- `npx tsc --noEmit` in `modules/delivery`: 0
- `pnpm lint`: 0
- `specclaw-verify size` (base c5319bf1): 0, 7 production lines before the round 1 fix
- `specclaw-preset-check .`: 1, repo-wide comment and file-length rules; in 156's files only those, as across the repo
- `specclaw-quality-scan . --gate`: 2, the complexity tool (lizard) did not run; 885 duplicated lines repo-wide, none in 156's files
- `turbo run test --continue --concurrency=3`: stopped. On this host with the dev server up, 55 DB-setup hooks timed out (60 s) across time, delivery and allocations, plus the host-only `releases.test` path and the time grid-perf 2-s limit. CI is the faithful full run.

Screenshots: `shots/app-light.png`, `shots/app-dark.png` (FLT's Releases tab after New release, chips Create a release and Which releases are off track?), `shots/mock.png`. App matches the mock.

Follow-ups (`follow-ups.md`): the project page's New proposal chip ignores a closed project (pre-existing major); the release rule is written in both `releaseProjects` and pin-offers, and the no-key releases pin offers nothing (minors).

Quality: 872 → 872 duplicated lines (repo-wide; none in 156's files, so no refactor)
