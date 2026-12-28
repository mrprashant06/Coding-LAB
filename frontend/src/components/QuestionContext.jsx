import React from "react";

export default function QuestionContext({ context }) {
  if (!context) return null;

  if (context.type === "passage") {
    return (
      <div className="q-context">
        <div className="q-context-title">{context.title}</div>
        <div>{context.text}</div>
      </div>
    );
  }

  if (context.type === "table") {
    return (
      <div className="q-context">
        <div className="q-context-title">{context.title}</div>
        <div className="di-table-wrap">
          <table className="di-table">
            <thead>
              <tr>
                {context.headers.map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {context.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, ci) => (
                    <td key={ci}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {context.note && (
          <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-secondary)" }}>
            {context.note}
          </div>
        )}
      </div>
    );
  }

  if (context.type === "bar") {
    const W = 440;
    const H = 180;
    const padL = 36;
    const padB = 26;
    const padT = 16;
    const padR = 12;
    const maxVal = Math.max(...context.series.flatMap((s) => s.values)) * 1.15;
    const chartW = W - padL - padR;
    const chartH = H - padT - padB;
    const groupW = chartW / context.labels.length;
    const barW = Math.min(18, (groupW - 14) / context.series.length);

    return (
      <div className="q-context">
        <div className="q-context-title">{context.title}</div>
        <div className="di-chart-wrap">
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 440, color: "var(--text-main)" }}>
            {[0, 1, 2, 3, 4].map((i) => {
              const val = Math.round((maxVal * i) / 4);
              const y = padT + chartH - (chartH * i) / 4;
              return (
                <g key={i}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="currentColor" strokeOpacity="0.1" />
                  <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="9.5" fill="currentColor" opacity="0.6">
                    {val}
                  </text>
                </g>
              );
            })}
            {context.labels.map((lbl, gi) => {
              const startX = padL + gi * groupW + (groupW - barW * context.series.length - 4) / 2;
              return (
                <g key={lbl}>
                  {context.series.map((s, si) => {
                    const v = s.values[gi];
                    const bh = (v / maxVal) * chartH;
                    const x = startX + si * (barW + 2);
                    const y = padT + chartH - bh;
                    return (
                      <rect key={s.name} x={x} y={y} width={barW} height={bh} rx="3" fill={s.color}>
                        <title>{`${lbl} ${s.name}: ${v}`}</title>
                      </rect>
                    );
                  })}
                  <text
                    x={padL + gi * groupW + groupW / 2}
                    y={H - 8}
                    textAnchor="middle"
                    fontSize="10.5"
                    fill="currentColor"
                    opacity="0.85"
                  >
                    {lbl}
                  </text>
                </g>
              );
            })}
          </svg>
          <div>
            <div style={{ marginBottom: 8 }}>
              {context.series.map((s) => (
                <span
                  key={s.name}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, marginRight: 12 }}
                >
                  <span style={{ width: 10, height: 10, borderRadius: 3, background: s.color, display: "inline-block" }} />
                  {s.name}
                </span>
              ))}
            </div>
            <div className="di-table-wrap">
              <table className="di-table" style={{ fontSize: 12 }}>
                <thead>
                  <tr>
                    {context.headers.map((h, i) => (
                      <th key={i}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {context.rows.map((r, ri) => (
                    <tr key={ri}>
                      {r.map((c, ci) => (
                        <td key={ci}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (context.type === "pie") {
    const size = 160;
    const cx = size / 2;
    const cy = size / 2;
    const r = 66;
    let angle = -Math.PI / 2;
    const paths = context.slices.map((s) => {
      const sliceAng = (s.pct / 100) * Math.PI * 2;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      angle += sliceAng;
      const x2 = cx + r * Math.cos(angle);
      const y2 = cy + r * Math.sin(angle);
      const large = sliceAng > Math.PI ? 1 : 0;
      const d = `M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${large},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`;
      return (
        <path key={s.label} d={d} fill={s.color} stroke="var(--bg-elevated)" strokeWidth="2">
          <title>{`${s.label}: ${s.pct}%`}</title>
        </path>
      );
    });

    return (
      <div className="q-context">
        <div className="q-context-title">{context.title}</div>
        <div className="di-chart-wrap">
          <svg viewBox={`0 0 ${size} ${size}`} style={{ width: 156, height: 156, flexShrink: 0 }}>
            {paths}
          </svg>
          <div style={{ minWidth: 220 }}>
            {context.slices.map((s) => (
              <div
                key={s.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                  fontSize: 12.5,
                  marginBottom: 4,
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 3, background: s.color, display: "inline-block" }} />
                  {s.label}
                </span>
                <strong className="tabular">{s.pct}%</strong>
              </div>
            ))}
            <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-secondary)" }}>
              Total Budget: <strong>{context.total} {context.unit}</strong> (100% = 360°)
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
