import React, { useState } from "react";
import CodeBlock from "./CodeBlock";
import QuestionContext from "./QuestionContext";
import { BarChartSvg } from "./Charts";
import {
  IconArrowLeft,
  IconBookmark,
  IconCheckCircle,
  IconClock,
  IconPrinter,
  IconRotateCcw,
  IconX,
  IconZap,
} from "./Icons";
import { LETTERS, diffClass, fmtDurationWords, renderRichText, subjectPillClass } from "../utils/format";

export default function ResultsView({ results, onReattemptWrong, onToggleBookmark, onBackLobby }) {
  const [filter, setFilter] = useState("all");
  const att = results.attempt;
  const pct = att.max_score > 0 ? Math.max(0, Math.min(100, Math.round((att.score / att.max_score) * 100))) : 0;

  // Actual negative marking loss computed directly from graded attempt review rows
  const negLoss = Number(
    results.review
      .reduce((sum, q) => (q.marks_awarded < 0 ? sum + Math.abs(q.marks_awarded) : sum), 0)
      .toFixed(2)
  );

  const radius = 44;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (pct / 100) * circ;
  const gaugeColor = pct >= 75 ? "var(--success)" : pct >= 45 ? "var(--warning)" : "var(--error)";

  const filtered = results.review.filter((item) => {
    if (filter === "wrong") return item.selected_option !== null && item.is_correct === false;
    if (filter === "skipped") return item.selected_option === null;
    if (filter === "correct") return item.is_correct === true;
    if (filter === "marked") return item.marked_for_review;
    return true;
  });

  const scrollToReview = () => {
    document.getElementById("detailed-review")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div>
      <div className="score-hero">
        <div className="gauge-wrap" aria-label={`Score percentage ${pct}%`}>
          <svg className="gauge-svg" viewBox="0 0 108 108">
            <circle cx="54" cy="54" r={radius} fill="none" stroke="var(--bg-elevated)" strokeWidth="9" />
            <circle
              cx="54"
              cy="54"
              r={radius}
              fill="none"
              stroke={gaugeColor}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="gauge-label">
            <span className="gauge-pct">{`${pct}%`}</span>
            <span className="gauge-cap">Score</span>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)", marginBottom: 3 }}>
            © codingLAB · CBT Performance Report
          </div>
          <h2 style={{ margin: "0 0 6px", fontSize: 19, letterSpacing: "-0.02em" }}>
            {`${att.preset_name} — Scorecard`}
          </h2>
          <div style={{ color: "var(--text-secondary)", fontSize: 13.2 }} className="tabular">
            Score: <strong style={{ color: "var(--text-main)" }}>{`${att.score} / ${att.max_score}`}</strong>
            {" · "}Accuracy: <strong style={{ color: "var(--fg-green)" }}>{`${att.accuracy}%`}</strong>
            {" · "}Time: <strong style={{ color: "var(--text-main)" }}>{fmtDurationWords(att.time_taken_seconds)}</strong>
          </div>
          <div className="score-summary-pills">
            <span className="pill pill-green">{`${att.correct_count} Correct`}</span>
            <span className="pill pill-red">{`${att.wrong_count} Wrong`}</span>
            <span className="pill pill-neutral">{`${att.unanswered_count} Unanswered`}</span>
            {negLoss > 0 && <span className="pill pill-amber">{`−${negLoss} Negative Loss`}</span>}
          </div>
        </div>

        <div className="score-actions">
          {att.wrong_count + att.unanswered_count > 0 && (
            <button className="btn btn-primary btn-sm" type="button" onClick={() => onReattemptWrong(att.id)}>
              <IconRotateCcw size={13} /> Reattempt Wrong
            </button>
          )}
          <button className="btn btn-sm" type="button" onClick={scrollToReview}>
            Review Answers
          </button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => window.print()}>
            <IconPrinter size={13} /> Print Report
          </button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={onBackLobby}>
            <IconArrowLeft size={13} /> Back to Dashboard
          </button>
        </div>
      </div>

      <div className="analytics-split">
        <div className="panel">
          <div className="panel-head">
            <h3>Subject-Wise Performance</h3>
          </div>
          <div className="panel-body">
            <BarChartSvg items={results.subject_breakdown} labelKey="subject" valKey="accuracy" suffix="%" />
          </div>
          <div className="table-wrap" style={{ borderTop: "1px solid var(--border-subtle)" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Subject</th><th>Right</th><th>Wrong</th><th>Skip</th><th>Acc</th><th>Score</th><th>Avg Time</th>
                </tr>
              </thead>
              <tbody>
                {results.subject_breakdown.map((s) => (
                  <tr key={s.subject}>
                    <td><strong>{s.subject}</strong></td>
                    <td style={{ color: "var(--fg-green)" }}>{s.correct}</td>
                    <td style={{ color: "var(--fg-red)" }}>{s.wrong}</td>
                    <td>{s.unanswered}</td>
                    <td><strong>{`${s.accuracy}%`}</strong></td>
                    <td>{`${s.score}/${s.max_score}`}</td>
                    <td>{`${s.avg_time_seconds}s`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3>Coaching Insights &amp; Weak Topics</h3>
          </div>
          <div className="panel-body">
            <div className="insight-list">
              {results.insights.map((ins, i) => (
                <div key={i} className="insight-item">{ins}</div>
              ))}
            </div>
            <h4 style={{ margin: "16px 0 8px", fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Weak Topics to Prioritize
            </h4>
            {results.weak_topics.length ? (
              results.weak_topics.map((w) => (
                <div key={`${w.subject}-${w.topic}`} className="weak-row">
                  <div>
                    <strong>{w.topic}</strong>{" "}
                    <span style={{ color: "var(--text-muted)", fontSize: 12 }}>({w.subject})</span>
                  </div>
                  <span className={`pill ${w.accuracy < 40 ? "pill-red" : "pill-amber"}`}>
                    {`${w.accuracy}% (${w.correct}/${w.correct + w.wrong})`}
                  </span>
                </div>
              ))
            ) : (
              <div style={{ color: "var(--fg-green)", fontWeight: 600, fontSize: 12.8 }}>
                No weak topics under 75% accuracy in this attempt.
              </div>
            )}
          </div>
        </div>
      </div>

      <div id="detailed-review" className="group-label" style={{ marginTop: 18 }}>
        <span>{`Answer Review (${filtered.length} shown)`}</span>
        <div className="filter-row">
          {["all", "wrong", "skipped", "correct", "marked"].map((f) => (
            <button
              key={f}
              type="button"
              className={`btn btn-sm ${filter === f ? "btn-primary" : "btn-ghost"}`}
              style={{ height: 24, padding: "0 8px", fontSize: 11 }}
              onClick={() => setFilter(f)}
            >
              {f.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {filtered.length ? (
        filtered.map((q) => {
          const cls = q.selected_option === null ? "is-skipped" : q.is_correct ? "is-correct" : "is-wrong";
          const statusTxt = q.selected_option === null ? "SKIPPED" : q.is_correct ? "CORRECT" : "WRONG";
          const statusPill = q.selected_option === null ? "pill-neutral" : q.is_correct ? "pill-green" : "pill-red";
          return (
            <article key={q.id} className={`review-card ${cls}`}>
              <div className="q-header" style={{ paddingBottom: 8 }}>
                <div className="q-badges">
                  <span className={`pill ${statusPill}`}>
                    {`${statusTxt} (${q.marks_awarded >= 0 ? "+" : ""}${q.marks_awarded})`}
                  </span>
                  <span className={`pill ${subjectPillClass(q.subject)}`}>{q.subject}</span>
                  <span className="pill pill-neutral">{q.topic}</span>
                  <span className={`pill ${diffClass(q.difficulty)}`}>{q.difficulty}</span>
                  <span className="marks-badge">
                    <IconClock size={11} style={{ marginRight: 3, verticalAlign: -1 }} />
                    {`${q.time_spent_seconds}s`}
                  </span>
                </div>
                <button
                  className={`bookmark-toggle ${q.bookmarked ? "saved" : ""}`}
                  type="button"
                  onClick={() => onToggleBookmark(q.id)}
                >
                  <IconBookmark size={13} filled={q.bookmarked} />
                  {q.bookmarked ? "Saved" : "Save"}
                </button>
              </div>
              <QuestionContext context={q.context} />
              <div className="q-prompt" style={{ fontSize: 14.6 }}>{renderRichText(q.prompt)}</div>
              <CodeBlock code={q.code} lang={q.code_lang} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 7, fontSize: 12.8 }}>
                {q.options.map((opt, idx) => {
                  const L = LETTERS[idx];
                  const isAns = L === q.answer;
                  const isSel = L === q.selected_option;
                  const bg = isAns ? "var(--success-soft)" : isSel ? "var(--error-soft)" : "var(--bg-elevated)";
                  const bd = isAns ? "var(--success)" : isSel ? "var(--error)" : "var(--border)";
                  return (
                    <div
                      key={L}
                      style={{
                        display: "flex",
                        gap: 7,
                        alignItems: "flex-start",
                        padding: "8px 10px",
                        borderRadius: "var(--r-sm)",
                        border: `1px solid ${bd}`,
                        background: bg,
                      }}
                    >
                      <strong>{`${L}.`}</strong>
                      <span style={{ flex: 1 }}>{renderRichText(opt)}</span>
                      {isAns && <IconCheckCircle size={14} style={{ color: "var(--success)", flexShrink: 0, marginTop: 2 }} />}
                      {isSel && !isAns && <IconX size={14} style={{ color: "var(--error)", flexShrink: 0, marginTop: 2 }} />}
                    </div>
                  );
                })}
              </div>
              <div className={`feedback-box ${q.is_correct ? "ok" : q.selected_option === null ? "" : "bad"}`}>
                <strong>Explanation: </strong>
                {renderRichText(q.explanation)}
                {q.exam_tip && (
                  <div className="tip-strip">
                    <IconZap size={13} style={{ color: "var(--warning)", flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>Exam Tip: </strong>
                      {renderRichText(q.exam_tip)}
                    </div>
                  </div>
                )}
              </div>
            </article>
          );
        })
      ) : (
        <div className="panel empty-state">
          <h3>No questions match this filter</h3>
          <p>Switch filter tabs above to inspect other questions from this attempt.</p>
        </div>
      )}
    </div>
  );
}
