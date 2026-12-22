import type { ReactNode } from "react";
import { Mascot } from "@amax/ui";

export function AskBubble({ step, children }: { step?: string; children: ReactNode }) {
  return (
    <div className="cs-am">
      <span className="cs-av" aria-hidden="true"><Mascot /></span>
      <div className="cs-bub">{step && <span className="cs-step">{step}</span>}{children}</div>
    </div>
  );
}

export function AnswerBubble({ label, value }: { label: string; value: string }) {
  return <p className="cs-me"><span className="cs-sr">{label}: </span>{value}</p>;
}
