import React from "react";
import CodeBlock from "./CodeBlock";
import { IconBookmark, IconChevronLeft, IconChevronRight, IconDatabase, IconPlus, IconSearch, IconTrash, IconZap } from "./Icons";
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

export default function QuestionBankView({
  loading,
  questions,
  total,
  page,
  limit,
  filters,
  onFilterChange,
  onPageChange,
  onSearchInput,
  onSearchSubmit,
  onToggleBookmark,
  onOpenAddModal,
  onDeleteCustom,
}) {
  const totalCount = typeof total === "number" ? total : questions.length;
  const pageSize = limit || 50;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const curPage = Math.min(Math.max(1, page || 1), totalPages);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Interview Preparation &amp; Question Bank</h1>
          <p>Browse, filter, bookmark, and expand the verified MCQ bank with instant solutions and exam tips.</p>
        </div>
        <button className="btn btn-primary btn-sm" type="button" onClick={onOpenAddModal}>
          <IconPlus size={14} /> Add Custom MCQ
        </button>
      </div>

      <div className="toolbar" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div className="search-wrap">
            <IconSearch size={14} />
            <input
              type="text"
              placeholder="Search SQL, Java, TypeScript, closure, percentage, UID…"
              value={filters.search}
              onChange={(e) => onSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSearchSubmit(filters.search);
              }}
            />
          </div>
          <select value={filters.subject} onChange={(e) => onFilterChange({ subject: e.target.value })}>
            <option value="">All Subjects</option>
            {SUBJECT_LIST.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={filters.difficulty} onChange={(e) => onFilterChange({ difficulty: e.target.value })}>
            <option value="">All Levels</option>
            {["Beginner", "Easy", "Medium", "Intermediate", "Hard", "Advanced", "Interview Level"].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <button className="btn btn-sm" type="button" onClick={() => onSearchSubmit(filters.search)}>
            Search
          </button>
        </div>

        <div className="filter-row">
          {["", ...SUBJECT_LIST].map((s) => (
            <button
              key={s || "all"}
              type="button"
              className={`chip-toggle ${filters.subject === s ? "selected" : ""}`}
              style={{ height: 24, padding: "0 9px", fontSize: 11.4 }}
              onClick={() => onFilterChange({ subject: s })}
            >
              {s || "All"}
            </button>
          ))}
          <span style={{ marginLeft: "auto", fontSize: 11.8, color: "var(--text-secondary)" }} className="tabular">
            {`${totalCount} matching · Page ${curPage}/${totalPages}`}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="skeleton-list">
          <div className="skeleton-row" />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      ) : questions.length ? (
        <>
          {questions.map((q) => (
            <article key={q.id} className="review-card">
              <div className="q-header" style={{ paddingBottom: 8 }}>
                <div className="q-badges">
                  <span className="marks-badge">{q.uid}</span>
                  <span className={`pill ${subjectPillClass(q.subject)}`}>{q.subject}</span>
                  <span className="pill pill-neutral">{q.topic}</span>
                  <span className={`pill ${diffClass(q.difficulty)}`}>{q.difficulty}</span>
                  {q.is_custom && <span className="pill pill-violet">CUSTOM</span>}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    className={`bookmark-toggle ${q.bookmarked ? "saved" : ""}`}
                    type="button"
                    title={q.bookmarked ? "Remove bookmark" : "Bookmark question"}
                    onClick={() => onToggleBookmark(q.id)}
                  >
                    <IconBookmark size={13} filled={q.bookmarked} />
                  </button>
                  {q.is_custom && (
                    <button
                      className="btn btn-sm btn-danger"
                      type="button"
                      title="Delete custom question"
                      onClick={() => onDeleteCustom(q.id)}
                    >
                      <IconTrash size={12} /> Delete
                    </button>
                  )}
                </div>
              </div>
              <div className="q-prompt" style={{ fontSize: 14.2 }}>{renderRichText(q.prompt)}</div>
              <details style={{ fontSize: 12.8 }}>
                <summary style={{ cursor: "pointer", color: "var(--fg-cyan)", fontWeight: 600 }}>
                  Show Answer &amp; Solution
                </summary>
                <div
                  style={{
                    marginTop: 8,
                    padding: 12,
                    background: "var(--bg-elevated)",
                    borderRadius: "var(--r-sm)",
                    border: "1px solid var(--border)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <CodeBlock code={q.code} lang={q.code_lang} />
                  <div>
                    <strong>{`Answer ${q.answer}: `}</strong>
                    {renderRichText(q.options[LETTERS.indexOf(q.answer)])}
                  </div>
                  <div style={{ color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    {renderRichText(q.explanation)}
                  </div>
                  {q.exam_tip && (
                    <div className="tip-strip" style={{ marginTop: 2 }}>
                      <IconZap size={13} style={{ color: "var(--warning)", flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <strong>Tip: </strong>
                        {renderRichText(q.exam_tip)}
                      </div>
                    </div>
                  )}
                </div>
              </details>
            </article>
          ))}

          {totalPages > 1 && (
            <div className="pagination-bar">
              <button
                className="btn btn-sm btn-ghost"
                type="button"
                disabled={curPage <= 1}
                onClick={() => onPageChange(curPage - 1)}
              >
                <IconChevronLeft size={13} /> Previous
              </button>
              <span className="mono" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                {`Page ${curPage} of ${totalPages} (${totalCount} MCQs)`}
              </span>
              <button
                className="btn btn-sm btn-ghost"
                type="button"
                disabled={curPage >= totalPages}
                onClick={() => onPageChange(curPage + 1)}
              >
                Next <IconChevronRight size={13} />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="panel empty-state">
          <IconDatabase size={22} />
          <h3>No questions match your search</h3>
          <p>Try broadening your filters or add your own custom MCQ using the button above.</p>
        </div>
      )}
    </div>
  );
}
