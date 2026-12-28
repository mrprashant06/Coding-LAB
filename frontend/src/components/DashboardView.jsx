import React from "react";
import {
  IconArrowRight,
  IconBookOpen,
  IconCode,
  IconFlame,
  IconPlay,
  IconTerminal,
} from "./Icons";
import { diffClass, fmtDurationWords } from "../utils/format";

export default function DashboardView({
  meta,
  analytics,
  dash,
  paths,
  daily,
  onNavigate,
  onOpenProblem,
  onOpenPlayground,
  onOpenCodingFilter,
  onStartPreset,
}) {
  const sum = analytics?.summary || {};
  const d = dash || {};
  const topPaths = (paths || []).slice(0, 4);
  const recProblems = d.recommended_problems || [];
  const recentSubs = d.recent_submissions || [];

  return (
    <div>
      {/* Compact developer welcome header (no giant hero banner) */}
      <div className="page-header">
        <div>
          <h1>Welcome back. Ready to write better code?</h1>
          <p>Continue learning, solve problems and improve your technical skills.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-primary" type="button" onClick={() => onOpenCodingFilter({})}>
            <IconCode size={14} /> Coding Problems
          </button>
          <button className="btn" type="button" onClick={() => onOpenPlayground("java")}>
            <IconTerminal size={14} /> Open Compiler
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => onStartPreset("full-tech-100", "exam")}>
            <IconPlay size={13} /> Timed Mock
          </button>
        </div>
      </div>

      {/* Real-data flat ledger metrics bar */}
      <section className="metrics-strip" aria-label="Practice overview">
        <div className="metric-cell">
          <span className="metric-lbl">Problems Solved</span>
          <span className="metric-val">{d.problems_solved || 0}</span>
          <span className="metric-sub">{`of ${meta.coding_problems_count || 0} executable`}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-lbl">Coding Streak</span>
          <span className="metric-val">{`${d.coding_streak || 0}d`}</span>
          <span className="metric-sub">{`longest: ${d.longest_streak || 0}d`}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-lbl">Exam Accuracy</span>
          <span className="metric-val">{`${sum.overall_accuracy || 0}%`}</span>
          <span className="metric-sub">{`${sum.total_attempts || 0} exams submitted`}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-lbl">MCQs Attempted</span>
          <span className="metric-val">{sum.questions_solved || 0}</span>
          <span className="metric-sub">{`${meta.total_questions || 0} verified MCQs`}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-lbl">SQL Queries Run</span>
          <span className="metric-val">{d.sql_queries_executed || 0}</span>
          <span className="metric-sub">{`${d.tests_passed || 0} code tests passed`}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-lbl">Learning Time</span>
          <span className="metric-val">{fmtDurationWords(sum.total_time_seconds || 0)}</span>
          <span className="metric-sub">{`${meta.total_library_count || 0} / ${meta.target_library_count || 1645} library`}</span>
        </div>
      </section>

      <div className="dash-grid">
        {/* Left Column: Continue Learning + Recent Activity */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <section className="panel">
            <div className="panel-head">
              <h2><IconBookOpen size={15} /> Continue Learning</h2>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => onNavigate("paths")}>
                All roadmaps <IconArrowRight size={12} />
              </button>
            </div>
            <div className="row-list">
              {topPaths.map((lp) => (
                <div key={lp.slug} className="row-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <div>
                      <strong>{lp.title}</strong>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        Next: {lp.next_module_title}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span className="pill pill-neutral tabular">
                        {`${lp.completed_modules}/${lp.total_modules}`}
                      </span>
                      <button className="btn btn-sm" type="button" onClick={() => onNavigate("paths")}>
                        Continue
                      </button>
                    </div>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${lp.progress_pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Recent Activity</h2>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => onNavigate("coding-history")}>
                History
              </button>
            </div>
            <div className="row-list">
              {d.last_exam && (
                <div className="row-item">
                  <div>
                    <strong>{d.last_exam.preset_name}</strong>
                    <div style={{ fontSize: 11.8, color: "var(--text-secondary)" }}>
                      Previous exam · {d.last_exam.score}/{d.last_exam.max_score} ({d.last_exam.accuracy}%)
                    </div>
                  </div>
                  <button className="btn btn-sm" type="button" onClick={() => onNavigate("history")}>View</button>
                </div>
              )}
              {recentSubs.map((s) => (
                <div key={s.id} className="row-item">
                  <div>
                    <strong>{s.problem_title}</strong>
                    <div style={{ fontSize: 11.8, color: "var(--text-secondary)" }}>
                      {s.language.toUpperCase()} · {s.runtime_ms}ms
                    </div>
                  </div>
                  <span className={`pill ${s.status === "Accepted" ? "pill-green" : "pill-red"}`}>{s.status}</span>
                </div>
              ))}
              {!d.last_exam && recentSubs.length === 0 && (
                <div className="empty-state" style={{ padding: "24px 16px" }}>
                  <p>No activity recorded yet. Solve a problem or complete a mock test to start your streak.</p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Daily Coding Challenge + Recommended Practice */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {daily && (
            <section className="panel">
              <div className="panel-head">
                <h2><IconFlame size={15} style={{ color: "var(--warning)" }} /> Daily Coding Challenge</h2>
                <span className="pill pill-amber">{daily.language.toUpperCase()}</span>
              </div>
              <div className="panel-body">
                <div style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 6 }}>{daily.title}</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                  <span className="pill pill-neutral">{daily.uid}</span>
                  <span className={`pill ${diffClass(daily.difficulty)}`}>{daily.difficulty}</span>
                  <span className="pill pill-neutral">{daily.topic}</span>
                  <span className="pill pill-blue">{`${daily.estimated_minutes} min · ${daily.points} pts`}</span>
                </div>
                <button
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                  type="button"
                  onClick={() => onOpenProblem(daily.slug)}
                >
                  {daily.user_status === "solved" ? "Review Challenge" : "Solve Challenge"}
                </button>
              </div>
            </section>
          )}

          <section className="panel">
            <div className="panel-head">
              <h2>Recommended Practice</h2>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => onOpenCodingFilter({ status: "unsolved" })}>
                View all
              </button>
            </div>
            <div className="row-list">
              {(analytics?.weak_topics || []).slice(0, 2).map((wt) => (
                <div key={`${wt.subject}-${wt.topic}`} className="row-item">
                  <div>
                    <strong>{wt.topic}</strong>
                    <div style={{ fontSize: 11.8, color: "var(--text-secondary)" }}>
                      Weak topic · {wt.subject} ({wt.accuracy}% accuracy)
                    </div>
                  </div>
                  <span className="pill pill-amber">Revise</span>
                </div>
              ))}
              {recProblems.map((p) => (
                <div key={p.uid} className="row-item">
                  <div>
                    <button className="problem-title-link" type="button" onClick={() => onOpenProblem(p.slug)}>
                      {p.title}
                    </button>
                    <div style={{ fontSize: 11.6, color: "var(--text-secondary)" }}>
                      {p.language.toUpperCase()} · {p.topic}
                    </div>
                  </div>
                  <span className={`pill ${diffClass(p.difficulty)}`}>{p.difficulty}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Quick Exam Shortcuts</h2>
            </div>
            <div className="row-list">
              {[
                { id: "infosys-50", name: "Infosys SE / DSE Pattern", meta: "50 Q · 60 min" },
                { id: "wipro-60", name: "Wipro NLTH Pattern", meta: "60 Q · 60 min" },
                { id: "gate-cs-65", name: "GATE CS Weighted Drill", meta: "65 Q · 90 min · 100M" },
                { id: "tcs-nqt-50", name: "TCS NQT Ninja/Digital", meta: "50 Q · 55 min" },
              ].map((ex) => (
                <div key={ex.id} className="row-item">
                  <div>
                    <strong>{ex.name}</strong>
                    <div style={{ fontSize: 11.6, color: "var(--text-secondary)" }}>{ex.meta}</div>
                  </div>
                  <button className="btn btn-sm" type="button" onClick={() => onStartPreset(ex.id, "exam")}>Start</button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
