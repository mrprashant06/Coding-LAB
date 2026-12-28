import React, { useState } from "react";
import {
  IconBrain,
  IconCheck,
  IconClock,
  IconCode,
  IconLayers,
  IconPlay,
  IconSliders,
  IconZap,
  SUBJECT_ICONS,
  SUBJECT_META,
} from "./Icons";
import { formatBlueprint } from "../utils/format";

const ALL_SUBJECTS = [
  "Aptitude",
  "MySQL",
  "Core Java",
  "Advanced Java",
  "JavaScript",
  "TypeScript",
  "Web Basics",
];

const SPRINT_MAP = {
  MySQL: "sprint-mysql",
  "Core Java": "sprint-core-java",
  "Advanced Java": "sprint-adv-java",
  "Web Basics": "sprint-web",
  Aptitude: "sprint-aptitude",
};

const CODING_LANG_MAP = {
  MySQL: "sql",
  "Core Java": "java",
  JavaScript: "javascript",
  TypeScript: "typescript",
};

function PresetRow({ p, onStartPreset }) {
  const pillStyle =
    p.id === "gate-cs-65"
      ? "pill-red"
      : p.group === "full"
        ? "pill-blue"
        : p.group === "half"
          ? "pill-cyan"
          : p.group === "trainer"
            ? "pill-violet"
            : p.group === "subject"
              ? "pill-green"
              : "pill-amber";

  const markingText = p.weighted
    ? "+1/−0.33 & +2/−0.67"
    : p.marks_wrong > 0
      ? `+${p.marks_correct} / −${p.marks_wrong}`
      : `+${p.marks_correct} / No neg.`;

  return (
    <article className="preset-item">
      <div className="preset-top">
        <span className={`pill ${pillStyle}`}>{p.badge}</span>
        <span className="pill pill-neutral tabular">
          <IconClock size={11} />
          {p.duration_minutes > 0 ? `${p.duration_minutes} min` : "Untimed"}
        </span>
      </div>
      <h3 className="preset-title">{p.name}</h3>
      <p className="preset-desc">{p.description}</p>
      <div className="preset-specs">
        <span className="spec-chip">{p.total_questions} Qs</span>
        <span className="spec-chip">{markingText}</span>
      </div>
      <div className="preset-subjects">{formatBlueprint(p.blueprint)}</div>
      <div className="preset-actions">
        <button
          className="btn btn-primary btn-sm"
          style={{ flex: 1 }}
          type="button"
          onClick={() =>
            onStartPreset(p.id, p.group === "subject" ? "practice" : p.group === "trainer" ? "thinking" : "exam")
          }
        >
          <IconPlay size={12} />
          {p.group === "trainer" ? "Start Trainer" : p.group === "subject" ? "Start Practice" : "Start Exam"}
        </button>
        {p.group !== "trainer" && p.group !== "subject" && (
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            title="Practice mode with instant answers & hints"
            onClick={() => onStartPreset(p.id, "practice")}
          >
            Practice
          </button>
        )}
      </div>
    </article>
  );
}

export default function LobbyView({
  mode = "mocks", // "mocks" | "subjects" | "builder"
  meta,
  analytics,
  onStartPreset,
  onStartCustom,
  onOpenCodingFilter,
  onNavigate,
}) {
  const [custom, setCustom] = useState({
    subjects: [...ALL_SUBJECTS],
    total_questions: 50,
    duration_minutes: 50,
    difficulty: "",
    mode: "exam",
    marks_wrong: 0.25,
  });

  const subjStats = Object.fromEntries((analytics?.subjects || []).map((s) => [s.subject, s]));
  const presets = meta?.presets || [];

  const fullMocks = presets.filter((p) => p.group === "full");
  const halfMocks = presets.filter((p) => p.group === "half");
  const companyMocks = presets.filter((p) => p.group === "company");
  const subjectSprints = presets.filter((p) => p.group === "subject");
  const trainers = presets.filter((p) => p.group === "trainer");

  const toggleSubject = (s) => {
    setCustom((prev) => ({
      ...prev,
      subjects: prev.subjects.includes(s) ? prev.subjects.filter((x) => x !== s) : [...prev.subjects, s],
    }));
  };

  const handlePracticeSubject = (subj) => {
    if (SPRINT_MAP[subj]) {
      onStartPreset(SPRINT_MAP[subj], "practice");
    } else {
      onStartCustom({
        subjects: [subj],
        total_questions: 20,
        duration_minutes: 20,
        difficulty: "",
        mode: "practice",
        marks_wrong: 0,
      });
    }
  };

  const renderSubjectTable = () => (
    <section className="panel" style={{ marginBottom: 16 }}>
      <div className="panel-head">
        <h2>
          <IconLayers size={15} /> Tracks &amp; Languages
        </h2>
        <span className="pill pill-neutral tabular">{`${meta?.subjects?.length || 0} subjects · ${meta?.total_questions || 0} MCQs`}</span>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Language / Track</th>
              <th>Coverage</th>
              <th>MCQs</th>
              <th>Accuracy</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(meta?.subjects || []).map((s) => {
              const st = subjStats[s.subject] || {};
              const acc = st.accuracy || 0;
              const solved = (st.correct || 0) + (st.wrong || 0);
              const SIcon = SUBJECT_ICONS[s.subject] || IconLayers;
              const info = SUBJECT_META[s.subject] || { color: "#5B8CFF", desc: "Targeted MCQ practice." };
              const codingLang = CODING_LANG_MAP[s.subject];
              return (
                <tr key={s.subject}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <SIcon size={15} style={{ color: info.color, flexShrink: 0 }} />
                      <strong>{s.subject}</strong>
                    </div>
                  </td>
                  <td style={{ color: "var(--text-secondary)", fontSize: 12.2 }}>{info.desc}</td>
                  <td className="mono">{s.count}</td>
                  <td style={{ minWidth: 140 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="progress-track" style={{ flex: 1 }}>
                        <div className="progress-fill" style={{ width: `${acc}%`, background: info.color }} />
                      </div>
                      <span className="mono" style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                        {solved > 0 ? `${acc}%` : "—"}
                      </span>
                    </div>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="btn btn-sm btn-primary"
                        type="button"
                        onClick={() => handlePracticeSubject(s.subject)}
                      >
                        MCQ Drill
                      </button>
                      {codingLang && onOpenCodingFilter && (
                        <button
                          className="btn btn-sm btn-ghost"
                          type="button"
                          onClick={() => onOpenCodingFilter({ language: codingLang })}
                        >
                          <IconCode size={12} /> Code
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );

  const renderPresetSections = () => (
    <>
      <div className="group-label">
        <span>Full Mock Tests</span>
        <span>100 Q · 100 Min</span>
      </div>
      <div className="preset-grid">
        {fullMocks.map((p) => (
          <PresetRow key={p.id} p={p} onStartPreset={onStartPreset} />
        ))}
      </div>

      <div className="group-label">
        <span>Half Mock Tests</span>
        <span>50 Q · 50 Min</span>
      </div>
      <div className="preset-grid">
        {halfMocks.map((p) => (
          <PresetRow key={p.id} p={p} onStartPreset={onStartPreset} />
        ))}
      </div>

      <div className="group-label">
        <span>Company-Specific &amp; GATE Exams</span>
        <span>Practice patterns · not official past papers</span>
      </div>
      <div className="preset-grid">
        {companyMocks.map((p) => (
          <PresetRow key={p.id} p={p} onStartPreset={onStartPreset} />
        ))}
      </div>

      <div className="group-label">
        <span>Subject Sprint Tests</span>
        <span>Instant feedback &amp; hints</span>
      </div>
      <div className="preset-grid">
        {subjectSprints.map((p) => (
          <PresetRow key={p.id} p={p} onStartPreset={onStartPreset} />
        ))}
      </div>

      <div className="group-label">
        <span>Thinking Capacity Trainer</span>
        <span>Untimed deep practice</span>
      </div>
      <div className="preset-grid">
        {trainers.map((p) => (
          <PresetRow key={p.id} p={p} onStartPreset={onStartPreset} />
        ))}
      </div>
    </>
  );

  const renderBuilder = () => (
    <div className="builder-grid">
      <div className="panel">
        <div className="panel-head">
          <h3>1. Choose Subjects</h3>
          <span className="pill pill-neutral tabular">{`${custom.subjects.length}/${ALL_SUBJECTS.length}`}</span>
        </div>
        <div className="panel-body">
          <div className="chip-row">
            {ALL_SUBJECTS.map((s) => {
              const active = custom.subjects.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  className={`chip-toggle ${active ? "selected" : ""}`}
                  onClick={() => toggleSubject(s)}
                >
                  {active && <IconCheck size={12} />}
                  {s}
                </button>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
            <button
              className="btn btn-sm btn-ghost"
              type="button"
              onClick={() => setCustom((prev) => ({ ...prev, subjects: [...ALL_SUBJECTS] }))}
            >
              Select All
            </button>
            <button
              className="btn btn-sm btn-ghost"
              type="button"
              onClick={() => setCustom((prev) => ({ ...prev, subjects: [] }))}
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>2. Format &amp; Difficulty</h3>
        </div>
        <div className="panel-body">
          <div className="form-grid">
            <label className="field">
              Questions (5–150)
              <input
                type="number"
                min="5"
                max="150"
                value={custom.total_questions}
                onChange={(e) => setCustom({ ...custom, total_questions: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              Duration (min, 0=off)
              <input
                type="number"
                min="0"
                max="240"
                value={custom.duration_minutes}
                onChange={(e) => setCustom({ ...custom, duration_minutes: Number(e.target.value) })}
              />
            </label>
            <label className="field" style={{ gridColumn: "1 / -1" }}>
              Difficulty Level
              <select
                value={custom.difficulty}
                onChange={(e) => setCustom({ ...custom, difficulty: e.target.value })}
              >
                <option value="">Mixed (All levels)</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>3. Mode &amp; Scoring</h3>
        </div>
        <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <label className="field">
            Exam Mode
            <select value={custom.mode} onChange={(e) => setCustom({ ...custom, mode: e.target.value })}>
              <option value="exam">Strict CBT Exam (answers hidden)</option>
              <option value="practice">Practice Mode (instant feedback &amp; hints)</option>
              <option value="thinking">Thinking Mode (untimed coaching)</option>
            </select>
          </label>
          <label className="field">
            Negative Marking Rule
            <select
              value={custom.marks_wrong}
              onChange={(e) => setCustom({ ...custom, marks_wrong: Number(e.target.value) })}
            >
              <option value="0">No Negative Marking (+1 / 0)</option>
              <option value="0.25">Standard Penalty (+1 / −0.25)</option>
              <option value="0.33">GATE 1-Mark Penalty (+1 / −0.33)</option>
            </select>
          </label>
          <button
            className="btn btn-primary"
            type="button"
            style={{ marginTop: 4, width: "100%" }}
            onClick={() => onStartCustom(custom)}
          >
            <IconPlay size={13} />
            Launch Custom Test
          </button>
        </div>
      </div>
    </div>
  );

  if (mode === "subjects") {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1>Programming Languages &amp; Subject Tracks</h1>
            <p>Launch targeted MCQ sprints or open hands-on coding exercises for MySQL, Java, JavaScript, and TypeScript.</p>
          </div>
          <button className="btn btn-violet btn-sm" type="button" onClick={() => onStartPreset("thinking-trainer", "thinking")}>
            <IconBrain size={14} /> Thinking Trainer
          </button>
        </div>
        {renderSubjectTable()}
        <div className="group-label">
          <span>Subject Sprint Tests &amp; Thinking Trainer</span>
          <span>Instant explanations &amp; hints</span>
        </div>
        <div className="preset-grid">
          {[...subjectSprints, ...trainers].map((p) => (
            <PresetRow key={p.id} p={p} onStartPreset={onStartPreset} />
          ))}
        </div>
      </div>
    );
  }

  if (mode === "builder") {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1>Custom Mock Test Builder</h1>
            <p>Assemble a tailored CBT exam across any combination of the 7 technical and aptitude subjects.</p>
          </div>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => onNavigate("strategy")}>
            <IconZap size={13} /> EV Calculator
          </button>
        </div>
        {renderBuilder()}
      </div>
    );
  }

  // Default: mocks / timed CBT arena directory
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Timed CBT Mock Tests</h1>
          <p>{presets.length} blueprints covering 100Q/100m, 50Q/50m, GATE CS weighted scoring, company practice sets &amp; sprints.</p>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => onNavigate("builder")}>
            <IconSliders size={13} /> Custom Builder
          </button>
          <button className="btn btn-violet btn-sm" type="button" onClick={() => onStartPreset("thinking-trainer", "thinking")}>
            <IconBrain size={13} /> Thinking Trainer
          </button>
        </div>
      </div>
      {renderPresetSections()}
    </div>
  );
}
