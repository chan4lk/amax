type Series = { name: string; data: number[] };

const tidy = (v: number) => Math.round(v * 10) / 10;

/** The words a week's point shows and reads out (157 AC-7): its total, then each series. */
export const pointText = (label: string, series: Series[], i: number) =>
  `${label}: ${tidy(series.reduce((t, s) => t + (s.data[i] ?? 0), 0))} h (${series.map((s) => `${s.name} ${s.data[i] ?? 0} h`).join(", ")})`;

// The tooltip's box holds its words (157 follow-up): too wide for the plot, it breaks before the series list, and a line
// still too wide is fitted to the box rather than spilling past it.
const CHAR = 6.6;
export function tipBox(text: string, max: number) {
  const fits = (t: string) => t.length * CHAR + 20 <= max;
  const at = text.indexOf(" (");
  const lines = fits(text) || at < 0 ? [text] : [text.slice(0, at), text.slice(at + 1)];
  return { lines, width: Math.min(max, Math.max(...lines.map((l) => l.length * CHAR + 20))), height: 12 + lines.length * 18 };
}

type Props = { labels: string[]; series: Series[]; x: (i: number) => number; y: (v: number) => number; top: number; bottom: number; left: number; right: number };

// 157 AC-7 (SCRUM-9): one focusable point per week. Hover or keyboard focus shows the week's total in a tooltip; CSS
// alone shows it, so it works without client code, and screen readers get the same words from aria-label.
export function ChartPoints({ labels, series, x, y, top, bottom, left, right }: Props) {
  const step = labels.length > 1 ? (right - left) / (labels.length - 1) : right - left;
  return (
    <g className="pts">
      {labels.map((l, i) => {
        const text = pointText(l, series, i);
        const peak = y(Math.max(0, ...series.map((s) => s.data[i] ?? 0)));
        const box = tipBox(text, right - left);
        const w = box.width;
        const tx = Math.min(Math.max(x(i) - w / 2, left), right - w);
        const ty = peak - box.height - 14 < top ? peak + 14 : peak - box.height - 14;
        return (
          <g key={l} className="pt" tabIndex={0} role="img" aria-label={text}>
            <rect className="hit" x={x(i) - step / 2} y={top} width={step} height={bottom - top} />
            <circle className="dot" cx={x(i)} cy={peak} r={6} />
            <g className="tip" aria-hidden="true"><rect x={tx} y={ty} width={w} height={box.height} rx={6} />
              {box.lines.map((line, n) => <text key={n} x={tx + 10} y={ty + 19 + n * 18} {...(line.length * CHAR + 20 > w ? { textLength: w - 20, lengthAdjust: "spacingAndGlyphs" } : {})}>{line}</text>)}</g>
          </g>
        );
      })}
    </g>
  );
}
