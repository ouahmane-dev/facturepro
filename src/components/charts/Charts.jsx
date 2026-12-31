export const PALETTE = ['#0E9F6E', '#2563EB', '#D9A441', '#7C3AED', '#0D9488', '#DC2626', '#94A3B8'];

export const compactNumber = (v) =>
  new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(v || 0);

const niceMax = (v) => {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const d = v / p;
  const m = d <= 1 ? 1 : d <= 2 ? 2 : d <= 2.5 ? 2.5 : d <= 5 ? 5 : 10;
  return m * p;
};

export function ChartLegend({ series }) {
  return (
    <div className="legend">
      {series.map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label}</span>)}
    </div>
  );
}

export function BarSeries({ labels, series, height = 210, formatValue = (v) => v }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  return (
    <div className="rchart-bars" style={{ height }}>
      {labels.map((l, i) => (
        <div key={`${l}-${i}`} className="rchart-col"
          title={`${l} — ${series.map((s) => `${s.label} : ${formatValue(s.values[i] || 0)}`).join(' · ')}`}>
          <div className="rchart-group">
            {series.map((s) => (
              <div key={s.label} className="rchart-bar"
                style={{ height: `${((s.values[i] || 0) / max) * 100}%`, background: s.color }} />
            ))}
          </div>
          <span className="rchart-label">{l}</span>
        </div>
      ))}
    </div>
  );
}

export function AreaLine({ labels, series, height = 240, formatValue = (v) => v }) {
  const W = 640, H = height, padL = 48, padR = 14, padT = 16, padB = 28;
  const iw = W - padL - padR, ih = H - padT - padB;
  const n = Math.max(1, labels.length);
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const x = (i) => padL + (n <= 1 ? iw / 2 : (i * iw) / (n - 1));
  const y = (v) => padT + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => max * t);
  const step = Math.max(1, Math.ceil(n / 8));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="rchart-area" role="img" aria-label="Graphique d'évolution">
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} className="rchart-grid" />
          <text x={padL - 6} y={y(t) + 3} textAnchor="end" className="rchart-axis">{compactNumber(t)}</text>
        </g>
      ))}
      {series.map((s) => {
        const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
        return (
          <g key={s.label}>
            <polygon points={`${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}`} fill={s.color} opacity="0.10" />
            <polyline points={pts} fill="none" stroke={s.color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r="2" fill="#fff" stroke={s.color} strokeWidth="2">
                <title>{`${labels[i]} — ${s.label} : ${formatValue(v)}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
      {labels.map((l, i) => (i % step === 0 || i === n - 1 ? (
        <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="rchart-axis">{l}</text>
      ) : null))}
    </svg>
  );
}

export function DonutChart({ data, centerValue, centerLabel, formatValue = (v) => v }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 15.9155;
  let acc = 0;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 42 42" className="donut">
        <circle cx="21" cy="21" r={R} fill="none" stroke="var(--line)" strokeWidth="5" />
        {total > 0 && data.map((d, i) => {
          const pct = (d.value / total) * 100;
          const el = pct > 0 ? (
            <circle key={i} cx="21" cy="21" r={R} fill="none" stroke={d.color} strokeWidth="5"
              strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={25 - acc} className="donut-seg">
              <title>{`${d.label} : ${formatValue(d.value)} (${Math.round(pct)} %)`}</title>
            </circle>
          ) : null;
          acc += pct;
          return el;
        })}
        <text x="21" y="20" textAnchor="middle" className="donut-num">{centerValue}</text>
        <text x="21" y="26" textAnchor="middle" className="donut-cap">{centerLabel}</text>
      </svg>
      <ul className="donut-legend">
        {data.map((d, i) => (
          <li key={i}>
            <i style={{ background: d.color }} />{d.label}
            <strong>{formatValue(d.value)}</strong>
            <span className="donut-pct">{total > 0 ? Math.round((d.value / total) * 100) : 0} %</span>
          </li>
        ))}
        {data.length === 0 && <li className="muted">Aucune donnée.</li>}
      </ul>
    </div>
  );
}

export function HBarList({ items, formatValue = (v) => v }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="hbar-list">
      {items.map((it, i) => (
        <div key={`${it.label}-${i}`} className="hbar-row" title={`${it.label} : ${formatValue(it.value)}`}>
          <span className="hbar-label"><i style={{ background: it.color || PALETTE[i % PALETTE.length] }} />{it.label}</span>
          <div className="hbar-track">
            <div className="hbar-fill" style={{ width: `${(it.value / max) * 100}%`, background: it.color || PALETTE[i % PALETTE.length] }} />
          </div>
          <span className="hbar-value mono">{formatValue(it.value)}</span>
        </div>
      ))}
      {items.length === 0 && <p className="muted">Aucune donnée sur ce périmètre.</p>}
    </div>
  );
}