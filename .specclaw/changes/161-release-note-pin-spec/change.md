# A release note's pin names its release by id

**Change:** 161-release-note-pin-spec · **Created:** 2026-12-04 · **Review:** covered-by 162-overall-summary

## Problem

159 lets chat offer a release note's pin (`get_release_note` with `releaseId` and `env`). But `get_release_note` has no
pin spec, so the 059 rule that every pin names its record by id fails. `apps/web/tests/pin-refs.test.ts` fails at HEAD,
and CI will fail on this stack. 158 had left the spec out on purpose: a spec would move a pin made by project key and
version onto `{ releaseId }` alone, which drops `env`. Every note pin today comes from 159's `noteOffers`, which always
carries `releaseId`, and chat keeps all of a pin's arguments when its id field is already set.

## Mock Delta

No screen changes. This change gets no mock section.

## Acceptance Criteria

1. **AC-1** `get_release_note` declares a record pin spec on `releaseId`. Its label is the note's own label, for
   example "PROD release note · Orbit Notes v0.12.0", and it reads `null` when there is no release. `pin-refs.test.ts`
   passes.
2. **AC-2** A note pin saved with `releaseId` and `env` resolves again with both arguments. It is relabelled if the
   project or version was renamed, and `env` is never dropped. A pin for a release that no longer exists becomes
   "No longer available".
3. **AC-3** 159's chip still offers the same note pin, and the 158 and 159 tests that cover the note and its offers
   still pass (`release-note-offers-159`, `pin-offers-all-159`).

**Amendment (162's final review pass, 161's major):** a note pin saved by project key and version would be moved onto
`{ releaseId }` alone, dropping `env`, and `pinOf.note` passed no `createdAt`, so a release made again under the same
version wasn't caught. Fixed for every tool: a record pin spec may name inputs to `keep` (the registry checks each is
another input), chat and offers carry them over when a pin moves onto the id (`pinArgs`), and `get_release_note` keeps
`env` and gives its release's `createdAt`.

## Tasks

- [x] `T1` — `get_release_note` gets a record pin spec on `releaseId` (`pinOf.note`, labelled like the note's own pin); a saved note pin resolves again with `env` and is relabelled after a rename; a missing release reads as no longer available; `pin-refs` and the 158 and 159 note tests pass (AC-1, AC-2, AC-3)
  Files: modules/delivery/mcp.ts, modules/delivery/pins.ts, apps/web/tests/release-note-pin-161.test.ts, modules/delivery/tests/release-note-158.test.ts, packages/chat/tests/pin-args-158.test.ts, packages/core/src/module.ts, packages/mcp/src/registry.ts, packages/mcp/src/offers.ts, packages/mcp/src/index.ts, packages/chat/src/resolve.ts, modules/delivery/server/release-note.ts

## Verify

**Verdict:** PASS

- AC-1: pass — `release-note-pin-161` AC1 (`get_release_note` declares a record pin spec on `releaseId`, keeping `env`; the registry refuses a `keep` that isn't another input); `pin-refs` passes again (it failed at 4b884358).
- AC-2: pass — `release-note-pin-161` AC2: an id-keyed pin is read again with `releaseId` and `env` and relabelled after a rename; a missing release isn't relabelled; a pin by project key and version, with env prod or uat, moves onto the id keeping `env`; a release made again after the pin was saved becomes "No longer available" (final review variant tests). Chat's `pin-args-158` covers `keep` for any tool.
- AC-3: pass — `release-note-offers-159`, `pin-offers-all-159` and `release-note-158` pass (158's test now expects the spec); 158's and 159's note e2e pass.

Review: covered by 162-overall-summary's loop (`**Review:** covered-by 162-overall-summary`): CLEAN, final pass 9e8f64e238. Its final review's major (a name-keyed note pin dropped `env`; no `createdAt`) is fixed (see the amendment above).

Commands: as in 162's Verify (same commits): web vitest 498 of 498; chat 68; mcp 20; delivery note tests 38; typecheck clean in core, mcp, chat, delivery and web.

Shots: none; no screen changes (no mock section).

Quality: 872 → 872 duplicated lines (no refactor needed)
