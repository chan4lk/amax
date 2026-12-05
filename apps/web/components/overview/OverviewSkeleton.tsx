// 157 AC-2 (SCRUM-7): the Overview's loading state, shaped like its tickets and panels, while the blocks load.
export function OverviewSkeleton() {
  return (
    <div className="overview-cols overview-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="sr">Loading the overview…</span>
      <div className="stack" aria-hidden="true">
        <div className="tickets overview-tickets" data-count={2}><div className="skel ticket-skel" /><div className="skel ticket-skel" /></div>
        <div className="card"><div className="skel line-skel" /><div className="skel chart-skel" /></div>
        <div className="card"><div className="skel line-skel" /><div className="skel row-skel" /><div className="skel row-skel" /></div>
      </div>
      <aside className="stack" aria-hidden="true"><div className="card"><div className="skel line-skel" /><div className="skel donut-skel" /></div></aside>
    </div>
  );
}
