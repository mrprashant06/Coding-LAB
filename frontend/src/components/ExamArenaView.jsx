import React, { useEffect, useState } from "react";
import CodeBlock from "./CodeBlock";
import QuestionContext from "./QuestionContext";
import QuestionPalette from "./QuestionPalette";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBookmark,
  IconCheck,
  IconCheckCircle,
  IconClock,
  IconFileText,
  IconFlag,
  IconGrid,
  IconInfo,
  IconLightbulb,
  IconMaximize,
  IconMinimize,
  IconPause,
  IconPlay,
  IconX,
  IconZap,
} from "./Icons";
import { LETTERS, diffClass, fmtMMSS, renderRichText, subjectPillClass } from "../utils/format";

export default function ExamArenaView({
  exam,
  paused,
  onTogglePause,
  getStatus,
  onJump,
  onSelectOption,
  onClear,
  onMarkNext,
  onSaveNext,
  onSetSection,
  onSetPaletteFilter,
  onHint,
  onCheck,
  onToggleBookmark,
  onShowPaper,
  onShowGuide,
  onPromptSubmit,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isFs, setIsFs] = useState(Boolean(document.fullscreenElement));

  useEffect(() => {
    const onFsChange = () => setIsFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      /* Ignore browsers blocking fullscreen */
    }
  };

  const q = exam.questions[exam.currentIndex];
  const m = exam.meta[q.id];
  const sel = exam.answers[q.id];
  const isPractice = exam.mode === "practice" || exam.mode === "thinking";
  const checked = m.checked;

  const sectionCounts = {};
  exam.questions.forEach((qq) => {
    if (!sectionCounts[qq.subject]) sectionCounts[qq.subject] = { total: 0, ans: 0 };
    sectionCounts[qq.subject].total++;
    if (exam.answers[qq.id]) sectionCounts[qq.subject].ans++;
  });

  const timerVal = exam.duration_seconds > 0 ? exam.remaining_seconds : exam.elapsed_seconds;
  const timerWarn = exam.duration_seconds > 0 && exam.remaining_seconds <= 600 && exam.remaining_seconds > 120;
  const timerDanger = exam.duration_seconds > 0 && exam.remaining_seconds <= 120;

  return (
    <div className="exam-shell">
      {/* Exam Header */}
      <div className="exam-topbar">
        <div className="exam-brand-info">
          <span className="exam-name">{exam.preset_name}</span>
          <span
            className={`pill ${
              exam.mode === "exam" ? "pill-red" : exam.mode === "thinking" ? "pill-violet" : "pill-green"
            }`}
          >
            {exam.mode.toUpperCase()}
          </span>
          <span className="pill pill-neutral tabular">{`${exam.total_questions} Qs`}</span>
          <span className={`pill ${subjectPillClass(q.subject)}`}>{q.subject}</span>
          {exam.weighted && <span className="pill pill-amber">WEIGHTED 1M/2M</span>}
        </div>

        <div className="exam-controls">
          <div className="timer-box" style={{ fontSize: 12, color: "var(--text-secondary)" }} title="Time spent on current question">
            <span>Q</span>
            <span>{fmtMMSS(m.time_spent_seconds)}</span>
          </div>
          <div
            className={`timer-box ${timerWarn ? "warn" : ""} ${timerDanger ? "danger" : ""}`}
            aria-live="polite"
            title={exam.duration_seconds > 0 ? "Remaining exam time" : "Elapsed session time"}
          >
            <IconClock size={15} />
            <span>{fmtMMSS(timerVal)}</span>
          </div>
          {isPractice && (
            <button className="btn btn-sm" type="button" onClick={onTogglePause}>
              {paused ? <IconPlay size={13} /> : <IconPause size={13} />}
              {paused ? "Resume" : "Pause"}
            </button>
          )}
          <button className="btn btn-sm" type="button" onClick={onShowPaper} title="Question paper overview">
            <IconFileText size={14} /> Paper
          </button>
          <button className="btn btn-sm" type="button" onClick={onShowGuide} title="Instructions & shortcuts">
            <IconInfo size={14} /> Guide
          </button>
          <button
            className="icon-btn desktop-only"
            type="button"
            title={isFs ? "Exit fullscreen" : "Enter fullscreen"}
            onClick={toggleFullscreen}
          >
            {isFs ? <IconMinimize size={16} /> : <IconMaximize size={16} />}
          </button>
          <button
            className="btn btn-sm palette-drawer-btn"
            type="button"
            onClick={() => setDrawerOpen(true)}
          >
            <IconGrid size={14} /> Palette
          </button>
          <button className="btn btn-success btn-sm" type="button" onClick={onPromptSubmit}>
            Submit
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="section-tabs" role="tablist" aria-label="Exam sections">
        <button
          className={`sec-tab ${exam.activeSection === "ALL" ? "active" : ""}`}
          type="button"
          role="tab"
          aria-selected={exam.activeSection === "ALL"}
          onClick={() => onSetSection("ALL")}
        >
          <span>All Sections</span>
          <span className="sec-count">{exam.questions.length}</span>
        </button>
        {exam.sections.map((s) => (
          <button
            key={s}
            className={`sec-tab ${exam.activeSection === s ? "active" : ""}`}
            type="button"
            role="tab"
            aria-selected={exam.activeSection === s}
            onClick={() => onSetSection(s)}
          >
            <span>{s}</span>
            <span className="sec-count">{`${sectionCounts[s].ans}/${sectionCounts[s].total}`}</span>
          </button>
        ))}
      </div>

      {/* Main Question + Right Palette */}
      <div className="exam-grid">
        <section className="question-panel">
          <div className="q-header">
            <div className="q-badges">
              <span className="q-number">{`Question ${exam.currentIndex + 1} of ${exam.total_questions}`}</span>
              <span className={`pill ${subjectPillClass(q.subject)}`}>{q.subject}</span>
              <span className="pill pill-blue">{q.topic}</span>
              <span className={`pill ${diffClass(q.difficulty)}`}>{q.difficulty}</span>
              <span className="marks-badge">
                {`+${q.marks_pos} / −${Number(q.marks_neg).toFixed(q.marks_neg % 1 ? 2 : 0)}`}
              </span>
            </div>
            <button
              className={`bookmark-toggle ${q.bookmarked ? "saved" : ""}`}
              type="button"
              onClick={() => onToggleBookmark(q.id)}
            >
              <IconBookmark size={14} filled={q.bookmarked} />
              {q.bookmarked ? "Bookmarked" : "Bookmark"}
            </button>
          </div>

          <QuestionContext context={q.context} />

          <div className="q-prompt">{renderRichText(q.prompt)}</div>

          <CodeBlock code={q.code} lang={q.code_lang} />

          <div className="options-list" role="radiogroup" aria-label="Answer options">
            {q.options.map((opt, oi) => {
              const letter = LETTERS[oi];
              let cls = "";
              let stateIcon = null;
              if (checked) {
                if (letter === checked.correct_answer) {
                  cls = "correct";
                  stateIcon = <IconCheckCircle size={18} className="opt-state-icon" style={{ color: "var(--success)" }} />;
                } else if (letter === sel && !checked.is_correct) {
                  cls = "wrong";
                  stateIcon = <IconX size={18} className="opt-state-icon" style={{ color: "var(--error)" }} />;
                }
              } else if (sel === letter) {
                cls = "selected";
                stateIcon = <IconCheck size={17} className="opt-state-icon" style={{ color: "var(--primary)" }} />;
              }
              return (
                <button
                  key={letter}
                  className={`option-item ${cls}`}
                  type="button"
                  role="radio"
                  aria-checked={sel === letter}
                  disabled={Boolean(checked)}
                  onClick={() => onSelectOption(letter)}
                >
                  <span className="opt-letter">{letter}</span>
                  <span className="opt-body">{renderRichText(opt)}</span>
                  {stateIcon}
                </button>
              );
            })}
          </div>

          {m.hint_text && (
            <div className="hint-box">
              <IconLightbulb size={18} style={{ color: "var(--violet)", flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Thinking Hint: </strong>
                {renderRichText(m.hint_text)}
              </div>
            </div>
          )}

          {checked && (
            <div className={`feedback-box ${checked.is_correct ? "ok" : "bad"}`}>
              <div className="feedback-head">
                {checked.is_correct ? (
                  <>
                    <IconCheckCircle size={18} style={{ color: "var(--success)" }} />
                    {`Correct! (+${checked.marks_awarded} mark)`}
                  </>
                ) : (
                  <>
                    <IconX size={18} style={{ color: "var(--error)" }} />
                    {`Incorrect — Correct answer is ${checked.correct_answer} (${checked.marks_awarded} mark)`}
                  </>
                )}
              </div>
              <div>{renderRichText(checked.explanation)}</div>
              <div className="tip-strip">
                <IconZap size={15} style={{ color: "var(--warning)", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Exam Tip: </strong>
                  {renderRichText(checked.exam_tip)}
                </div>
              </div>
            </div>
          )}

          <div className="q-action-bar">
            <div className="q-action-group">
              <button
                className="btn"
                type="button"
                disabled={exam.currentIndex === 0}
                onClick={() => onJump(exam.currentIndex - 1)}
              >
                <IconArrowLeft size={14} /> Previous
              </button>
              <button className="btn btn-ghost" type="button" disabled={Boolean(checked)} onClick={onClear}>
                Clear Response
              </button>
              <button className="btn btn-violet" type="button" onClick={onMarkNext}>
                <IconFlag size={14} filled={m.marked_for_review} />
                {m.marked_for_review ? "Unmark" : "Mark for Review"}
              </button>
            </div>
            <div className="q-action-group">
              {isPractice && !m.hint_text && (
                <button className="btn btn-ghost" type="button" onClick={onHint}>
                  <IconLightbulb size={14} /> Hint
                </button>
              )}
              {isPractice && !checked && (
                <button className="btn btn-success" type="button" onClick={onCheck}>
                  <IconCheck size={14} /> Check Answer
                </button>
              )}
              <button className="btn btn-primary" type="button" onClick={onSaveNext}>
                {exam.currentIndex + 1 < exam.total_questions ? (
                  <>Save &amp; Next <IconArrowRight size={14} /></>
                ) : (
                  "Submit Exam"
                )}
              </button>
            </div>
          </div>

          <div className="shortcut-strip">
            <span><kbd>1</kbd>–<kbd>4</kbd> Select option</span>
            <span><kbd>N</kbd>/<kbd>→</kbd> Next</span>
            <span><kbd>P</kbd>/<kbd>←</kbd> Previous</span>
            <span><kbd>M</kbd> Mark</span>
            <span><kbd>C</kbd> Clear</span>
            <span><kbd>B</kbd> Bookmark</span>
            {isPractice && <span><kbd>H</kbd> Hint</span>}
          </div>
        </section>

        <QuestionPalette
          exam={exam}
          getStatus={getStatus}
          activeSection={exam.activeSection}
          paletteFilter={exam.paletteFilter}
          drawerOpen={drawerOpen}
          onCloseDrawer={() => setDrawerOpen(false)}
          onSetFilter={onSetPaletteFilter}
          onJump={onJump}
          onPromptSubmit={onPromptSubmit}
        />
      </div>
    </div>
  );
}
