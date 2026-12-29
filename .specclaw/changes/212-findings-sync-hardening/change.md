# Review findings sync: the rest of 209's and 211's follow-ups

**Change:** 212-findings-sync-hardening · **Created:** 2026-12-17 · **Review:** change

## Problem

The review loops of 209 and 211 left open follow-ups that are still true in the code. One is a security issue: `close_finding` and `reopen_finding` tell whether a finding ref exists on a project the person can't act on. The others make the sync's output wrong. CI drops skip warnings that only a findings batch reports. A change whose review scope moved, with no finding changed, is counted as "findings". A findings batch writes the whole record again and lists unchanged changes a second time on the Repo sync card. The self-sync counts findings as `updated`, unlike the push. And one change with more than 1 MB of findings goes out over the limit the split exists for. 211's pre-existing major (duplicate numbers in a findings batch) was checked and is a false positive, so it is not here.

## Mock Delta

What changes on screen, and where to see it: [`212-findings-sync-hardening`](../../mock/index.html#212-findings-sync-hardening)

- **Repo sync card:** a split push's findings batch is one row that says only "findings on N changes", not "0 created · 0 updated · 2 unchanged".
- **CI log:** a skip only the findings batch reports is warned; a change too large to send has a note.
- **Chat:** asking to close a finding on a project you don't manage gets the same answer as a finding that doesn't exist.

## Acceptance Criteria

1. **AC-1** `close_finding` and `reopen_finding` give the same refusal, word for word, for a finding ref that doesn't exist and for one on a project whose releases the person can't manage. A test runs both through the propose step and the tool.
2. **AC-2** A push counts a change under `findings` only when its findings moved: one added, one whose state, severity, text or rounds changed, the first sync of its review, or a new round count. A change whose only review difference is its scope or covered-by counts as `updated`. The self-sync gets the same `findings` count by the same rule, apart from `updated`. One table test runs each case through the push and the self-sync.
3. **AC-3** `sync_specclaw` takes `reviewOnly` (default false). The plugin and CI send their findings batches with it. Such a push stores only each change's review, through the same checks for duplicate numbers, unreadable records, a branch's key and an older commit, and never writes the proposal itself. It counts only `findings`, and its Repo sync row and `get_sync_push` say only "findings on N changes".
4. **AC-4** CI warns every skip a findings batch reports that the first batch didn't, once each.
5. **AC-5** A change whose findings alone are over 1 MB is sent without them. A note names it ("<dir>: review findings too large to send, so amax keeps the ones it has"), and no request is over 1 MB.
6. **AC-6** The delivery README says a finding's ref follows its proposal's key, so a rekey changes it, and audit rows keep the finding's id. SKILL.md says a change with findings sends its whole review, scope included, only in its findings batch, with `reviewOnly`.

## Tasks

- [x] `T1` — Repo sync card: a row with only findings (nothing created, updated, unchanged or withdrawn) says only "findings on N changes" (AC-3)
  Files: modules/delivery/ui/RepoSyncCard.tsx
- [x] `T2` — One refusal, word for word, for a finding ref that doesn't exist and for one on a project the person can't manage, in the propose step and the service (AC-1)
  Files: modules/delivery/server/finding-state.ts, modules/delivery/tests/finding-refusal-212.test.ts
- [x] `T3` — Findings counted only when a finding moved; a scope or covered-by move alone counts as updated; the self-sync's `SyncResult` gets `findings` by the same rule (AC-2)
  Files: modules/delivery/server/findings-sync.ts, modules/delivery/server/push.ts, modules/delivery/sync/import.ts, modules/delivery/tests/findings-count-212.test.ts
- [x] `T4` — `sync_specclaw` `reviewOnly`: the same skip checks, then only the review is stored, never the proposal, no withdrawal or hours, only `findings` counted; the plugin and CI send findings batches with it (AC-3)
  Files: modules/delivery/server/push.ts, modules/delivery/mcp.ts, scripts/specclaw-sync-ci.mjs, plugins/amax/skills/sync-specclaw/SKILL.md, modules/delivery/tests/findings-count-212.test.ts
  Depends: T3
- [x] `T5` — CI warns a skip only a findings batch reports, once; `splitPush` leaves out a change's findings over 1 MB with a note, shown by the plugin and CI (AC-4, AC-5)
  Files: scripts/specclaw-sync-ci.mjs, modules/delivery/sync/push-batches.ts, plugins/amax/scripts/src/read-specclaw.ts, plugins/amax/scripts/read-specclaw.mjs, packages/testing/tests/specclaw-sync-ci.test.ts
  Depends: T4
- [x] `T6` — Docs and the review loop at verify: the README on refs and a rekey, SKILL.md on findings batches; fix what the rounds find, with a test for each (all ACs)
  Files: modules/delivery/README.md, plugins/amax/skills/sync-specclaw/SKILL.md, modules/delivery/, scripts/, plugins/amax/
  Depends: T1, T2, T3, T4, T5

## Verify

**Verdict:** PASS

- AC-1: pass — `finding-refusal-212.test.ts`: kasun gets the same words for F99 (no such finding) and F1 (a project whose releases they can't manage), through the propose step and the run. This is for consistency, not security: delivery read access is scoped only by legal entity and department, so `get_finding` already shows findings, as the README says.
- AC-2: pass — `findings-count-212.test.ts` runs one table through the push and the self-sync, each on its own DB. The rows: a finding moved; only the scope moved (`updated`); a phase change plus a finding; nothing; a new change with findings; a new change whose review found nothing; a new change with no findings sent. `findings-batch-212.test.ts` also counts a split push's scope-only move once, as `updated`. The round 1 and round 2 variants fail on the code before each fix.
- AC-3: pass — `findings-batch-212.test.ts`: a `reviewOnly` push stores only the review, and its Repo sync row reads "findings on N changes". A preview's findings batch now gives the same counts and skips as the apply for:
  - a change not in the repo;
  - a withdrawn proposal;
  - a proposal from another source;
  - a hand-made proposal with no source;
  - a new change already released, pushed from a branch.

  The last two rows (round 3) fail on c9018d96. The batch's skips (a shared number, an unreadable record, a branch's key conflict) don't set "needs you". `specclaw-sync-ci.test.ts`: CI and the plugin send their findings batches with `reviewOnly: true`.
- AC-4: pass — `specclaw-sync-ci.test.ts` 209 split test: CI warns once about the "FLT-103: key held by 103-other" skip, which only the findings batch reports.
- AC-5: pass — `push-batches-212.test.ts`: with max 4000, a change whose findings alone are too large goes without them, with the note, and no batch is over the limit.
- AC-6: pass — the delivery README covers refs following the key, audit rows keeping the finding id, the counting rule, `reviewOnly`, oversized findings, and AC-1 being consistency. SKILL.md covers findings batches with `reviewOnly`, and records that keep scope and covered-by.

Commands:
- `vitest` modules/delivery: 1075/1077. Both failures are known on Windows: the `releases.test.ts` path separators, and the `create-project-surfaces` timeout under load, which passes alone.
- `vitest` packages/testing specclaw-sync-ci: 13/13.
- `tsc --noEmit`: modules/delivery 0, apps/web 0.
- `node scripts/check-graph.mjs`: only the deliberate R7 fixture.
- `specclaw-preset-check .`: 5154 repo-wide (5145 before). The 9 new ones are `// 212 …` change-reference comments in existing files that already use that style. None are in this change's new files.
- `specclaw-quality-scan . --gate`: exit 2, lizard not_run; jscpd 824 duplicated lines.
- `specclaw-verify size`: 156 production lines against e6038620 (cap 400).
- Screenshots: none. The only screen change is the Repo sync card's row text for a findings batch ("findings on N changes"). The mock section shows the CLI output, which matches.

Review: CLEAN — 9 rounds, final pass 5f29e0be35, models opus/opus; last round 0/0/0 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix
- 4 counted passes (cap 5). Rounds 2, 5, 6, 7 and 8 were not_run. The done-guard hook fired inside the reviewer session for 209 and 211, which changed in 2bb79b22 after `e6038620`, and its reply replaced the findings JSON. The final pass ran with base `2bb79b22`, 212's propose commit, which has no code, so it still covers all of 212's code.
- Round 1 (5d561a25): 0/3/1. Findings: the self-sync missed a new change's findings; a split push didn't count a scope-only move; a preview's findings batch counted 0 for new changes; findings-batch skips set "needs you". Fixed in b7f5d182.
- Round 3 (b7f5d182): 0/2/1. Findings: the preview kept its own copy of the first-sync rule; only the named cases were tested. Fixed in c9018d96 with one `changeOf` rule and variant tests.
- Round 4 (c9018d96): 0/1/0. Finding: the preview's create check didn't match the main batch for a hand-made proposal with no source, or for a released new change on a branch. Fixed in 5f29e0be: the preview runs the main batch's own path.
- Round 9, final pass: clean in both the review and design passes. Two minors from not-run round 7's review pass are in `follow-ups.md`.

Quality: 824 → 824 duplicated lines (lizard not_run)
