import React, { useEffect, useRef, useState } from "react";
import CodeEditor from "./CodeEditor";
import { apiFetch } from "../api/client";
import {
  IconArrowLeft,
  IconCheck,
  IconCheckCircle,
  IconCopy,
  IconDatabase,
  IconLightbulb,
  IconMaximize,
  IconMinimize,
  IconPlay,
  IconRotateCcw,
  IconSave,
  IconX,
} from "./Icons";
import { diffClass, renderRichText } from "../utils/format";

const PLAYGROUND_STARTERS = {
  java: `public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello from codingLAB Java 21!");\n  }\n}`,
  javascript: `// codingLAB JS Sandbox (Node 22 --permission)\nconst nums = [1, 2, 3, 4, 5];\nconsole.log("Sum:", nums.reduce((a, b) => a + b, 0));`,
  typescript: `// codingLAB TypeScript 5.9 (strictNullChecks ON)\ninterface User { name: string; role: 'dev' | 'admin' }\nconst u: User = { name: 'codingLAB', role: 'dev' };\nconsole.log(\`\${u.name} (\${u.role})\`);`,
  sql: `-- Read-only SQLite 3 WASM sandbox (company_hr dataset)\nSELECT d.dept_name, COUNT(e.emp_id) AS emp_count\nFROM departments d\nLEFT JOIN employees e ON d.dept_id = e.dept_id\nGROUP BY d.dept_name\nORDER BY emp_count DESC;`,
};

function statusBadgeClass(st) {
  if (st === "Accepted") return "pill-green";
  if (st === "Partial Accepted") return "pill-amber";
  if (st === "Compilation Error" || st === "Time Limit Exceeded") return "pill-amber";
  return "pill-red";
}

export default function CodingWorkspaceView({
  problem, // null => standalone Online Compiler / Playground
  initialLanguage = "javascript",
  datasets = [],
  theme,
  runnerStatus,
  isAuthenticated = false,
  onRequireAuth,
  onBack,
  onSolved,
  onToast,
}) {
  const isPlayground = !problem;
  const [language, setLanguage] = useState(problem?.language || initialLanguage);
  const [datasetId, setDatasetId] = useState(problem?.dataset?.datasetId || "company_hr");
  const draftKey = isPlayground ? `codinglab_pg_${language}` : `codinglab_draft_${problem.uid}`;

  const [code, setCode] = useState(() => {
    const saved = localStorage.getItem(draftKey);
    return saved !== null ? saved : problem ? problem.starter_code : PLAYGROUND_STARTERS[language] || "";
  });
  const [stdin, setStdin] = useState(problem?.public_test_cases?.[0]?.input || "");
  const [fontSize, setFontSize] = useState(13);
  const [fullscreen, setFullscreen] = useState(false);
  const [leftTab, setLeftTab] = useState("problem"); // problem | schema | editorial | submissions
  const [consoleTab, setConsoleTab] = useState("output"); // output | tests | input | sql
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [hintIdx, setHintIdx] = useState(0);
  const [editorial, setEditorial] = useState(problem?.editorial || null);
  const [submissions, setSubmissions] = useState([]);
  const [tablePreview, setTablePreview] = useState(null);
  const [leftWidth, setLeftWidth] = useState(44);
  const draggingRef = useRef(false);

  const activeDataset = problem?.dataset || (language === "sql" ? datasets.find((d) => d.datasetId === datasetId) : null);

  // Sync draft when switching problem or playground language
  useEffect(() => {
    const key = problem ? `codinglab_draft_${problem.uid}` : `codinglab_pg_${language}`;
    const saved = localStorage.getItem(key);
    setCode(saved !== null ? saved : problem ? problem.starter_code : PLAYGROUND_STARTERS[language] || "");
    if (problem) {
      setLanguage(problem.language);
      setStdin(problem.public_test_cases?.[0]?.input || "");
      setEditorial(problem.editorial || null);
      setHintIdx(0);
      setLeftTab(problem.language === "sql" ? "problem" : "problem");
    }
    setResult(null);
  }, [problem?.id, isPlayground ? language : null]);

  // Persist local draft automatically
  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(draftKey, code), 250);
    return () => clearTimeout(t);
  }, [draftKey, code]);

  // Load submissions when opening Submissions tab (authenticated users only)
  useEffect(() => {
    if (leftTab !== "submissions") return;
    if (!isAuthenticated) { setSubmissions([]); return; }
    const qs = problem ? `?problemId=${problem.id}` : `?language=${language}&limit=20`;
    apiFetch(`/api/compiler/submissions${qs}`)
      .then((d) => setSubmissions(d.submissions || []))
      .catch(() => setSubmissions([]));
  }, [leftTab, problem?.id, language, isAuthenticated]);

  // Resizable split pane
  useEffect(() => {
    const onMove = (e) => {
      if (!draggingRef.current) return;
      const pct = Math.min(68, Math.max(26, (e.clientX / window.innerWidth) * 100));
      setLeftWidth(pct);
    };
    const onUp = () => { draggingRef.current = false; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const handleRun = async () => {
    setRunning(true);
    setConsoleTab(language === "sql" ? "sql" : problem ? "tests" : "output");
    try {
      const res = await apiFetch("/api/compiler/run", {
        method: "POST",
        body: JSON.stringify({
          language,
          code,
          stdin: consoleTab === "input" ? stdin : "",
          problemId: problem?.id || null,
          datasetId: !problem && language === "sql" ? datasetId : null,
        }),
      });
      setResult(res);
      if (res.result?.columns?.length) setConsoleTab("sql");
      else if (res.testResults?.length) setConsoleTab("tests");
      else setConsoleTab("output");
    } catch (err) {
      setResult({ status: "Runtime Error", stderr: err.message });
      setConsoleTab("output");
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!problem) return handleRun();
    if (!isAuthenticated) {
      onToast("Sign in to judge hidden test cases & save submissions.", "err");
      onRequireAuth?.();
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/compiler/submit", {
        method: "POST",
        body: JSON.stringify({ language, code, problemId: problem.id }),
      });
      setResult(res);
      setConsoleTab(res.testResults?.length ? "tests" : res.result?.columns ? "sql" : "output");
      if (res.status === "Accepted") {
        onToast(`Accepted! All ${res.passedCount}/${res.totalCount} test cases passed.`);
        if (res.referenceSolution) {
          setEditorial({
            reference_solution: res.referenceSolution,
            explanation: res.explanation,
            complexity: res.complexity,
          });
        }
        onSolved?.();
      } else {
        onToast(`${res.status} (${res.passedCount || 0}/${res.totalCount || 0} passed)`, "err");
      }
    } catch (err) {
      onToast(err.message, "err");
      setResult({ status: "Runtime Error", stderr: err.message });
      setConsoleTab("output");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      onToast("Sign in to save code snapshots to your account.", "err");
      onRequireAuth?.();
      return;
    }
    try {
      await apiFetch("/api/compiler/save", {
        method: "POST",
        body: JSON.stringify({ language, code, problemId: problem?.id || null }),
      });
      onToast("Solution snapshot saved to MongoDB.");
    } catch (err) {
      onToast(err.message, "err");
    }
  };

  const handleReset = () => {
    const starter = problem ? problem.starter_code : PLAYGROUND_STARTERS[language] || "";
    setCode(starter);
    localStorage.setItem(draftKey, starter);
    onToast("Reset to starter code.");
  };

  const handleRevealEditorial = async () => {
    if (!problem) return;
    try {
      const d = await apiFetch(`/api/coding/problems/${problem.slug}?reveal=true`);
      setEditorial(d.editorial);
      setLeftTab("editorial");
    } catch (err) {
      onToast(err.message, "err");
    }
  };

  const handlePreviewTable = async (tableName) => {
    if (!activeDataset) return;
    try {
      const res = await apiFetch("/api/compiler/sql-preview", {
        method: "POST",
        body: JSON.stringify({ datasetId: activeDataset.datasetId, tableName }),
      });
      setTablePreview({ name: tableName, ...res.result });
      setConsoleTab("sql");
    } catch (err) {
      onToast(err.message, "err");
    }
  };

  return (
    <div className={`ide-shell ${fullscreen ? "fullscreen" : ""}`}>
      {/* Compact IDE Toolbar */}
      <div className="ide-toolbar">
        <div className="ide-toolbar-left">
          <button className="btn btn-sm btn-ghost" type="button" onClick={onBack}>
            <IconArrowLeft size={13} /> Back
          </button>
          <strong style={{ fontSize: 13 }}>
            {isPlayground ? "Online Compiler & Playground" : `${problem.uid} · ${problem.title}`}
          </strong>
          {problem && <span className={`pill ${diffClass(problem.difficulty)}`}>{problem.difficulty}</span>}
          {!runnerStatus?.connected && (
            <span className="pill pill-amber" title="Start runner with start.bat or npm run start:runner">
              Runner Offline
            </span>
          )}
        </div>
        <div className="ide-toolbar-right">
          {isPlayground ? (
            <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
              <option value="java">Java 21</option>
              <option value="javascript">JavaScript (Node 22)</option>
              <option value="typescript">TypeScript 5.9</option>
              <option value="sql">SQL (SQLite 3 WASM)</option>
            </select>
          ) : (
            <span className="pill pill-blue">{language.toUpperCase()}</span>
          )}
          {isPlayground && language === "sql" && (
            <select value={datasetId} onChange={(e) => setDatasetId(e.target.value)} aria-label="SQL dataset">
              {datasets.map((ds) => (
                <option key={ds.datasetId} value={ds.datasetId}>{ds.name}</option>
              ))}
            </select>
          )}
          <button className="btn btn-sm btn-ghost" type="button" title="Decrease font" onClick={() => setFontSize((s) => Math.max(11, s - 1))}>A−</button>
          <button className="btn btn-sm btn-ghost" type="button" title="Increase font" onClick={() => setFontSize((s) => Math.min(20, s + 1))}>A+</button>
          <button className="btn btn-sm btn-ghost" type="button" title="Reset starter code" onClick={handleReset}>
            <IconRotateCcw size={13} />
          </button>
          <button className="btn btn-sm btn-ghost" type="button" title="Save snapshot" onClick={handleSave}>
            <IconSave size={13} /> Save
          </button>
          <button className="btn btn-sm" type="button" disabled={running || submitting} onClick={handleRun}>
            <IconPlay size={12} /> {running ? "Running…" : "Run"}
          </button>
          {!isPlayground && (
            <button className="btn btn-sm btn-success" type="button" disabled={running || submitting} onClick={handleSubmit}>
              <IconCheck size={13} /> {submitting ? "Judging…" : "Submit"}
            </button>
          )}
          <button className="icon-btn" type="button" title="Fullscreen workspace" onClick={() => setFullscreen((f) => !f)}>
            {fullscreen ? <IconMinimize size={14} /> : <IconMaximize size={14} />}
          </button>
        </div>
      </div>

      {/* Split Pane */}
      <div className="ide-split" style={{ "--left-pane": `${leftWidth}%` }}>
        {/* Left Pane: Problem / Schema / Editorial / Submissions */}
        <section className="ide-left">
          <div className="ide-tabs">
            <button className={`ide-tab ${leftTab === "problem" ? "active" : ""}`} type="button" onClick={() => setLeftTab("problem")}>
              {isPlayground ? "Guide" : "Problem"}
            </button>
            {activeDataset && (
              <button className={`ide-tab ${leftTab === "schema" ? "active" : ""}`} type="button" onClick={() => setLeftTab("schema")}>
                <IconDatabase size={12} /> Schema
              </button>
            )}
            {!isPlayground && (
              <button className={`ide-tab ${leftTab === "editorial" ? "active" : ""}`} type="button" onClick={() => (editorial ? setLeftTab("editorial") : handleRevealEditorial())}>
                Editorial
              </button>
            )}
            <button className={`ide-tab ${leftTab === "submissions" ? "active" : ""}`} type="button" onClick={() => setLeftTab("submissions")}>
              Submissions
            </button>
          </div>

          <div className="ide-left-scroll">
            {leftTab === "problem" && isPlayground && (
              <div>
                <h2>Sandbox Execution Guide</h2>
                <p style={{ color: "var(--text-secondary)" }}>
                  Experiment freely with <strong>Java 21</strong>, <strong>JavaScript (Node 22)</strong>, <strong>TypeScript 5.9</strong>, or read-only <strong>SQL</strong> against pre-loaded datasets.
                </p>
                <h4>Keyboard Shortcuts</h4>
                <p><kbd>Ctrl</kbd> + <kbd>Enter</kbd> Run code · Drafts auto-save locally per language.</p>
                <h4>Isolation Notice</h4>
                <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                  Code executes inside the standalone <code>runner/server.js</code> process — never inside Express — with scrubbed env vars, memory caps, Node <code>--permission</code> sandbox, and <code>3.5s</code> timeout. SQL runs in an isolated in-memory <strong>SQLite 3 WASM</strong> engine (read-only <code>SELECT</code> / <code>WITH</code>). For public multi-tenant hosting, deploy <code>runner/Dockerfile.runner</code> or Judge0.
                </p>
              </div>
            )}

            {leftTab === "problem" && problem && (
              <div>
                <h2>{problem.title}</h2>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                  <span className={`pill ${diffClass(problem.difficulty)}`}>{problem.difficulty}</span>
                  <span className="pill pill-neutral">{problem.topic}</span>
                  <span className="pill pill-neutral">{problem.problem_type}</span>
                  <span className="pill pill-blue">{`${problem.points} pts`}</span>
                  {problem.is_solved && <span className="pill pill-green">Solved</span>}
                </div>
                <p>{renderRichText(problem.statement)}</p>

                {problem.examples?.length > 0 && (
                  <>
                    <h4>Examples</h4>
                    {problem.examples.map((ex, i) => (
                      <div key={i} className="tc-card">
                        <div><strong>Input:</strong> <span className="mono">{ex.input || "(none)"}</span></div>
                        <div><strong>Output:</strong> <span className="mono">{ex.output}</span></div>
                        {ex.explanation && <div style={{ color: "var(--text-secondary)", marginTop: 3 }}>{ex.explanation}</div>}
                      </div>
                    ))}
                  </>
                )}

                {problem.constraints?.length > 0 && (
                  <>
                    <h4>Constraints</h4>
                    <ul style={{ paddingLeft: 18, margin: "4px 0" }}>
                      {problem.constraints.map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </>
                )}

                {problem.hints?.length > 0 && (
                  <>
                    <h4>Hints</h4>
                    {problem.hints.slice(0, hintIdx).map((h, i) => (
                      <div key={i} className="hint-box" style={{ marginBottom: 6 }}>
                        <IconLightbulb size={15} style={{ color: "var(--violet)", flexShrink: 0 }} />
                        <span>{renderRichText(h)}</span>
                      </div>
                    ))}
                    {hintIdx < problem.hints.length && (
                      <button className="btn btn-sm btn-violet" type="button" onClick={() => setHintIdx((n) => n + 1)}>
                        <IconLightbulb size={13} /> Reveal Hint {hintIdx + 1} / {problem.hints.length}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {leftTab === "schema" && activeDataset && (
              <div>
                <h2>{activeDataset.name}</h2>
                <p style={{ color: "var(--text-secondary)", fontSize: 12.6 }}>{activeDataset.description}</p>
                {activeDataset.tables.map((t) => (
                  <div key={t.name} className="schema-table-box">
                    <div className="schema-table-head">
                      <span>{t.name}</span>
                      <button className="btn btn-sm btn-ghost" type="button" onClick={() => handlePreviewTable(t.name)}>
                        Preview Rows
                      </button>
                    </div>
                    <table className="data-table" style={{ fontSize: 12 }}>
                      <tbody>
                        {t.columns.map((c) => (
                          <tr key={c.name}>
                            <td className="mono"><strong>{c.name}</strong></td>
                            <td className="mono" style={{ color: "var(--fg-cyan)" }}>{c.type}</td>
                            <td style={{ color: "var(--text-secondary)" }}>{c.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}

            {leftTab === "editorial" && editorial && (
              <div>
                <h2>Reference Solution &amp; Compare</h2>
                <p>{renderRichText(editorial.explanation)}</p>
                {editorial.complexity?.time && (
                  <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                    <span className="pill pill-cyan">{`Time: ${editorial.complexity.time}`}</span>
                    <span className="pill pill-violet">{`Space: ${editorial.complexity.space}`}</span>
                  </div>
                )}
                <div className="code-card" style={{ marginBottom: 12 }}>
                  <div className="code-head">
                    <span>Reference ({language})</span>
                    <button
                      className="btn btn-sm btn-ghost"
                      style={{ height: 22 }}
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(editorial.reference_solution)}
                    >
                      <IconCopy size={11} /> Copy
                    </button>
                  </div>
                  <pre className="code-pre">{editorial.reference_solution}</pre>
                </div>
                {editorial.common_mistakes?.length > 0 && (
                  <>
                    <h4>Common Mistakes</h4>
                    <ul style={{ paddingLeft: 18 }}>
                      {editorial.common_mistakes.map((m, i) => <li key={i}>{m}</li>)}
                    </ul>
                  </>
                )}
                <h4>Your Current Draft</h4>
                <div className="code-card">
                  <pre className="code-pre" style={{ maxHeight: 200 }}>{code}</pre>
                </div>
              </div>
            )}

            {leftTab === "submissions" && (
              <div>
                <h2>Saved Submissions</h2>
                {submissions.length ? (
                  submissions.map((s) => (
                    <div key={s.id} className="tc-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <div>
                        <span className={`pill ${statusBadgeClass(s.status)}`}>{s.mode === "saved" ? "SAVED" : s.status}</span>
                        <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4 }}>
                          {s.language.toUpperCase()} · {s.runtime_ms}ms · {s.mode === "submit" ? `${s.passed_count}/${s.total_count} passed` : "draft snapshot"}
                        </div>
                      </div>
                      <button
                        className="btn btn-sm"
                        type="button"
                        onClick={() => {
                          setCode(s.code);
                          onToast("Loaded submission into editor.");
                        }}
                      >
                        Load
                      </button>
                    </div>
                  ))
                ) : (
                  <p style={{ color: "var(--text-secondary)" }}>No submissions yet for this problem.</p>
                )}
              </div>
            )}
          </div>
        </section>

        <div
          className="ide-resizer"
          title="Drag to resize panes"
          onMouseDown={() => { draggingRef.current = true; }}
        />

        {/* Right Pane: CodeMirror Editor + Console */}
        <section className="ide-right">
          <div className="ide-editor-wrap">
            <CodeEditor
              value={code}
              language={language}
              theme={theme}
              fontSize={fontSize}
              onChange={setCode}
              onRunShortcut={handleRun}
            />
          </div>

          <div className="ide-console">
            <div className="ide-tabs" style={{ justifyContent: "space-between" }}>
              <div style={{ display: "flex" }}>
                <button className={`ide-tab ${consoleTab === "output" ? "active" : ""}`} type="button" onClick={() => setConsoleTab("output")}>Output / Errors</button>
                {!isPlayground && (
                  <button className={`ide-tab ${consoleTab === "tests" ? "active" : ""}`} type="button" onClick={() => setConsoleTab("tests")}>
                    Test Cases {result?.totalCount ? `(${result.passedCount}/${result.totalCount})` : ""}
                  </button>
                )}
                {language === "sql" && (
                  <button className={`ide-tab ${consoleTab === "sql" ? "active" : ""}`} type="button" onClick={() => setConsoleTab("sql")}>SQL Table</button>
                )}
                {language !== "sql" && (
                  <button className={`ide-tab ${consoleTab === "input" ? "active" : ""}`} type="button" onClick={() => setConsoleTab("input")}>Custom Input</button>
                )}
              </div>
              {result?.status && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, paddingRight: 8 }}>
                  <span className={`pill ${statusBadgeClass(result.status)}`}>{result.status}</span>
                  {result.runtimeMs !== undefined && (
                    <span className="mono" style={{ fontSize: 11, color: "var(--text-secondary)" }}>{`${result.runtimeMs}ms`}</span>
                  )}
                </div>
              )}
            </div>

            <div className="ide-console-body">
              {consoleTab === "input" && (
                <textarea
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="Enter custom stdin here (used on Run)…"
                  className="mono"
                  style={{ width: "100%", height: "100%", minHeight: 120 }}
                />
              )}

              {consoleTab === "output" && (
                result ? (
                  <>
                    {result.stderr && <pre className="console-pre err">{result.stderr}</pre>}
                    {result.stdout && <pre className="console-pre">{result.stdout}</pre>}
                    {!result.stderr && !result.stdout && <pre className="console-pre" style={{ color: "var(--text-muted)" }}>(no output)</pre>}
                  </>
                ) : (
                  <span style={{ color: "var(--text-muted)" }}>Click Run (Ctrl+Enter) to execute your code.</span>
                )
              )}

              {consoleTab === "tests" && (
                result?.testResults?.length ? (
                  result.testResults.map((tc) => (
                    <div key={tc.index} className={`tc-card ${tc.passed ? "pass" : "fail"}`}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          {tc.passed ? <IconCheckCircle size={13} style={{ color: "var(--success)" }} /> : <IconX size={13} style={{ color: "var(--error)" }} />}
                          {tc.name} {tc.isHidden && <span className="pill pill-neutral">hidden</span>}
                        </strong>
                        <span className="mono" style={{ fontSize: 11, color: "var(--text-secondary)" }}>{tc.runtimeMs ? `${tc.runtimeMs}ms` : ""}</span>
                      </div>
                      {!tc.isHidden && tc.input !== undefined && (
                        <div style={{ marginTop: 4, fontFamily: "var(--font-mono)", fontSize: 11.5 }}>
                          <div>In: {tc.input || "(empty)"}</div>
                          <div>Expected: {tc.expectedOutput}</div>
                          <div>Actual: {tc.actualOutput}</div>
                        </div>
                      )}
                      {tc.isHidden && !tc.passed && (
                        <div style={{ marginTop: 3, fontSize: 11.5, color: "var(--text-secondary)" }}>
                          Hidden edge-case failed. Double-check boundary inputs and formatting.
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <span style={{ color: "var(--text-muted)" }}>
                    Click Run for public checks or Submit to evaluate all {problem?.public_test_cases?.length || 0} public + {problem?.hidden_test_count || 0} hidden test cases.
                  </span>
                )
              )}

              {consoleTab === "sql" && (
                (() => {
                  const tbl = result?.result?.columns?.length ? result.result : tablePreview;
                  if (!tbl || !tbl.columns?.length) {
                    return <span style={{ color: "var(--text-muted)" }}>{result?.stderr || "Run a SELECT query or click Preview Rows in Schema tab."}</span>;
                  }
                  return (
                    <div className="table-wrap">
                      {tablePreview && !result?.result?.columns?.length && (
                        <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginBottom: 4 }}>Preview: <strong>{tablePreview.name}</strong></div>
                      )}
                      <table className="data-table" style={{ fontSize: 12 }}>
                        <thead><tr>{tbl.columns.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
                        <tbody>
                          {tbl.rows.map((r, ri) => (
                            <tr key={ri}>{r.map((val, ci) => <td key={ci}>{val === null ? <span style={{ color: "var(--text-muted)" }}>NULL</span> : String(val)}</td>)}</tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
