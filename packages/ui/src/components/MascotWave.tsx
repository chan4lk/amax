export function MascotWave() {
  return (
    <svg className="mascot-wave" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="amax-mascot-wave" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--mascot-light)" }} />
          <stop offset="1" style={{ stopColor: "var(--mascot-dark)" }} />
        </linearGradient>
      </defs>
      <rect x="37" y="6" width="6" height="10" rx="3" style={{ fill: "var(--mascot-dark)" }} />
      <circle cx="40" cy="7" r="5" style={{ fill: "var(--brand-violet)" }} />
      <g className="mw-arm">
        <path d="M70 46q10-6 12-20" style={{ stroke: "var(--mascot-dark)" }} strokeWidth="6" fill="none" strokeLinecap="round" />
        <circle cx="82" cy="24" r="6" fill="url(#amax-mascot-wave)" />
      </g>
      <rect x="12" y="16" width="56" height="48" rx="24" fill="url(#amax-mascot-wave)" />
      <rect x="20" y="27" width="40" height="23" rx="11.5" style={{ fill: "var(--mascot-face)" }} opacity=".9" />
      <path d="M28 40q4-5 8 0M44 40q4-5 8 0" style={{ stroke: "var(--mascot-light)" }} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M34 56q6 4 12 0" style={{ stroke: "var(--mascot-face)" }} strokeWidth="2.6" fill="none" strokeLinecap="round" opacity=".5" />
      <rect x="26" y="68" width="28" height="18" rx="9" fill="url(#amax-mascot-wave)" opacity=".85" />
    </svg>
  );
}
