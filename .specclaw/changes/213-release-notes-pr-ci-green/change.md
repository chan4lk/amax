# The 205–212 PR's CI green: the review cover column has its retention reason, and the deployed mock matches the spec mock

**Change:** 213-release-notes-pr-ci-green · **Created:** 2026-12-29 · **Review:** change

## Problem

Checked before its PR, the 205–212 stack fails two of CI's checks. **Module standard** (also run by `ac7-config.test.ts`):
209 added `delivery.proposal.review_covered_by`, and no retention entry names it. On Windows the script checks 0 modules
unless it gets `--root .`, which hid it. **`mock-balanced-116.test.ts`:** 211 and 212 added their sections to the spec
mock but not to its deployed copy. That
test also takes about 9 s alone on Windows against a 5 s limit, because it splits the whole mock again for every tag to
get a line number. Both changes are past their final review passes, so the fixes go in their own change
(as 113, 114, 154 and 165 did).

## Mock Delta

What changes on screen, and where to see it: [`213-release-notes-pr-ci-green`](../../mock/index.html#213-release-notes-pr-ci-green)

No screen change. The deployed mock gains the 211, 212 and 213 sections.

## Acceptance Criteria

1. **AC-1** `delivery.proposal`'s retention entry lists `review_covered_by` in `keep`, with why: it names a change, not a
   person. `node scripts/check-module-standard.mjs --root .` reports no problem. No other retention rule changes.
2. **AC-2** `apps/mock/public/mock/index.html` is identical to `.specclaw/mock/index.html`, and `mock-balanced-116.test.ts`
   passes.
3. **AC-3** The balance check works out a line number only for a tag it reports. It finds the same tags and lines as
   before, and finishes well inside the 5 s limit.

## Tasks

- [x] `T1` — The deployed mock is the spec mock again (AC-2)
  Files: .specclaw/mock/index.html, apps/mock/public/mock/index.html
- [x] `T2` — `delivery.proposal`'s retention entry keeps `review_covered_by`, with why (AC-1)
  Files: modules/delivery/module.ts
- [x] `T3` — The balance check counts lines only for the tags it reports (AC-3)
  Files: packages/testing/tests/mock-balanced-116.test.ts

## Verify

**Verdict:** PASS

- AC-1: pass — `node scripts/check-module-standard.mjs --root .` → `ok (23 modules)`; it named `review_covered_by` before.
  Only the `keep` list of `delivery.proposal`'s entry changed. `delivery.test.ts` and `sync-push.test.ts` 30/30,
  compliance `registers.test.ts` 5/5 (Postgres 16).
- AC-2: pass — `cmp` finds the two mock files identical; `mock-balanced-116.test.ts` 4/4.
- AC-3: pass — the balance check takes 18 ms (about 9 s before, limit 5 s). Its table case still reports `div@1`.
- `pnpm lint` → 0; `pnpm build` → 0. `ac7-config.test.ts`: only its three symlink cases fail here (EPERM, Windows only).
- `specclaw-preset-check .` → 1: comment violations across the repo, as recorded for 210; 213 adds no comment.
- Not run here: the signed-in e2e and the Linux-only cases. CI runs them.
- No screenshots: no screen change.
- Review: CLEAN — 2 rounds, final pass 8bf459b174, models opus/opus; last round 0/0/0 b/M/m. One pre-existing minor (the
  module standard's default root on Windows) is in `follow-ups.md`.
- `specclaw-verify size` → 1: it counts the whole stack from the fork's old `origin/main` (32,629 lines). 213's own
  commit changes one production line, three test lines and the mock copy.
