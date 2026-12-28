import React from "react";
import { IconAward, IconCode, IconHistory } from "./Icons";

export function AchievementsView({ data }) {
  const list = data?.achievements || [];
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Achievements</h1>
          <p>Earned strictly from verified coding submissions, SQL queries, exams, streaks, and roadmap milestones.</p>
        </div>
        <span className="pill pill-green tabular">{`${data?.unlocked_count || 0}/${data?.total_count || 0} unlocked`}</span>
      </div>
      <div className="ach-grid">
        {list.map((a) => (
          <div key={a.key} className={`ach-card ${a.unlocked ? "unlocked" : ""}`}>
            <div style={{ color: a.unlocked ? "var(--success)" : "var(--text-muted)", marginTop: 2 }}>
              <IconAward size={20} />
            </div>
            <div>
              <strong style={{ fontSize: 13 }}>{a.title}</strong>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>{a.description}</div>
              <div style={{ fontSize: 11, marginTop: 6, color: a.unlocked ? "var(--fg-green)" : "var(--text-muted)" }}>
                {a.unlocked ? "Unlocked" : "Locked"}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CodingHistoryView({ submissions, onOpenProblem }) {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Coding Submission History</h1>
          <p>Every Run-saved snapshot and judged Submit stored in MongoDB.</p>
        </div>
        <span className="pill pill-neutral tabular">{`${submissions.length} records`}</span>
      </div>
      <div className="panel">
        {submissions.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Problem</th><th>Language</th><th>Mode</th><th>Status</th><th>Tests</th><th>Runtime</th><th>Action</th></tr>
              </thead>
              <tbody>
                {submissions.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.problem_title}</strong>
                      <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>{s.problem_uid}</div>
                    </td>
                    <td><span className="pill pill-blue">{s.language.toUpperCase()}</span></td>
                    <td style={{ color: "var(--text-secondary)", fontSize: 12 }}>{s.mode}</td>
                    <td>
                      <span className={`pill ${s.status === "Accepted" ? "pill-green" : s.mode === "saved" ? "pill-neutral" : "pill-red"}`}>
                        {s.mode === "saved" ? "SAVED" : s.status}
                      </span>
                    </td>
                    <td>{s.mode === "submit" ? `${s.passed_count}/${s.total_count}` : "—"}</td>
                    <td>{`${s.runtime_ms}ms`}</td>
                    <td>
                      {s.problem_uid !== "PLAYGROUND" && (
                        <button className="btn btn-sm" type="button" onClick={() => onOpenProblem(s.problem_uid)}>
                          Open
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
            <h3>No coding submissions yet</h3>
            <p>Open any Java, JavaScript, TypeScript, or SQL problem and click Submit to record your progress.</p>
          </div>
        )}
      </div>
    </div>
  );
}
