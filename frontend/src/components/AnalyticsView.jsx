import React from "react";
import { BarChartSvg, TrendChartSvg } from "./Charts";
import { IconBarChart, IconHistory, IconRotateCcw } from "./Icons";
import { fmtDurationWords } from "../utils/format";

export default function AnalyticsView({
  mode = "analytics", // "analytics" | "history"
  loading,
  analytics,
  history,
  onOpenReport,
  onReattemptWrong,
  onStartMock,
}) {
  if (loading) {
    return (
      <div className="skeleton-list">
        <div className="skeleton-row" />
        <div className="skeleton-row" />
        <div className="skeleton-row" />
      </div>
    );
  }

  const sum = analytics?.summary || {};
  const weakTopics = analytics?.weak_topics || [];

  const renderHistoryTable = () => (
    <section className="panel">
      <div className="panel-head">
        <h3>
          <IconHistory size={15} /> Attempt History
        </h3>
        <span className="pill pill-neutral tabular">{`${history.length} saved`}</span>
      </div>
      {history.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Exam</th><th>Mode</th><th>Score</th><th>Accuracy</th><th>Time</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {history.map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.preset_name}</strong>
                    <div style={{ fontSize: 11.2, color: "var(--text-muted)" }}>{a.submitted_at || ""}</div>
                  </td>
                  <td><span className="pill pill-blue">{a.mode.toUpperCase()}</span></td>
                  <td><strong>{`${a.score}/${a.max_score}`}</strong></td>
                  <td>{`${a.accuracy}%`}</td>
                  <td>{fmtDurationWords(a.time_taken_seconds)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn btn-sm" type="button" onClick={() => onOpenReport(a.id)}>
                      Report
                    </button>{" "}
                    {a.wrong_count + a.unanswered_count > 0 && (
                      <button className="btn btn-sm btn-primary" type="button" onClick={() => onReattemptWrong(a.id)}>
                        <IconRotateCcw size={12} /> Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <IconHistory size={22} />
          <h3>No completed attempts yet</h3>
          <p>Launch a mock exam or subject sprint to build your performance history and live trend analytics.</p>
          <button className="btn btn-primary btn-sm" type="button" onClick={onStartMock}>
            Start First Mock Test
          </button>
        </div>
      )}
    </section>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{mode === "history" ? "Exam Attempt History" : "My Progress & Analytics"}</h1>
          <p>Live MongoDB aggregations computed strictly from submitted CBT attempts.</p>
        </div>
      </div>

      <section className="metrics-strip" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
        <div className="metric-cell">
          <span className="metric-lbl">Lifetime Attempts</span>
          <span className="metric-val">{sum.total_attempts || 0}</span>
          <span className="metric-sub">{`${sum.questions_solved || 0} questions graded`}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-lbl">Average Accuracy</span>
          <span className="metric-val">{`${sum.overall_accuracy || 0}%`}</span>
          <span className="metric-sub">{`${sum.total_correct || 0} correct total`}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-lbl">Best Score</span>
          <span className="metric-val">{`${sum.best_score_pct || 0}%`}</span>
          <span className="metric-sub">Peak attempt score</span>
        </div>
        <div className="metric-cell">
          <span className="metric-lbl">Practice Time</span>
          <span className="metric-val">{fmtDurationWords(sum.total_time_seconds || 0)}</span>
          <span className="metric-sub">Recorded across exams</span>
        </div>
      </section>

      {mode === "history" ? (
        renderHistoryTable()
      ) : (
        <>
          <div className="analytics-split">
            <section className="panel">
              <div className="panel-head">
                <h3>Score Trend</h3>
                <span className="pill pill-cyan">Last 12 Attempts</span>
              </div>
              <div className="panel-body">
                <TrendChartSvg trend={analytics?.trend || []} />
              </div>
            </section>
            <section className="panel">
              <div className="panel-head">
                <h3>Subject Mastery</h3>
                <span className="pill pill-blue">MongoDB Aggregation</span>
              </div>
              <div className="panel-body">
                <BarChartSvg items={analytics?.subjects || []} labelKey="subject" valKey="accuracy" suffix="%" />
              </div>
            </section>
          </div>

          <div className="analytics-split">
            <section className="panel">
              <div className="panel-head">
                <h3>Weak Topics</h3>
                <span className="pill pill-amber">{`${weakTopics.length} flagged`}</span>
              </div>
              <div className="panel-body">
                {weakTopics.length ? (
                  weakTopics.map((w) => (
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
                  <div className="empty-state" style={{ padding: "20px 10px" }}>
                    <IconBarChart size={20} />
                    <p>No weak topics flagged below 75% accuracy yet.</p>
                  </div>
                )}
              </div>
            </section>
            {renderHistoryTable()}
          </div>
        </>
      )}
    </div>
  );
}
