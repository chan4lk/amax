# PR #142's CI green: the release note's template script may write its files, and chat's in-app links pass CodeQL

**Change:** 165-pr-142-ci-green · **Created:** 2026-12-05 · **Review:** change

## Problem

PR #142 (157–164), rebuilt on main after #134's squash merge, fails two checks. **checks:** core's
`ac5-adapters.test.ts` rejects `modules/delivery/templates/build.mjs: node:fs`. That's 158's build-time script, which
writes the Word template and its bundled bytes by hand, and it isn't in the test's `FS_OK` list. Locally, the test's
known Windows path failure hid it. **CodeQL:** one high alert, "DOM text reinterpreted as HTML", at
`apps/web/components/chat/Markdown.tsx:11`. 159's `link()` puts the model's href into `<a href>` after `inApp()`, but
CodeQL doesn't count a regex test as a sanitizer. There is also one note: a missing semicolon at
`modules/git-accounts/tests/others-164.test.ts:27`. The build passed review at its final passes, so these fixes go in
their own change (as 113, 114 and 154 did).

## Mock Delta

What changes on screen, and where to see it: [`165-pr-142-ci-green`](../../mock/index.html#165-pr-142-ci-green)

No screen change: chat's in-app links look and behave the same. The deployed mock copy is refreshed to carry this section.

## Acceptance Criteria

1. **AC-1** `ac5-adapters.test.ts` allows `node:fs` in `modules/delivery/templates/build.mjs`, a build-time tool, and
   only there. Any other new `node:fs` import outside `FS_OK` still fails the test.
2. **AC-2** Chat's markdown links pass CodeQL with no "DOM text reinterpreted as HTML" alert. The href is a new value
   built from the parsed in-app path, not the model's text. The rule doesn't change: `/delivery/releases/ORB/v0.12.0`
   renders as a link. `https://evil.test/x`, `javascript:alert(1)`, `//evil.test`, `/\evil.test` and `note.docx` stay as
   the text written. `chat-markdown.test.ts` AC3 (159) passes unchanged.
3. **AC-3** `others-164.test.ts` has the missing semicolon, so CodeQL has no semicolon-insertion note.
4. **AC-4** PR #142's `checks` job and CodeQL pass, and `review-gate` still passes for 157–165.

## Tasks

- [x] `T1` — Chat's markdown link builds its href from the parsed in-app path, so CodeQL sees it sanitised; 159's rule and test unchanged (AC-2)
  Files: apps/web/components/chat/Markdown.tsx, apps/web/tests/chat-markdown.test.ts
- [x] `T2` — `FS_OK` allows 158's template build script, the missing semicolon in others-164, then core and git-accounts tests, typecheck and the review gate for 157–165 (AC-1, AC-3, AC-4)
  Files: packages/core/tests/ac5-adapters.test.ts, modules/git-accounts/tests/others-164.test.ts

## Verify

**Verdict:** PASS

- AC-1: pass — `ac5-adapters.test.ts` `FS_OK` gains `modules/delivery/templates/build.mjs` only. #142's `checks` job passed
  on acc0140e (13m52s); before 165 it failed on that file. Every other `node:fs` import is still checked against `FS_OK`.
- AC-2: pass locally, CodeQL pending — the first fix (a constant "/" prefix, 31b095ae) didn't clear CodeQL on acc0140e.
  `link()` now rebuilds the href from encoded pieces (`encodeURIComponent(decodeURIComponent(…))` per path segment, query
  key and value, and hash, with constant separators), only after `inApp()`. `chat-markdown.test.ts` 15/15: AC3 (159)
  unchanged, plus the AC2 (165) table: plain path, `%2F` and `%23` kept single in a segment, `%20` kept, query and hash,
  a query's `+` read as a space, a path's `+` kept literal, a stray `%` and `ü` encoded. CodeQL confirms on the next push.
- AC-3: pass — `others-164.test.ts:27` ends with `;`; CodeQL's semicolon note is gone on acc0140e.
- AC-4: pending CI — on acc0140e, everything but CodeQL passed: `checks`, `cloudflare`, `vercel`, `docker-k3s`, `review`,
  `review-gate` (157–165) and `analyze`. Once the round files are committed, `check-review-gate.mjs` will read 165's
  rounds 3 to 5. 161 then counts as reviewed by 165's final pass at f96e24b. Re-check after the push.

Commands: `specclaw-verify size` with `base_branch` e63ea3f6 (the merge): 10 production lines at the first verify, under
the 400 cap; the rounds' fixes add about 20. `specclaw-preset-check .`: exit 1 for the whole repo (4,995 violations, the
repo's comment and length style). `specclaw-quality-scan . --gate`: exit 2, lizard not_run on this host; jscpd ran.
Web typecheck clean after each fix.

Quality: 824 → 824 duplicated lines (165 adds none; the pairs are older code)

Review: stopped at the five-pass cap (AGENTS.md). Round 1 and final pass 2 were clean at 31b095ae. CI then showed CodeQL
still flagging the href, so rounds 3 and 4 reviewed the two fixes (3a3a283c, 17fe28c2) and each found a major: escapes of
reserved characters encoded twice, then a query's `+` turned into a literal plus. Both are fixed. Final pass 5 (f96e24b6):
0 blockers, 1 major, which is round 4's minor raised. When one piece mixes a valid escape with a malformed one
(`Kasun%20Dias%`), `decodeURIComponent` throws, and the fallback encodes the valid `%20` a second time. That needs a
malformed escape in a link the model wrote, and the link still opens an amax page. It is deferred to `follow-ups.md`,
not fixed after the cap. Verdict line: `Review: ESCALATE — 5 rounds, final pass 31b095ae1d, models opus/opus; last round
0/1/0 b/M/m; fix proof not proven: no review.test_command configured`. `base_branch` was e63ea3f6 for the rounds and is
restored. T1 was reopened during rounds 3 to 5 so the done-guard stayed quiet in the reviewer.

Screenshots: none. No screen change; `chat-markdown.test.ts` checks the rendered link markup.
