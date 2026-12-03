# The rocket-mode page skill and how the chat uses pins and page rules

**Change:** 122-rocket-mode-chat-context · **Created:** 2026-11-16
**Review:** covered-by 124-preset-clean-up

## Problem

These five commits (2026-11-05) were made without a specclaw change, so this record covers them after the fact. They were the tooling and chat side of the "rocket mode" redesign of Reports and Allocations: a skill that says how to rebuild an amax tab, and two chat-engine rules. Their UI half is recorded under 116, 125 and 126, and was later replaced by 120 and 128.

## Mock Delta

No screen changes: the skill is a file for the coding assistant and the chat changes are in how the bot is instructed. There is no mock section.

## Acceptance Criteria

1. **AC-1** A `rocket-mode` skill (`.claude/skills/rocket-mode/SKILL.md`) says how to rebuild an amax tab so it reads top to bottom with each fact once, and that reports are documents and pins never limit the chat.
2. **AC-2** On a page that has its own bot rules, the chat adds the rocket-mode answer style: the answer first in bold, two to five short bullets, problems first, and the page's show tool called so the page shows the same thing.
3. **AC-3** A pinned item is context, never a limit: the bot uses a pin only when the question is about it, and answers a different question with its tools as if nothing were pinned.

## Tasks

- [x] `T1` — The rocket-mode skill (AC-1)
  Files: .claude/skills/rocket-mode/SKILL.md
- [x] `T2` — Rocket-mode answers and pins as context in the chat engine (AC-2, AC-3)
  Files: packages/chat/src/engine.ts, packages/chat/src/rocket.ts

## Verify

**Verdict:** PASS

- AC-1: pass — `.claude/skills/rocket-mode/SKILL.md` is in the repository and is the skill the assistant lists as rocket-mode.
- AC-2: pass — `packages/chat/src/rocket.ts` holds the answer style and `engine.ts` adds it through `withRocket` when a page has its own rules.
- AC-3: pass — the line "Pinned items are context, never a limit" is in the chat engine's instructions.

This record was written afterwards for work done on 2026-11-05 without a change, so it was checked by reading the code that is in the repository now, not by building it again. Chat tests: 11 pass and 39 are skipped because they need the database; they were not run here.


**Re-verified at HEAD (2026-12-03, commit 6a182171):** the code after this change's earlier verify was review fixes and date and time-zone test fixes. Re-run on this commit: `pnpm lint` (lint, types and the module graph check) exit 0. The full test suite and the other checks passed in CI on the same commit (all 9 checks, thevinudassanayake/amax PR #14). Each criterion above keeps the result recorded in its own earlier verify; this note does not re-check them one by one, and what was not checked before is still not checked.
