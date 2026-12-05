import { NOTE_ENVS, NOTE_LABEL, releaseNoteHref, type NoteEnv } from "../server/release-note";

// 158 AC-7: the release note downloads, PROD and UAT. A download is a read, so it's a plain link, not a chat write.
// One that isn't offered yet stays visible, disabled, with its reason on its own line under the head, as in the mock,
// and read out with the button (aria-describedby).
export function ReleaseNoteExport({ releaseId, refusals }: { releaseId: string; refusals: Record<NoteEnv, string | null> }) {
  const reasons = NOTE_ENVS.filter((env) => refusals[env]);
  return (
    <>
      <div className="actions rel-export" role="group" aria-label="Export release note">
        <span className="muted" aria-hidden="true">Export release note</span>
        {NOTE_ENVS.map((env) => {
          const why = refusals[env];
          const label = `${NOTE_LABEL[env]} .docx`;
          if (why) return <button key={env} className="btn sm" type="button" disabled aria-describedby={`rel-note-why-${env}`}>{label}</button>;
          // WCAG 2.5.3: the accessible name starts with the visible label; the rest is read out, not shown.
          return <a key={env} className="btn sm" href={releaseNoteHref(releaseId, env)} download>{label}<span className="sr"> release note download</span></a>;
        })}
      </div>
      {reasons.length > 0 && <p className="muted rel-why">{reasons.map((env) => <span key={env} id={`rel-note-why-${env}`}>{refusals[env]}</span>)}</p>}
    </>
  );
}
