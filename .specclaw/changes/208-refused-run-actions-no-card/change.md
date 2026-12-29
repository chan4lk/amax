# Chat says no up front when a run can't take an action

**Change:** 208-refused-run-actions-no-card · **Created:** 2026-12-15 · **Review:** change

## Problem

The open major from 207's review (SCRUM-59). Ask chat to retry a completed run and it still shows a confirm card; the
refusal comes only after the person confirms. 207 put the check in the tool's `card` hook, but chat ignores an error there
and falls back to a generic card. Only the `propose` hook stops a card, and `control_workflow_run` has none.

## Mock Delta

What changes on screen, and where to see it: [`208-refused-run-actions-no-card`](../../mock/index.html#208-refused-run-actions-no-card)

- **Chat:** asked for an action the run can't take, amax says why and shows no confirm card. Today's card is shown beside it
  for comparison. Cards for actions a run can take don't change.

## Acceptance Criteria

1. **AC-1** When chat proposes a `control_workflow_run` action that the run can't take, no confirm card is made, nothing is
   written, and the model is given the reason to pass on ("can't retry a completed run"). A table test goes through chat's
   own `proposeWrite`, not the tool's `card`, and covers at least: retry a completed, a running and a cancelled run; resume
   a running run; pause and cancel a completed run; and retry a stalled run not yet launched on Temporal. It fails on
   today's code.
2. **AC-2** A run id that doesn't exist, or belongs to another tenant, gets the same treatment: no card, a plain "not found"
   reason, and the chat turn carries on.
3. **AC-3** Actions a run can take still get 207's card, with its title, status, kept steps and scheduler note: retry a failed
   and a stalled Postgres run, pause and cancel a running one, resume a paused one.
4. **AC-4** The refusal rule stays the one `runRefusal` that the service uses. The service still checks it under the row lock, so
   a run that changes between the card and the confirm is refused as today.

**Out of scope:** other tools whose `card` can throw, and chat's fallback to a generic card when one does; the wording of a
refusal that comes after the confirm.

## Tasks

- [x] `T1` — Refuse before the card: `control_workflow_run` gains a `propose` check that loads the run and refuses with `runRefusal`'s reason, or a plain "not found" for a missing or other tenant's run, both as a `ToolError` `invalid_input` so chat makes no card and the turn carries on; `card` only words the card and no longer refuses; a table test through chat's `proposeWrite` covers every refused case, the unknown runs and the allowed actions' cards, and 207's test that calls `card` for a refusal moves to it (AC-1, AC-2, AC-3, AC-4)
  Files: apps/web/lib/admin/workflows.ts, apps/web/tests/admin/workflows-208.test.ts, apps/web/tests/admin/workflows-207.test.ts
- [x] `T2` — Check it in the app and close the review: in real chat, retry a completed run (refused, no card) and a stalled run (207's card), against the mock section; tick 207's open major in its `follow-ups.md`; fix what the specclaw-review rounds find, with a test for each (all ACs)
  Files: apps/web/lib/admin/workflows.ts, apps/web/tests/admin/workflows-208.test.ts, .specclaw/changes/207-running-means-executing/follow-ups.md
  Depends: T1

## Verify

**Verdict:** PASS

Review: CLEAN — 2 rounds, final pass 802e28acca, models opus/opus; last round 0/0/0 b/M/m. `base_branch` was a94ac9a9 (207's head) for the runs and the size check, and is restored.

- AC-1: pass — `workflows-208.test.ts` sends seven impossible actions through chat's `proposeWrite`: no card, the run unchanged, and the reason given. All seven failed before the fix. In the app, amax told to retry a completed run "anyway" said why not and made no card (`shots/app-refused.png`).
- AC-2: pass — a missing run and another tenant's run both give "run … not found", with no card and no error thrown.
- AC-3: pass — the five allowed actions keep 207's card with its title and status. In the app a stalled run still gets "Retry the stalled Release status check run" (`shots/app-allowed.png`). 207's tests still cover the kept steps and the scheduler note.
- AC-4: pass — `propose` and the service both call `runRefusal`. A run that completes after its card was made is refused by the service.

Screenshots: `shots/app-refused.png`, `shots/app-allowed.png`, `shots/mock.png`, compared and matching in what they say and offer. The app's wording of a refusal is the model's own. The app shots were taken at the build; the code is the same.

Commands (exit codes or counts):

- `tsc --noEmit` in web and chat: 0.
- Tests with Postgres: web 586/586, chat 75/75. 207's tests for this screen and its tools are among them.
- `specclaw-verify size`: 0, 12 production lines (cap 400).
- `check-graph --root <repo>`: 2, one problem, the deliberate R7 fixture in `packages/testing/boundaries`. Without `--root` it finds 0 modules on this machine and says ok, so that result means nothing here.
- `specclaw-preset-check .`: 1, 5,131 repo-wide (5,128 at 207), 16 in the touched files: comments and file length, the repo's own style.
- `specclaw-quality-scan . --gate`: 2, because lizard (complexity) is not_run. Quality: 811 → 811 duplicated lines, none in the touched files.
- Not run: the production build and the e2e suite. CI must confirm them.
