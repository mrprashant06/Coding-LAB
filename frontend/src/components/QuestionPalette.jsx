import React from "react";
import { IconClock, IconGrid, IconX } from "./Icons";
import { fmtMMSS } from "../utils/format";

export default function QuestionPalette({
  exam,
  getStatus,
  activeSection,
  paletteFilter,
  drawerOpen,
  onCloseDrawer,
  onSetFilter,
  onJump,
  onPromptSubmit,
}) {
  const counts = { answered: 0, notAnswered: 0, notVisited: 0, marked: 0, ansMarked: 0 };
  exam.questions.forEach((q) => {
    const st = getStatus(q);
    if (st === "answered") counts.answered++;
    else if (st === "not-answered") counts.notAnswered++;
    else if (st === "not-visited") counts.notVisited++;
    else if (st === "marked") counts.marked++;
    else if (st === "ans-marked") counts.ansMarked++;
  });

  const visibleButtons = exam.questions
    .map((q, idx) => ({ q, idx, st: getStatus(q) }))
    .filter(({ q, st }) => {
      if (activeSection !== "ALL" && q.subject !== activeSection) return false;
      if (paletteFilter === "unanswered" && (st === "answered" || st === "ans-marked")) return false;
      if (paletteFilter === "marked" && st !== "marked" && st !== "ans-marked") return false;
      return true;
    });

  const doneCount = counts.answered + counts.ansMarked;
  const timerVal = exam.duration_seconds > 0 ? exam.remaining_seconds : exam.elapsed_seconds;
  const timerWarn = exam.duration_seconds > 0 && exam.remaining_seconds <= 600 && exam.remaining_seconds > 120;
  const timerDanger = exam.duration_seconds > 0 && exam.remaining_seconds <= 120;

  return (
    <>
      {drawerOpen && <div className="sidebar-overlay" onClick={onCloseDrawer} style={{ zIndex: 55 }} />}
      <aside className={`palette-card ${drawerOpen ? "drawer-open" : ""}`} aria-label="Question palette">
        <div className="palette-header">
          <div className="palette-title">
            <IconGrid size={15} />
            Question Palette
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="palette-progress-text">{`${doneCount}/${exam.total_questions} done`}</span>
            <button
              className="icon-btn palette-close-btn"
              type="button"
              title="Close palette"
              onClick={onCloseDrawer}
            >
              <IconX size={16} />
            </button>
          </div>
        </div>

        <div
          className={`timer-box ${timerWarn ? "warn" : ""} ${timerDanger ? "danger" : ""}`}
          style={{ width: "100%", justifyContent: "space-between", height: 36 }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12, fontFamily: "var(--font-sans)", fontWeight: 600 }}>
            <IconClock size={15} />
            {exam.duration_seconds > 0 ? "Time Left" : "Elapsed"}
          </span>
          <span>{fmtMMSS(timerVal)}</span>
        </div>

        <div className="legend-grid">
          <div className="legend-item">
            <span className="leg-badge st-answered">{counts.answered}</span> Answered
          </div>
          <div className="legend-item">
            <span className="leg-badge st-not-answered">{counts.notAnswered}</span> Not Answered
          </div>
          <div className="legend-item">
            <span className="leg-badge st-not-visited">{counts.notVisited}</span> Not Visited
          </div>
          <div className="legend-item">
            <span className="leg-badge st-marked">{counts.marked}</span> Marked
          </div>
          <div className="legend-item" style={{ gridColumn: "span 2" }}>
            <span className="leg-badge st-ans-marked">{counts.ansMarked}</span> Answered &amp; Marked for Review
          </div>
        </div>

        <div className="palette-filters" role="tablist" aria-label="Filter palette questions">
          {[
            { key: "all", label: "All" },
            { key: "unanswered", label: "Pending" },
            { key: "marked", label: "Marked" },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={paletteFilter === f.key}
              className={`p-filter ${paletteFilter === f.key ? "active" : ""}`}
              onClick={() => onSetFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="palette-grid">
          {visibleButtons.length ? (
            visibleButtons.map(({ q, idx, st }) => (
              <button
                key={q.id}
                type="button"
                className={`pal-btn st-${st} ${idx === exam.currentIndex ? "current" : ""}`}
                title={`Q${idx + 1} · ${q.subject} · ${st.replace("-", " ")}`}
                aria-label={`Jump to question ${idx + 1}`}
                onClick={() => {
                  onJump(idx);
                  onCloseDrawer();
                }}
              >
                {idx + 1}
              </button>
            ))
          ) : (
            <div style={{ gridColumn: "span 5", textAlign: "center", color: "var(--text-muted)", fontSize: 12, padding: 14 }}>
              No questions match filter
            </div>
          )}
        </div>

        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${(doneCount / Math.max(exam.total_questions, 1)) * 100}%`,
                background: "var(--primary)",
              }}
            />
          </div>
          <button
            className="btn btn-success"
            style={{ width: "100%" }}
            type="button"
            onClick={() => {
              onCloseDrawer();
              onPromptSubmit();
            }}
          >
            Submit Exam
          </button>
        </div>
      </aside>
    </>
  );
}
