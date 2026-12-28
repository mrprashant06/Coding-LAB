import React, { useMemo, useState } from "react";
import CodeBlock from "./CodeBlock";
import QuestionContext from "./QuestionContext";
import { IconArrowLeft, IconBookmark, IconSearch, IconZap } from "./Icons";
import { LETTERS, diffClass, renderRichText, subjectPillClass } from "../utils/format";

const SUBJECT_LIST = [
  "MySQL",
  "Core Java",
  "Advanced Java",
  "JavaScript",
  "TypeScript",
  "Web Basics",
  "Aptitude",
];

export default function BookmarksView({ loading, bookmarks, onToggleBookmark, onBackLobby }) {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookmarks.filter((item) => {
      if (subject && item.subject !== subject) return false;
      if (q) {
        const hay = `${item.prompt} ${item.topic} ${item.explanation} ${item.note || ""} ${item.uid}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookmarks, search, subject]);

  if (loading) {
    return (
      <div className="skeleton-list">
        <div className="skeleton-row" />
        <div className="skeleton-row" />
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Saved Bookmarks</h1>
          <p>Review flagged technical MCQs, explanations, and revision notes in one place.</p>
        </div>
        <button className="btn btn-ghost btn-sm" type="button" onClick={onBackLobby}>
          <IconArrowLeft size={13} /> Dashboard
        </button>
      </div>

      <div className="toolbar">
        <div className="search-wrap">
          <IconSearch size={14} />
          <input
            type="text"
            placeholder="Search saved bookmarks by prompt, topic, or note…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All Subjects</option>
          {SUBJECT_LIST.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <span className="pill pill-neutral tabular">{`${filtered.length}/${bookmarks.length}`}</span>
      </div>

      {filtered.length ? (
        filtered.map((q) => (
          <article key={q.id} className="review-card">
            <div className="q-header" style={{ paddingBottom: 8 }}>
              <div className="q-badges">
                <span className="marks-badge">{q.uid}</span>
                <span className={`pill ${subjectPillClass(q.subject)}`}>{q.subject}</span>
                <span className="pill pill-neutral">{q.topic}</span>
                <span className={`pill ${diffClass(q.difficulty)}`}>{q.difficulty}</span>
              </div>
              <button className="bookmark-toggle saved" type="button" onClick={() => onToggleBookmark(q.id)}>
                <IconBookmark size={13} filled /> Remove
              </button>
            </div>
            {q.note && (
              <div className="insight-item" style={{ borderLeftColor: "var(--cyan)" }}>
                <strong>Note: </strong>{q.note}
              </div>
            )}
            <QuestionContext context={q.context} />
            <div className="q-prompt" style={{ fontSize: 14.5 }}>{renderRichText(q.prompt)}</div>
            <CodeBlock code={q.code} lang={q.code_lang} />
            <div className="feedback-box ok">
              <strong>{`Answer ${q.answer}: `}</strong>
              {renderRichText(q.options[LETTERS.indexOf(q.answer)])}
              <div style={{ marginTop: 6 }}>{renderRichText(q.explanation)}</div>
              {q.exam_tip && (
                <div className="tip-strip">
                  <IconZap size={13} style={{ color: "var(--warning)", flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>Tip: </strong>
                    {renderRichText(q.exam_tip)}
                  </div>
                </div>
              )}
            </div>
          </article>
        ))
      ) : (
        <div className="panel empty-state">
          <IconBookmark size={22} />
          <h3>{bookmarks.length ? "No matching bookmarks" : "No bookmarks saved yet"}</h3>
          <p>
            {bookmarks.length
              ? "Try clearing your search query or switching the subject filter."
              : "Click Bookmark on any tricky question during exams, reviews, or the Question Bank to keep it here."}
          </p>
        </div>
      )}
    </div>
  );
}
