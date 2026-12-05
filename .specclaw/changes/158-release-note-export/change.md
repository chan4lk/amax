# Export a release note as Word, for PROD and UAT

**Change:** 158-release-note-export · **Created:** 2026-12-03 · **Review:** change

## Problem

The PFR "Amax Overview Page Improvements" (v0.1, 2 Dec 2026) asks for SCRUM-13 (FR-5.2, 5.3): export a release note
for a completed release. Today the release note is written by hand into the company's Word template.

The PROD and UAT templates were shared on 3 December: `ProjectName_PROD Release Note_V1.0.docx` and
`ProjectName_UAT Release Note_V1.0.docx`. amax already holds most of what they ask for:

- the project and version;
- the dates and who deployed;
- the proposals included.

## Mock Delta

What changes on screen, and where to see it: [`158-release-note-export`](../../mock/index.html#158-release-note-export)

A release's page gets an "Export release note" control with two downloads, PROD and UAT, each a Word file filled from
the release. In chat, "Give me the release note for FLT v1.8.0" returns the same content and the download link.

## Acceptance Criteria

1. **AC-1** One release-note template, for PROD and UAT, is kept in the repo at
   `modules/delivery/templates/release-note.docx`, built by `build.mjs`. It has the shared templates' cover, document
   control and six sections, with placeholder tags for the data, and no vendor branding. (Amended at verify, at the
   user's request: the shared templates carried BISTEC's logos, contacts and SharePoint parts.)
2. **AC-2** `GET /api/delivery/releases/:id/note?env=prod|uat` returns a `.docx` download named
   `<Project>_<PROD|UAT> Release Note_<version>.docx`.
   - It requires a signed-in viewer who can read the release, with the same check as `get_release`; anyone else gets
     403 or 404, and the response doesn't reveal whether the release exists.
   - An unknown `env` gets 400.
3. **AC-3** The file is filled from amax's data:
   - **Cover:** project name, version, and date. For PROD the date is the release's `completed_day`; for UAT it is the
     latest UAT deployment's date.
   - **Document control:** prepared by (the viewer) and the date.
   - **Scope:** the release's proposals (key, title, phase).
   - **Deployment:** environment, date and who deployed, from the release's deployments for that environment.
   - **Data amax doesn't hold** (environment URLs, issue type and priority, known issues): the field is left blank
     for the author to complete (B2).
   - Text is escaped, so a proposal title can't break the document or inject tags.
4. **AC-4** PROD export is offered only for a Prod release with `status = completed` (FR-5.2; "Prod" added at the final review: a Dev or UAT release completes in its own environment). UAT export is offered for a
   release that has at least one UAT deployment (Q7 default). Otherwise the route answers 409 with the reason, and
   the page shows the control disabled with that reason.
5. **AC-5** A new MCP read tool, `get_release_note` (releaseId or project key and version, plus env), returns the
   filled fields as structured data and the download path.
   - A pin of a note keeps its release and env (amended at the final review: the tool has no pin spec, so a saved pin is
     read again with every argument; the release itself pins through `get_release`).
   - It uses the same permission check as the route, so chat and the page give the same answer (AGENTS.md rule 3).
6. **AC-6** Each export writes an audit line, `delivery.release.note.exported`, with the release, the env and the
   viewer (AGENTS.md rule 4).
7. **AC-7** On a release's page (`/delivery/releases/:projectKey/:version`), the Deployments area has an "Export
   release note" control with PROD and UAT choices. It is keyboard-operable and labelled for screen readers. It is a
   download (a read), not a write, so it doesn't go through chat.
8. **AC-8** The dependencies `docxtemplater` and `pizzip` are added to `@amax/delivery` only, and `pnpm check:graph`
   stays green.
9. **AC-9** Unit tests fill both templates from a fixture release and assert the tags were replaced, nothing is left
   as `{…}`, blanks stay blank, and a title containing `{` `}` `<` `&` comes out as literal text. An e2e test
   downloads the PROD note for a completed fixture release and checks the filename and content type.
10. **AC-10** The mock gets a `158-release-note-export` section showing the control and the chat answer, with
    fictional data. The deployed mock copy stays balanced.

Out of scope: listing completed releases on the Overview with an Export action. That is SCRUM-12's Overall summary,
which links to this route later. Also out of scope: uploading templates per workspace (Q6 follow-up), and adding
environment URLs, issue type and priority, or known issues to amax's data (B2 follow-up).

Product owner to confirm before the PR:

- **Q6:** resolved by the user at verify: one plain template with no BISTEC branding, the same for every workspace.
  Per-workspace templates remain a follow-up.
- **Q7:** UAT export is offered for any release with a UAT deployment.

## Tasks

- [x] `T1` — Export control on the release page: "Export release note" with PROD and UAT downloads in the Deployments card head, disabled with its reason (aria-describedby) when not offered, keyboard-operable (AC-7)
  Files: modules/delivery/ui/ReleaseNoteExport.tsx, modules/delivery/ui/ReleasePage.tsx, modules/delivery/ui/delivery.css
- [x] `T2` — Tagged templates: copy the two shared templates into the module and replace sample text with docxtemplater tags (cover, document control, scope loop, deployment, blank fields left untagged); add docxtemplater and pizzip to @amax/delivery only (AC-1, AC-8)
  Files: modules/delivery/templates/release-note.docx, modules/delivery/templates/build.mjs, modules/delivery/package.json, pnpm-lock.yaml
- [x] `T3` — Release note data and file: releaseNote(v, {releaseId | projectKey+version, env}) reads through getRelease's permission check, enforces the offer rules (PROD needs completed, UAT needs a UAT deployment, otherwise a refusal with the reason), builds the fields, and renders the .docx with escaped text; exportedNote service via defineService writes the delivery.release.note.exported audit line (AC-3, AC-4, AC-6)
  Files: modules/delivery/server/release-note.ts, modules/delivery/server/release-note-file.ts, modules/delivery/module.ts, packages/core/src/module.ts, packages/core/src/index.ts
  Depends: T2
- [x] `T4` — get_release_note MCP read tool, pinned to the release, returning the fields and the download path (AC-5)
  Files: modules/delivery/mcp.ts
  Depends: T3
- [x] `T5` — Download route GET /api/delivery/releases/[id]/note?env=prod|uat: signed-in viewer, 404 for unreadable or missing, 400 for a bad env, 409 with the reason when not offered, attachment filename `<Project>_<PROD|UAT> Release Note_<version>.docx`, no-store (AC-2, AC-4)
  Files: apps/web/app/api/delivery/releases/[id]/note/route.ts
  Depends: T3
- [x] `T6` — Tests: unit tests fill both templates from a fixture release (tags replaced, no `{…}` left, blanks stay blank, `{ } < &` in a title stay literal, offer rules, audit line); e2e downloads the PROD note for a completed fixture release and checks filename and content type (AC-9)
  Files: modules/delivery/tests/release-note-158.test.ts, apps/web/tests/e2e/release-note.spec.ts, apps/web/playwright.config.ts, apps/web/playwright.auth.config.ts
  Depends: T4, T5
- [x] `T7` — Mock: confirm the 158 section and its deployed copy match (AC-10)
  Files: .specclaw/mock/index.html, apps/mock/public/mock/index.html

No new tables or personal-data columns. The audit line goes through defineService, so it isn't a direct write.

Build notes:

- The web app reaches modules only through its generated registry, so the route needed a way in. The module contract gains `files` (packages/core/src/module.ts): a module names the files it serves, and each returns the file or a refusal (`not_found`, `invalid`, `conflict`). The route maps those to 404, 400 and 409. The export service sits in `release-note-file.ts`, not `services.ts`.
- The PROD and UAT templates differ only in their title. The tags are the same in both:
  - cover: `{date}`, `{project}`, `{version}`;
  - document control: `{preparedBy}`, `{preparedOn}`;
  - revision row: `{version}`, `{date}`;
  - Version Nos: one row per deployment, from the `{#deployments}` loop;
  - Feature Releases: one row per proposal, from the `{#features}` loop.
- The author's name and the old title were cleared from the templates' document properties. The URLs, Resolved Issues and Known Issues tables, and Patch Notes are left blank (B2).
- Review round 1 changed the design:
  - The route reads a core-declared slot (`RELEASE_NOTE_SLOT`, as 108/112 do) instead of a new manifest field.
  - The templates ship in the bundle as `templates/release-note-templates.ts`, generated by `templates/embed.mjs`. A test checks it matches the .docx files.
  - BISTEC's footer, contacts and links are blanked; the product owner chose this for Q6. The cover layout and logos stay (superseded after round 4: one plain template, below).
  - Days follow Delivery's clock pin and the project's zone (the completion zone once a release is completed).
  - PROD and UAT use release tracking's `categoriesOf`.
  - The download links' names start with their visible label (WCAG 2.5.3).
- UI pass on the branch (requested by the user):
  - The release page shows a disabled export's reason on its own left-aligned line under the head, as in the mock.
  - On the Overview, Agent activity's running badge sits at the right of its head, like Hours logged's controls.
  - The Hours logged tooltip breaks before the series list, or fits its box, instead of spilling past it (157 follow-up).
  - The 157 mock's tooltip shows the words the code renders (157 follow-up).
- Review round 3:
  - Each Overview card's pin comes right after its h2 again, a direct child of `.card-head`, so hovering the card shows it. The running badge and the panel filters follow it at the right. `overview-card-pins-157.test.ts` covers this.
  - `noteDays` finds the project by the release's id, and a missing row reads as no note, not a 500.
  - The open minor about 157's mock and components changing in 158 commits stays in follow-ups: the user asked for this UI pass, and 158's final pass covers those commits.
- Review round 4: the note's environments now come through the release's id too, in the same read as its days (`noteContext`). A key renamed between the reads can't empty them. `release-note-days-158.test.ts` covers an unchanged key, a renamed key and a missing release.
- Dev server: after round 1 moved the download behind a core slot, a dev server started before that kept its old slot table. The route answered 404, and the browser saved `note.txt`. Restarting the dev server fixed it. A build or start always reads the current manifests.
- Template, at the user's request after round 4: the two shared templates are gone. In their place is one plain template,
  `release-note.docx`, built from readable WordprocessingML by `templates/build.mjs`, with no logos, images, vendor text,
  custom XML or web extensions. It has a cover (`{noteTitle}`: "Production Release Note" or "UAT Release Note"), document
  control, a release table and the six sections. The footer names the note and counts pages. The table of contents is
  dropped: a TOC field makes Word ask to update fields on every open. The bundle shrank from ~1.6 MB to ~6 KB.
- Final review (pass 5):
  - `get_release_note` has no pin spec now. A note is the release plus env, and chat moves a spec'd pin onto the record's
    id alone, which dropped env. A pin of a note is read again with every argument it was saved with
    (`packages/chat/tests/pin-args-158.test.ts`).
  - A PROD note needs a Prod release. A Dev or UAT release completes in its own environment, so it no longer gets a
    PROD note. Its refusal names its category. The AC-4 table gains completed Dev and UAT rows.
- Review config: `review.skip_paths` names the generated templates file. Its ~1.6 MB of base64 put round 2 over the model's prompt limit (not run).

## Verify

**Verdict:** PASS
Review: CLEAN — 6 rounds, final pass 45a885a922, models opus/opus; last round 0/0/1 b/M/m; fix proof not proven: no review.test_command configured, so no test could prove the fix (`base_branch` 46e358b0, 157's commit, for the runs; config restored after). Round 2 did not run: the ~1.6 MB generated templates file put the prompt over the model's limit, so `review.skip_paths` now names it. Passes that ran: 5 (1, 3, 4, 5 final, 6 final), the cap. The last pass's minor (157's mock tooltip and 158's reason line edited during the build, the mock matched to the code) is in follow-ups: the user asked for the UI pass that made it, and this final pass covers those commits.

- AC-1: pass (amended at verify). `templates/release-note.docx` is built by `templates/build.mjs`: a cover, document control, a release table and the six sections, with docxtemplater tags. `release-note-days-158.test.ts` checks the bundled bytes equal the .docx, with no vendor text, no non-schema links, and no `word/media`, `customXml` or web-extension parts. A rendered sample (PDF via LibreOffice) shows the layout with no logos or vendor text.
- AC-2: pass. `release-note-158.test.ts`: the filename `<Project>_<PROD|UAT> Release Note_<version>.docx` and the DOCX content type. A release the viewer can't read, a missing id and a malformed id are each `not_found` (404). A bad or missing env is `invalid` (400). The e2e downloads it through the route.
- AC-3: pass. The fill test, for both envs: project, version, preparer and the note's title; the deployments rows ("Deployed to … on … by …"); the URL line left blank. `release-note-days-158.test.ts`: in Kiritimati and Pago Pago, "prepared on" and the deployment day follow Delivery's clock and the entity zone. A key renamed between reads still finds the environments and days. The environment rule is release tracking's `categoriesOf`.
- AC-4: pass. The offer table runs the tool and the download for 10 cases: completed Prod release, no UAT deployment, UAT only, a voided UAT deployment, completed Dev and UAT releases (PROD refused with their category). Each agrees, with 409 and the reason when refused. The page shows the disabled control and its reason (shots).
- AC-5: pass (amended at the final review). `get_release_note` returns the fields and the download path, through `checkReleaseRef` and the same read as the route. `packages/chat/tests/pin-args-158.test.ts`: a pin on a tool with no spec keeps all its arguments.
- AC-6: pass. The audit test finds the `delivery.release.note.exported` row with the release, `after.env` and the viewer.
- AC-7: pass. The page markup test: a labelled group, a disabled button with `aria-describedby` to its reason, and a download link whose name keeps its visible label. The e2e finds the links by role and name. Shots: `app-completed-light.png`, `app-completed-dark.png`, `app-in-progress.png`.
- AC-8: pass. `docxtemplater` and `pizzip` are in `@amax/delivery` only. `pnpm lint` exits 0, graph check ok. The module standard is ok (23 modules).
- AC-9: pass (one template now fills both envs). The fill test asserts tags replaced, no `{…}` left, blanks blank, and the title `Tags {x} {#a} <b> & "q"` kept as escaped text. The e2e downloads a completed release's PROD note: filename, content type and the `PK` signature.
- AC-10: pass. The 158 section is in the mock (`shots/mock.png`), and `cmp` reports the two mock copies identical.

Commands (exit codes):

- Delivery `release-note-158` and `release-note-days-158` (Postgres): 0 (27/27).
- Chat `pin-args-158`: 0 (3/3). Web `overview-*-157` tests: 0 (21/21).
- `npx tsc --noEmit` in delivery, web and chat: 0. `pnpm lint`: 0.
- `node scripts/check-module-standard.mjs --root .`: ok (23 modules).
- `npx playwright test` on `release-note.spec.ts` against the dev server at :3000: 0 (1 passed).
- `specclaw-verify size` (base 46e358b0): 0, 372 production lines (over half the cap).
- `specclaw-preset-check .`: 1. Repo-wide comment and file-length rules (4687 and 144); in 158's files only those, as across the repo.
- `specclaw-quality-scan . --gate`: 2. The complexity tool (lizard) did not run; 872 duplicated lines repo-wide, none in 158's files.
- Not run: the full `turbo run test`. On this host it has known host-only failures, so CI is the faithful full run.

Screenshots: `shots/app-completed-light.png`, `shots/app-completed-dark.png`, `shots/app-in-progress.png`, `shots/mock.png`. The page matches the mock.

Before the PR: the product owner confirms Q7 (UAT offered on any UAT deployment). Q6 was settled at verify by the user.

Quality: 872 → 872 duplicated lines (no duplicate involves a 158 file, so there was nothing to refactor).
