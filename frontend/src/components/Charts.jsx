import React, { useState } from "react";
import { IconBarChart } from "./Icons";

export function BarChartSvg({ items, labelKey, valKey, suffix = "%" }) {
  const [hovered, setHovered] = useState(null);
  if (!items || !items.length) {
    return (
      <div className="empty-state" style={{ padding: "22px 12px" }}>
        <IconBarChart size={20} />
        <p>Submit an attempt to populate subject performance bars.</p>
      </div>
    );
  }

  const W = 540;
  const rowH = 34;
  const H = items.length * rowH + 10;

  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", minWidth: 300, color: "var(--text-main)" }}>
        {items.map((it, i) => {
          const val = Math.max(0, Math.min(100, Number(it[valKey] || 0)));
          const y = i * rowH + 7;
          const color = val >= 75 ? "#3FB950" : val >= 50 ? "#D29922" : val > 0 ? "#F85149" : "var(--border-strong)";
          const active = hovered?.label === it[labelKey];
          return (
            <g
              key={it[labelKey]}
              style={{ opacity: hovered && !active ? 0.6 : 1, transition: "opacity 0.12s" }}
              onMouseEnter={() => setHovered({ label: it[labelKey], val, correct: it.correct, wrong: it.wrong, avg: it.avg_time_seconds })}
              onMouseLeave={() => setHovered(null)}
            >
              <text x="4" y={y + 15} fontSize="12" fill="currentColor" fontWeight="600">
                {it[labelKey]}
              </text>
              <rect x="132" y={y + 4} width="340" height="14" rx="3" fill="currentColor" fillOpacity="0.08" />
              <rect
                x="132"
                y={y + 4}
                width={val > 0 ? Math.max(4, (340 * val) / 100) : 0}
                height="14"
                rx="3"
                fill={color}
              />
              <text x="482" y={y + 15} fontSize="11.5" fill="currentColor" fontWeight="700" style={{ fontVariantNumeric: "tabular-nums" }}>
                {`${val}${suffix}`}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="chart-tooltip">
        {hovered
          ? `${hovered.label}: ${hovered.val}${suffix} accuracy${hovered.correct != null ? ` · ${hovered.correct} right / ${hovered.wrong} wrong` : ""}${hovered.avg ? ` · avg ${hovered.avg}s/Q` : ""}`
          : "Hover any bar for detailed accuracy breakdown."}
      </div>
    </div>
  );
}

export function TrendChartSvg({ trend }) {
  const [hovered, setHovered] = useState(null);
  if (!trend || !trend.length) {
    return (
      <div className="empty-state" style={{ padding: "26px 12px" }}>
        <IconBarChart size={20} />
        <p>Complete your first mock test to see your live score trend.</p>
      </div>
    );
  }

  const W = 540;
  const H = 190;
  const padL = 40;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const cw = W - padL - padR;
  const ch = H - padT - padB;
  const pts = trend.map((t, i) => {
    const x = trend.length === 1 ? padL + cw / 2 : padL + (cw * i) / (trend.length - 1);
    const y = padT + ch - (Math.max(0, Math.min(100, t.pct)) / 100) * ch;
    return { x, y, ...t };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath = pts.length > 1
    ? `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${padT + ch} L${pts[0].x.toFixed(1)},${padT + ch} Z`
    : "";

  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", minWidth: 300, color: "var(--text-main)" }}>
        {[0, 25, 50, 75, 100].map((v) => {
          const y = padT + ch - (v / 100) * ch;
          return (
            <g key={v}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="currentColor" strokeOpacity="0.1" />
              <text x={padL - 8} y={y + 4} fontSize="10.5" textAnchor="end" fill="currentColor" opacity="0.55">
                {`${v}%`}
              </text>
            </g>
          );
        })}
        {areaPath && <path d={areaPath} fill="#5B8CFF" fillOpacity="0.08" />}
        {pts.length > 1 && (
          <path d={linePath} fill="none" stroke="#5B8CFF" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        )}
        {pts.map((p) => {
          const isHot = hovered?.id === p.id;
          return (
            <g
              key={p.id}
              style={{ cursor: "pointer" }}
              onMouseEnter={() => setHovered(p)}
              onMouseLeave={() => setHovered(null)}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={isHot ? 6 : 4}
                fill={isHot ? "#38BDF8" : "#5B8CFF"}
                stroke="var(--bg-panel)"
                strokeWidth="2"
              />
              <text x={p.x} y={H - 10} fontSize="10.2" textAnchor="middle" fill="currentColor" opacity="0.65">
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="chart-tooltip">
        {hovered
          ? `${hovered.label} ${hovered.preset_name} — Score: ${hovered.pct}% · Accuracy: ${hovered.accuracy}%`
          : "Hover any point on the chart to inspect attempt details."}
      </div>
    </div>
  );
}
