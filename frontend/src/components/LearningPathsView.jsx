import React from "react";
import { IconCheckCircle, IconCode } from "./Icons";

export default function LearningPathsView({ paths, onToggleModule, onOpenProblem, onStartSubject }) {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Learning Paths &amp; Roadmaps</h1>
          <p>Structured developer tracks connecting theory, MCQ quizzes, and executable coding challenges.</p>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {paths.map((lp) => (
          <section key={lp.slug} className="panel">
            <div className="panel-head">
              <div>
                <h2 style={{ marginBottom: 2 }}>{lp.title}</h2>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  {lp.description} · ~{lp.estimated_hours} hrs
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="pill pill-blue tabular">{`${lp.completed_modules}/${lp.total_modules} done`}</span>
                <span className="mono" style={{ fontSize: 13, fontWeight: 700 }}>{`${lp.progress_pct}%`}</span>
              </div>
            </div>
            <div className="progress-track" style={{ borderRadius: 0, borderLeft: 0, borderRight: 0 }}>
              <div className="progress-fill" style={{ width: `${lp.progress_pct}%` }} />
            </div>
            <div className="row-list">
              {lp.modules.map((m) => (
                <div key={m.moduleId} className="row-item" style={{ alignItems: "flex-start" }}>
                  <div style={{ display: "flex", gap: 10, flex: 1 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${m.completed ? "btn-success" : "btn-ghost"}`}
                      style={{ width: 28, padding: 0, marginTop: 2 }}
                      title={m.completed ? "Mark incomplete" : "Mark complete"}
                      onClick={() => onToggleModule(lp.slug, m.moduleId)}
                    >
                      <IconCheckCircle size={14} />
                    </button>
                    <div>
                      <strong>{m.title}</strong>
                      <div style={{ fontSize: 12.2, color: "var(--text-secondary)", margin: "2px 0 6px" }}>{m.summary}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                        {m.linkedMcqSubject && (
                          <button
                            className="chip-toggle"
                            type="button"
                            style={{ height: 24, fontSize: 11 }}
                            onClick={() => onStartSubject(m.linkedMcqSubject)}
                          >
                            MCQ: {m.linkedTopic || m.linkedMcqSubject}
                          </button>
                        )}
                        {(m.linkedProblemUids || []).map((uid) => (
                          <button
                            key={uid}
                            className="chip-toggle"
                            type="button"
                            style={{ height: 24, fontSize: 11 }}
                            onClick={() => onOpenProblem(uid)}
                          >
                            <IconCode size={11} /> {uid}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
