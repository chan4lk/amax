import type { ReactNode } from "react";
import { MascotWave } from "@amax/ui";

type Props = { title: string; name?: string; line: string; children?: ReactNode };

export function DoneCard({ title, name, line, children }: Props) {
  return (
    <div className="cs-done">
      <span className="cs-done-bot" aria-hidden="true"><MascotWave /></span>
      <h3 className="cs-done-title">{title} <span className="cs-ck" aria-hidden="true">✓</span></h3>
      {name && <p className="cs-done-who">{name}</p>}
      <p className="cs-done-line">{line}</p>
      {children && <div className="cs-done-acts">{children}</div>}
    </div>
  );
}
