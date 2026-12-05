import { provided, RELEASE_NOTE_SLOT, type ReleaseNote } from "@amax/core/server";
import { getDb } from "../../../../../../lib/server";
import { installed } from "../../../../../../lib/registry";
import { getViewer } from "../../../../../../lib/viewer";

export const dynamic = "force-dynamic";

const STATUS = { not_found: 404, invalid: 400, conflict: 409 } as const;
const text = (status: number, body: string) => new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
const ascii = (name: string) => name.replace(/[^\x20-\x7e]|["\\]/g, "_");
// RFC 5987 ext-value: encodeURIComponent leaves ' ( ) * ! as they are, and they aren't attr-chars.
const extValue = (name: string) => encodeURIComponent(name).replace(/['()*!]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// 158 AC-2: a release's PROD or UAT note as a Word download, for a signed-in viewer who can read the release. The module
// that fills the core-declared slot builds it (the app names no module). A release the viewer can't read answers 404,
// like a missing one; an unknown env 400; a note that isn't offered yet 409 with the reason.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const file: ReleaseNote | undefined = installed.length ? provided<ReleaseNote>(RELEASE_NOTE_SLOT)[0] : undefined;
  const viewer = file && getDb() ? await getViewer() : null;
  if (!viewer || !file) return text(404, "Not found");
  const out = await file(viewer as never, { id: (await params).id, env: new URL(req.url).searchParams.get("env") ?? undefined });
  if ("refused" in out) return text(STATUS[out.refused], out.reason);
  return new Response(new Uint8Array(out.body), { headers: { "content-type": out.contentType, "cache-control": "no-store",
    "content-disposition": `attachment; filename="${ascii(out.filename)}"; filename*=UTF-8''${extValue(out.filename)}` } });
}
