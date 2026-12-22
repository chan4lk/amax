import { PinButton } from "@amax/ui";
import { personPin } from "../pins";
import type { DirectoryRow } from "../server/queries";
import { avClass, countryName, reviewOf, statusChip, todayLabel } from "./parts";

export function Directory({ rows, total, allHref, backHref }: { rows: DirectoryRow[]; total: number; allHref?: string; backHref?: string }) {
  return (
    <div className="card flush">
      <div className="card-head">
        <h2>People management</h2>
        <div className="actions"><span className="muted" style={{ fontSize: 13 }}>{allHref ? `Latest ${rows.length} starts of ${total}` : `All ${total} people · newest first`}</span>{allHref && rows.length < total && <a className="btn" href={allHref}>See more</a>}{backHref && <a className="btn" href={backHref}>Show latest 10</a>}</div>
      </div>
      <div className="scroll-x">
        <table className="tbl">
          <caption className="sr">People management</caption>
          <thead><tr><th>Person</th><th>Role</th><th>Department</th><th>Entity</th><th>Manager</th><th>Status</th><th>Today</th><th className="num"><span className="sr">Actions</span></th></tr></thead>
          <tbody>
            {rows.map((p) => {
              const [tone, label] = statusChip(p, p.asOf);
              const now = todayLabel(p);
              const review = reviewOf(p, p.asOf);
              return (
                <tr key={p.id} className={review ? `pinnable review-${review}` : "pinnable"}>
                  <td data-label="Person"><a className="rowlink who" href={`/hr/p/${p.employeeNo}`}><span className={`av sm ${avClass(p.name)}`} aria-hidden="true">{p.initials}</span>{p.name}</a></td>
                  <td data-label="Role">{p.title}</td>
                  <td data-label="Department">{p.department ?? "–"}</td>
                  <td data-label="Entity" className="nowrap">{countryName(p.country, p.entityName)}</td>
                  <td data-label="Manager">{p.managerName ?? "–"}</td>
                  <td data-label="Status"><span className={`chip ${tone}`}>{label}</span>{review && <span className="review-flag"><span aria-hidden="true">⚠</span> {review === "due" ? "Review due" : "Review overdue"}</span>}</td>
                  <td data-label="Today" className={now === "Working" ? "muted" : undefined}>{now}</td>
                  <td data-label="" className="num"><PinButton pin={personPin(p)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
