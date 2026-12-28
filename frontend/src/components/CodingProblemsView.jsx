import React from "react";
import { IconCheckCircle, IconCode, IconSearch } from "./Icons";
import { diffClass } from "../utils/format";

export default function CodingProblemsView({
  loading,
  problems,
  filters,
  onFilterChange,
  onOpenProblem,
}) {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Coding &amp; SQL Practice</h1>
          <p>
            Solve real Java, JavaScript, TypeScript, and SQL problems with an integrated CodeMirror editor and isolated runner.
          </p>
        </div>
        <span className="pill pill-neutral tabular">{`${problems.length} problems`}</span>
      </div>

      <div className="toolbar">
        <div className="search-wrap">
          <IconSearch size={14} />
          <input
            type="text"
            placeholder="Search title, topic, tag, or ID…"
            value={filters.search || ""}
            onChange={(e) => onFilterChange({ search: e.target.value })}
          />
        </div>
        <select value={filters.language || ""} onChange={(e) => onFilterChange({ language: e.target.value })}>
          <option value="">All Languages</option>
          <option value="sql">SQL / MySQL</option>
          <option value="java">Java 21</option>
          <option value="javascript">JavaScript</option>
          <option value="typescript">TypeScript</option>
        </select>
        <select value={filters.type || ""} onChange={(e) => onFilterChange({ type: e.target.value })}>
          <option value="">All Types</option>
          <option value="coding">Coding</option>
          <option value="sql">SQL Query</option>
          <option value="dsa">DSA</option>
          <option value="debugging">Debugging</option>
          <option value="oop">OOP</option>
          <option value="output">Output</option>
          <option value="refactoring">Refactoring</option>
        </select>
        <select value={filters.difficulty || ""} onChange={(e) => onFilterChange({ difficulty: e.target.value })}>
          <option value="">All Difficulties</option>
          {["Beginner", "Easy", "Medium", "Intermediate", "Advanced"].map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select value={filters.status || ""} onChange={(e) => onFilterChange({ status: e.target.value })}>
          <option value="">Any Status</option>
          <option value="solved">Solved</option>
          <option value="attempted">Attempted</option>
          <option value="unsolved">Unsolved</option>
        </select>
      </div>

      <div className="panel">
        {loading ? (
          <div className="panel-body skeleton-list">
            <div className="skeleton-row" />
            <div className="skeleton-row" />
            <div className="skeleton-row" />
          </div>
        ) : problems.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 62 }}>Status</th>
                  <th style={{ width: 92 }}>ID</th>
                  <th>Problem</th>
                  <th>Language</th>
                  <th>Type</th>
                  <th>Topic</th>
                  <th>Difficulty</th>
                  <th style={{ width: 90 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {problems.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.user_status === "solved" ? (
                        <IconCheckCircle size={15} style={{ color: "var(--success)" }} title="Solved" />
                      ) : p.user_status === "attempted" ? (
                        <span className="pill pill-amber">Try</span>
                      ) : (
                        <span style={{ color: "var(--text-muted)" }}>—</span>
                      )}
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: "var(--text-secondary)" }}>{p.uid}</td>
                    <td>
                      <button className="problem-title-link" type="button" onClick={() => onOpenProblem(p.slug)}>
                        {p.title}
                      </button>
                      {p.company_tags?.length > 0 && (
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          {p.company_tags.join(" · ")}
                        </div>
                      )}
                    </td>
                    <td><span className="pill pill-blue">{p.language.toUpperCase()}</span></td>
                    <td style={{ color: "var(--text-secondary)", fontSize: 12 }}>{p.problem_type}</td>
                    <td>{p.topic}</td>
                    <td><span className={`pill ${diffClass(p.difficulty)}`}>{p.difficulty}</span></td>
                    <td>
                      <button className="btn btn-sm btn-primary" type="button" onClick={() => onOpenProblem(p.slug)}>
                        Solve
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <IconCode size={22} />
            <h3>No problems match your filters</h3>
            <p>Clear search or switch language/difficulty filters to view available challenges.</p>
          </div>
        )}
      </div>
    </div>
  );
}
