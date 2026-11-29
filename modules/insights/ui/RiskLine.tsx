import { PinButton } from "@amax/ui";
import type { ReactNode } from "react";
import type { InsightRef } from "../contracts";
import { insightPin } from "../pins";
import { AskButton } from "./AskButton";

export const meter = (n: number) => (n >= 60 ? "var(--coral)" : n >= 25 ? "var(--amber)" : "var(--mint)");
export const Trend = ({ t }: { t: unknown }) => (t === "worse" ? <span className="down">↓ worse</span> : t === "better" ? <span className="up">↑ better</span> : <span className="flat">steady</span>);

type Line = { r: InsightRef; tone: string; sub: ReactNode; mid: ReactNode; big: number; label: string; button: string; prompt: string };

export function RiskLine({ r, tone, sub, mid, big, label, button, prompt }: Line) {
  return (
    <article className="story pinnable" data-risk={r.title} style={{ ["--tone" as string]: tone }}>
      <div className="story-open">
        <span className="story-name"><b>{r.title}</b><small>{sub}</small></span>
        <span className="story-mid">{mid}</span>
        <span className="story-pct"><b>{big}%</b><small>{label}</small></span>
      </div>
      <span className="story-act"><AskButton label={button} name={`${button}: ${r.title}`} prompt={prompt} pin={insightPin(r)} className="btn sm" /><PinButton pin={insightPin(r)} /></span>
    </article>
  );
}
