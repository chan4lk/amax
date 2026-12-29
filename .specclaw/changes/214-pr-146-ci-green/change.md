# PR #146's CI green: the signed-in e2e loads and passes, and an ended session leads to sign-in

**Change:** 214-pr-146-ci-green · **Created:** 2026-12-29 · **Review:** change

## Problem

PR #146 (205–213) fails two checks. **checks:** `e2e:auth` stops at load with `__dirname is not defined in ES module
scope`. 205's `release-note.spec.ts` and 210's `known-issues.spec.ts` use it, and neither ran before the PR, so no
signed-in spec ran in CI. **CodeQL:** one high alert, "Incomplete string escaping or encoding", at
`known-issues.spec.ts:39`, where a version goes into a `RegExp` with only its dots escaped. 213 is past its final review
pass, so the fixes go in their own change.

Run on Linux with that fixed, the suite showed four more failures. 206 added a "Type" fact the proposal page's spec
doesn't expect. The pins spec can count the release page's loading placeholder as a card without a pin. The Settings hub
now leads with a stopped scheduler (207), and nothing ticks it in e2e. And after sign-out, `/delivery` sometimes opens the
guest preview: a request in flight at sign-out sets the old cookie again, the proxy trusts it for up to a minute, and the
app layout shows the guest preview though the server has ended the session. No records show. That race was there before 205.

## Mock Delta

What changes on screen, and where to see it: [`214-pr-146-ci-green`](../../mock/index.html#214-pr-146-ci-green)

A browser whose session has ended sees sign-in instead of the empty guest preview. No other screen changes.

## Acceptance Criteria

1. **AC-1** No e2e spec uses `__dirname`; both read `import.meta.dirname`, as the other specs do. The `e2e:auth` suite
   loads and passes on Linux.
2. **AC-2** `known-issues.spec.ts` counts the carried issue by plain text, with no `RegExp` built from data. It still
   fails unless the issue is listed exactly once.
3. **AC-3** The proposal page's spec expects "Type", and the pins spec checks a page only once nothing on it is loading.
   The Settings hub spec records a scheduler tick first, and its own assertions stay as they were.
4. **AC-4** With sign-in on, an app page reached with a cookie whose session has ended goes to `/signin`, by a full load or
   a link, with `next` set the way the proxy sets it. The guest preview shows only without a database. Every app page and
   the layout read the viewer through one helper, `pageViewer()`, and a test fails if one does not.
5. **AC-5** PR #146's `checks` and CodeQL pass, and `review-gate` still passes for 205–214.

## Tasks

- [x] `T1` — Both specs load as ES modules, and the carried issue is counted without a `RegExp`; run `e2e:auth` on Linux (AC-1, AC-2, AC-5)
  Files: apps/web/tests/e2e/known-issues.spec.ts, apps/web/tests/e2e/release-note.spec.ts, .specclaw/mock/index.html, apps/mock/public/mock/index.html
- [x] `T2` — The proposal page, pins and Settings hub specs match the pages as they are now (AC-3)
  Files: apps/web/tests/e2e/delivery.spec.ts, apps/web/tests/e2e/pins.spec.ts, apps/web/tests/e2e/admin.spec.ts
- [x] `T3` — An ended session goes to sign-in, with a spec that puts the old cookie back (AC-4)
  Files: apps/web/lib/page-viewer.ts, apps/web/lib/sign-in-header.ts, apps/web/proxy.ts, apps/web/app/(app)/ (the layout and every page), apps/web/tests/page-viewer-214.test.ts, apps/web/tests/e2e/auth.spec.ts

## Verify

**Verdict:** PASS

AC-5 is confirmed only by PR #146's own run after the push; the rest was checked before it.

- AC-1: pass. The full `e2e:auth` suite loads and passes on Linux (Docker, production build, Postgres 16): 128 passed.
- AC-2: pass. `known-issues.spec.ts` passes in that run, with no `RegExp` left in it.
- AC-3: pass. The delivery, pins and admin specs pass in that run.
- AC-4: pass. The two new auth specs and the existing sign-out spec, 10 times each: 30 passed. The first of the two failed
  before the fix. `page-viewer-214.test.ts` covers the header and that every app page uses `pageViewer()`. The guest
  preview suite (no database): 9 passed.
- AC-5: pending the push. CodeQL's flagged line is gone, and the `checks` steps that failed pass on Linux.
- Web unit tests on Linux: 593 passed. `pnpm lint` → 0; `check-module-standard.mjs --root .` → `ok (23 modules)`;
  `mock-balanced-116.test.ts` 4/4; the two mock files are identical.
- No screenshots: the only screen change is that sign-in shows in place of the guest preview.
- Review: CLEAN — 3 rounds, final pass 5abce831a4, models opus/opus; last round 0/0/2 b/M/m. Round 1's major (links
  skipped the layout's check) and minor are fixed. Two minors are open in `follow-ups.md`: `pageViewer()` trusts the
  sign-in header on paths the proxy skips (only the sender can be redirected), and the admin spec repeats core's
  `recordTick`.
