import { PinButton, type PinRef } from "@amax/ui";
import { proposalHref } from "../contracts";
import { proposalPin } from "../pins";
import type { NoteScope } from "../server/release-note";
import { AskButton } from "./AskButton";

// 205 AC-3, AC-4: what the release note's data can't be trusted for, shown first (rule 6). Both are reads.
export function NoteDataNotices({ scope }: { scope: NoteScope }) {
  if (!scope.synced) return <p className="rel-voided" role="note">No development records are synced for this project. Its release notes list only proposals added by hand.</p>;
  if (!scope.staleSync) return null;
  return <p className="rel-voided" role="status">Synced before the last deployment: the latest sync was {scope.lastSync}. Release notes may miss recent changes.</p>;
}

type Props = { scope: NoteScope; name: string; pin: PinRef; releasePin: PinRef; canEdit: boolean };

/** AC-2: the project's verified proposals in no release, each pinned. They are never in the note; chat moves them. */
export function UnattributedCard({ scope, name, pin, releasePin, canEdit }: Props) {
  const rows = scope.unattributed;
  if (!rows.length) return null;
  return (
    <div className="card pinnable" style={{ marginBottom: 28 }}>
      <div className="card-head"><h2>Verified, not in any release</h2><span className="chip">{rows.length}</span><PinButton inline pin={pin} /></div>
      <p className="muted rel-note">These proposals are verified but sit in no release, so they aren&apos;t in this release&apos;s note.</p>
      <ul className="rel-props" aria-label="Verified proposals in no release">
        {rows.map((p) => <li key={p.key} className="pinnable"><a href={proposalHref(p.key)}><b>{p.key}</b><span>{p.title}</span></a><PinButton pin={proposalPin(p)} /></li>)}
      </ul>
      {canEdit && <div className="actions"><AskButton spark label="Ask amax to add them to a release" pin={releasePin}
        prompt={`Add ${rows.map((p) => p.key).join(", ")} to a release of ${name}`} /></div>}
    </div>
  );
}
