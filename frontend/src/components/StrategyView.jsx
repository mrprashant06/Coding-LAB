import React, { useState } from "react";
import { IconAlertCircle, IconCheckCircle, IconClock, IconShield, IconZap } from "./Icons";

export default function StrategyView() {
  const [rule, setRule] = useState("1,0.3333");
  const [elim, setElim] = useState(2);

  const [pos, neg] = rule.split(",").map(Number);
  const p = 1 / (4 - elim);
  const ev = p * pos - (1 - p) * neg;
  const favorable = ev > 0.001;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Weak Topics &amp; Exam Strategy</h1>
          <p>Mathematical EV calculator, two-pass CBT pacing playbooks, and common technical traps.</p>
        </div>
      </div>

      <div className="strategy-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Negative-Marking &amp; EV Calculator</h3>
          </div>
          <div className="panel-body">
            <p style={{ fontSize: 12.8, color: "var(--text-secondary)", margin: "0 0 12px" }}>
              Calculate the exact expected value of guessing versus skipping under real exam marking schemes.
            </p>
            <div className="ev-box">
              <div className="form-grid">
                <label className="field">
                  Marking Rule
                  <select value={rule} onChange={(e) => setRule(e.target.value)}>
                    <option value="1,0.25">+1 / −0.25 (TCS / Bank / SSC)</option>
                    <option value="1,0.3333">+1 / −0.33 (GATE 1-Mark)</option>
                    <option value="2,0.6667">+2 / −0.67 (GATE 2-Mark)</option>
                    <option value="1,0">+1 / 0 (Infosys / Wipro)</option>
                  </select>
                </label>
                <label className="field">
                  Options Eliminated
                  <select value={elim} onChange={(e) => setElim(Number(e.target.value))}>
                    <option value="0">0 eliminated (4 left — blind guess)</option>
                    <option value="1">1 eliminated (3 left)</option>
                    <option value="2">2 eliminated (2 left — 50/50)</option>
                    <option value="3">3 eliminated (1 left — certain)</option>
                  </select>
                </label>
              </div>
              <div
                className="ev-verdict"
                style={{
                  background: favorable ? "var(--success-soft)" : "var(--error-soft)",
                  border: `1px solid ${favorable ? "var(--success-border)" : "var(--error-border)"}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700, fontSize: 13 }}>
                  {favorable ? (
                    <IconCheckCircle size={16} style={{ color: "var(--success)" }} />
                  ) : (
                    <IconAlertCircle size={16} style={{ color: "var(--error)" }} />
                  )}
                  <span className="tabular">
                    {`Win Prob: ${(p * 100).toFixed(1)}% · EV: ${ev >= 0 ? "+" : ""}${ev.toFixed(3)} marks`}
                  </span>
                </div>
                <div style={{ marginTop: 4, fontSize: 12.4, color: "var(--text-main)" }}>
                  {favorable
                    ? "Mathematically favorable — an educated attempt beats skipping over time."
                    : "Zero or negative EV — skip and invest time in higher-confidence questions."}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>
              <IconClock size={15} style={{ color: "var(--cyan)" }} /> The Two-Pass Exam Strategy
            </h3>
          </div>
          <div className="panel-body">
            <div className="timeline-list">
              <div className="timeline-step">
                <span className="pill pill-blue">Pass 1 · 60%</span>
                <div style={{ fontSize: 12.8 }}>
                  Sweep all questions rapidly. Lock every confident answer in <strong>≤ 45 seconds</strong>. Flag stubborn items as <em>Marked for Review</em> and move on immediately.
                </div>
              </div>
              <div className="timeline-step">
                <span className="pill pill-violet">Pass 2 · 30%</span>
                <div style={{ fontSize: 12.8 }}>
                  Filter your palette to <strong>Marked / Pending</strong>. Solve medium calculation and code-trace problems calmly now that easy marks are secured.
                </div>
              </div>
              <div className="timeline-step">
                <span className="pill pill-green">Final · 10%</span>
                <div style={{ fontSize: 12.8 }}>
                  In no-negative exams (Infosys / Wipro / TCS NQT), never leave blanks. Double-check trap keywords like <code>NOT</code>, <code>NULL</code>, and unit conversions.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>
              <IconZap size={15} style={{ color: "var(--warning)" }} /> Time-Budget Blueprints
            </h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Exam Format</th><th>Target Pace</th><th>Skip Threshold</th></tr>
              </thead>
              <tbody>
                <tr><td><strong>100 Q · 100 Min</strong></td><td>~50s avg/Q + 15m review</td><td>60 sec</td></tr>
                <tr><td><strong>50 Q · 50 Min</strong></td><td>~48s avg/Q + 10m review</td><td>55 sec</td></tr>
                <tr><td><strong>GATE CS (65 Q · 90m)</strong></td><td>1M: 50s · 2M: 110s</td><td>120 sec</td></tr>
                <tr><td><strong>Infosys / Wipro</strong></td><td>No negative → answer 100%</td><td>70 sec</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>
              <IconShield size={15} style={{ color: "var(--primary)" }} /> Exam Trap Checklist
            </h3>
          </div>
          <div className="panel-body">
            <ul className="trap-list">
              <li><strong>SQL:</strong> <code>NOT IN</code> with NULL yields 0 rows; <code>COUNT(*)</code> counts NULL-padded LEFT JOIN rows; <code>WHERE</code> right-table filters convert LEFT JOIN to INNER JOIN.</li>
              <li><strong>Core Java:</strong> <code>Integer</code> cache covers <code>−128..127</code>; fields hide at compile time while instance methods override dynamically; <code>finally</code> overrides <code>return</code>.</li>
              <li><strong>Spring / JPA:</strong> <code>@Transactional</code> skips checked exceptions unless <code>rollbackFor</code> is set and ignores <code>this.</code> self-invocation; lazy loops cause N+1 queries.</li>
              <li><strong>JS / TS:</strong> Event loop priority: Sync → Microtasks → Macrotasks; <code>var</code> loop closure logs <code>3 3 3</code>; <code>strictNullChecks</code> catches nullable dereferences; <code>unknown</code> requires narrowing.</li>
              <li><strong>Aptitude:</strong> Verify denominator base in % change, convert km/h ↔ m/s via <code>× 5/18</code>, and compute &ldquo;at least one&rdquo; as <code>1 − P(none)</code>.</li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
