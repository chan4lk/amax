import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import { z } from "zod";
import type { Viewer } from "@amax/auth";
import { defineService, ForbiddenError, type ReleaseNoteFile } from "@amax/core/server";
import { RELEASE_NOTE_TEMPLATE } from "../templates/release-note-templates";
import { ctxFor } from "./context";
import { NoteEnv, releaseNoteOf, type NoteFields } from "./release-note";

// 158 AC-1: one template for PROD and UAT, with no vendor branding, built by templates/build.mjs. It comes from the
// bundle, not the file system, so the note renders on every host (module standard: no host APIs).
const template = () => Uint8Array.from(atob(RELEASE_NOTE_TEMPLATE), (c) => c.charCodeAt(0));
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** AC-3: the filled note. docxtemplater escapes every value as text, so a title can't break the XML or add tags. */
export async function renderNote(fields: NoteFields): Promise<Uint8Array> {
  const doc = new Docxtemplater(new PizZip(template()), { paragraphLoop: true, linebreaks: true, nullGetter: () => "" });
  doc.render(fields);
  return doc.getZip().generate({ type: "uint8array", compression: "DEFLATE" });
}

/** AC-6: an audited read. Keyless, so it never takes a write's idempotency key. 205 AC-8: it names the proposals it printed and their sync commits; 210 AC-7: and the findings. */
export const exportReleaseNote = defineService({
  name: "delivery.release.note.exported",
  action: "delivery:read",
  resource: "delivery.release",
  keyless: true,
  input: z.object({ releaseId: z.uuid(), env: NoteEnv, proposals: z.array(z.object({ id: z.string(), key: z.string(), sha: z.string().nullable() })), findings: z.array(z.string()).default([]) }),
  async run(_tx, input) {
    return { result: null, resourceId: input.releaseId, after: { env: input.env, proposals: input.proposals, findings: input.findings } };
  },
});

const notFound: ReleaseNoteFile = { refused: "not_found", reason: "Not found" };

/** AC-2: the download behind /api/delivery/releases/:id/note. A release the viewer can't read answers like a missing one. */
export async function releaseNoteFile(viewer: Viewer, args: Record<string, string | undefined>): Promise<ReleaseNoteFile> {
  const env = NoteEnv.safeParse(args.env);
  if (!env.success) return { refused: "invalid", reason: "env must be prod or uat" };
  if (!z.uuid().safeParse(args.id).success) return notFound;
  const note = await releaseNoteOf(viewer, { releaseId: args.id }, env.data).catch((e) => {
    if (e instanceof ForbiddenError) return null;
    throw e;
  });
  if (!note) return notFound;
  if (!note.fields) return { refused: "conflict", reason: note.reason ?? "This release note isn't offered." };
  const body = await renderNote(note.fields);
  await exportReleaseNote(ctxFor(viewer, "ui"), { releaseId: note.release.id, env: env.data, proposals: note.fields.sources, findings: note.fields.findings });
  return { filename: note.filename, contentType: DOCX, body };
}
