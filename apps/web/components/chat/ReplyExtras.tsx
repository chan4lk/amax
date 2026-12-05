"use client";

import type { FileOffer } from "@amax/core";
import { openChat } from "@amax/ui";
import { pinKey, type Pin } from "@amax/chat/pins";
import { inApp } from "../../lib/in-app";

/**
 * 159 AC-1, AC-4, AC-5: under an amax reply, the files its reads serve and the records they read, from the tools' results.
 * A download is a plain link to an in-app path. A pin chip adds its record to chat as a page's pin button does; one
 * already pinned isn't offered, and the chips go once the person sends the next message (`live`).
 */
export function ReplyExtras({ downloads = [], pinOffers = [], pinned, live }: { downloads?: FileOffer[]; pinOffers?: Pin[]; pinned: Pin[]; live: boolean }) {
  const files = downloads.filter((f) => inApp(f.href));
  const keys = new Set(pinned.map(pinKey));
  const chips = live ? pinOffers.filter((p) => !keys.has(pinKey(p))) : [];
  if (!files.length && !chips.length) return null;
  return (
    <>
      {files.length > 0 && (
        <p className="c-files">{files.map((f) => <a key={f.href} className="btn sm primary" href={f.href} download aria-label={f.name}>{f.label}</a>)}</p>
      )}
      {chips.length > 0 && (
        <div className="c-answers c-pins" role="group" aria-label="Suggested pins">
          {chips.map((p) => (
            <button key={pinKey(p)} type="button" className="chip" aria-label={`Pin ${p.label} to chat`} onClick={() => openChat({ pin: p })}>
              <span aria-hidden="true">+</span> Pin {p.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
