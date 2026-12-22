"use client";

import type { ReactNode } from "react";
import { MascotWave } from "@amax/ui";
import type { PageInfo } from "../../lib/page-context";
import { useGreeting } from "./use-greeting";

export function welcomeText(page: PageInfo | null) {
  if (!page) return { assistant: "amax", intro: "Ask me anything.", placeholder: "Ask amax anything…" };
  const w = page.welcome;
  return {
    assistant: w?.assistant ?? `${page.page} assistant`,
    intro: w?.intro ?? `Ask me anything about ${page.page}.`,
    placeholder: `Ask amax anything about ${w?.subject ?? page.page}…`,
  };
}

export function Welcome({ page, name, open, chips }: { page: PageInfo | null; name?: string; open: boolean; chips: ReactNode }) {
  const t = welcomeText(page);
  const g = useGreeting(open, name);
  return (
    <section className="c-welcome" aria-live="off" aria-label="Welcome">
      <div className="cw-hero">
        <span className="cw-pill"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3" /></svg>{t.assistant}</span>
        <span className="cw-robot"><MascotWave /></span>
        <div className="cw-hello">{g && <><h2 className="cw-greet">{g.text}{g.emoji && <span aria-hidden="true"> {g.emoji}</span>}</h2><p className="cw-sub">{g.sub}</p></>}</div>
        <p className="cw-intro">{t.intro}</p>
      </div>
      {chips && <><p className="cw-try">Try asking me…</p>{chips}</>}
    </section>
  );
}
