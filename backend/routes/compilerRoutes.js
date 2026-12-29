const express = require("express");
const CodingProblem = require("../models/CodingProblem");
const CodingSubmission = require("../models/CodingSubmission");
const SqlDataset = require("../models/SqlDataset");
const { createRateLimiter } = require("../middleware/rateLimit");
const { recordActivity } = require("../services/activityService");
const { requireAuth, optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();
const execLimiter = createRateLimiter({ windowMs: 60_000, max: 35 });

const RUNNER_URL = process.env.RUNNER_URL || "http://127.0.0.1:5055";
const RUNNER_SECRET = process.env.RUNNER_SECRET || "";

async function callRunner(payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 16_000);
  try {
    const res = await fetch(`${RUNNER_URL}/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(RUNNER_SECRET ? { "x-runner-secret": RUNNER_SECRET } : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Runner service responded with ${res.status}`);
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      return { status: "Time Limit Exceeded", stderr: "Execution service timed out.", testResults: [] };
    }
    throw new Error(
      `Isolated code runner (${RUNNER_URL}) is unreachable. Start it with 'start.bat' or 'npm run start:runner'. (${err.message})`
    );
  } finally {
    clearTimeout(timeout);
  }
}

// GET /api/compiler/health
router.get("/health", async (_req, res) => {
  try {
    const r = await fetch(`${RUNNER_URL}/health`, { signal: AbortSignal.timeout(2500) });
    const data = await r.json();
    return res.json({ connected: r.ok, runner: data });
  } catch (err) {
    return res.json({
      connected: false,
      error: `Runner not reachable at ${RUNNER_URL}`,
      hint: "Run `npm run start:runner` or launch via start.bat",
    });
  }
});

// POST /api/compiler/sql-preview
router.post("/sql-preview", execLimiter, async (req, res, next) => {
  try {
    const { datasetId, tableName } = req.body || {};
    const ds = await SqlDataset.findOne({ datasetId }).lean();
    if (!ds) return res.status(404).json({ error: "SQL dataset not found." });
    const out = await callRunner({
      language: "sql",
      datasetSql: `${ds.schemaSql}\n${ds.seedSql}`,
      previewTable: tableName,
    });
    return res.json(out);
  } catch (err) {
    return next(err);
  }
});

// POST /api/compiler/run (sample / custom input — NEVER exposes hidden test cases)
router.post("/run", optionalAuth, execLimiter, async (req, res, next) => {
  try {
    const { language, code, stdin = "", problemId = null, datasetId = null } = req.body || {};
    if (!code || !String(code).trim()) {
      return res.status(400).json({ error: "Code cannot be empty." });
    }
    if (!language) return res.status(400).json({ error: "language is required." });

    let testCases = [];
    let datasetSql = "";
    let schemaSql = "";

    if (problemId) {
      const p = await CodingProblem.findById(problemId).lean();
      if (!p) return res.status(404).json({ error: "Coding problem not found." });
      testCases = (p.testCases || []).filter((tc) => !tc.isHidden);
      if (p.datasetId) {
        const ds = await SqlDataset.findOne({ datasetId: p.datasetId }).lean();
        if (ds) { schemaSql = ds.schemaSql; datasetSql = `${ds.schemaSql}\n${ds.seedSql}`; }
      }
    } else if (datasetId) {
      const ds = await SqlDataset.findOne({ datasetId }).lean();
      if (ds) { schemaSql = ds.schemaSql; datasetSql = `${ds.schemaSql}\n${ds.seedSql}`; }
    }

    const result = await callRunner({
      language,
      code,
      stdin,
      datasetSql,
      schemaSql,
      testCases,
      mode: "run",
    });

    if (req.user?._id && (language === "sql" || language === "mysql")) {
      await recordActivity(req.user._id, { sqlQueriesRun: 1 });
    }
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

// POST /api/compiler/submit (authenticated — judges public + hidden tests, saves submission history & activity)
router.post("/submit", requireAuth, execLimiter, async (req, res, next) => {
  try {
    const { language, code, problemId, notes = "" } = req.body || {};
    if (!code || !String(code).trim()) {
      return res.status(400).json({ error: "Code cannot be empty." });
    }
    if (!problemId) {
      return res.status(400).json({ error: "problemId is required for submission." });
    }

    const p = await CodingProblem.findById(problemId).lean();
    if (!p) return res.status(404).json({ error: "Coding problem not found." });

    let datasetSql = "";
    let schemaSql = "";
    if (p.datasetId) {
      const ds = await SqlDataset.findOne({ datasetId: p.datasetId }).lean();
      if (ds) { schemaSql = ds.schemaSql; datasetSql = `${ds.schemaSql}\n${ds.seedSql}`; }
    }

    const result = await callRunner({
      language: language || p.language,
      code,
      datasetSql,
      schemaSql,
      testCases: p.testCases || [],
      mode: "submit",
    });

    // Check if this is the first time solving this problem for this user
    const prevAccepted = await CodingSubmission.exists({
      userId: req.user._id,
      problemId: p._id,
      status: "Accepted",
      mode: "submit",
    });

    const sub = await CodingSubmission.create({
      userId: req.user._id,
      problemId: p._id,
      problemUid: p.uid,
      problemTitle: p.title,
      language: p.language,
      code,
      status: result.status || "Runtime Error",
      passedCount: result.passedCount || 0,
      totalCount: result.totalCount || (p.testCases || []).length,
      runtimeMs: result.runtimeMs || 0,
      stderrPreview: String(result.stderr || "").slice(0, 600),
      notes: String(notes || "").slice(0, 500),
      mode: "submit",
    });

    await recordActivity(req.user._id, {
      codeSubmissions: 1,
      sqlQueriesRun: p.language === "sql" ? 1 : 0,
      problemsSolved: result.status === "Accepted" && !prevAccepted ? 1 : 0,
    });

    return res.json({
      ...result,
      submissionId: String(sub._id),
      referenceSolution: result.status === "Accepted" ? p.referenceSolution : undefined,
      explanation: result.status === "Accepted" ? p.explanation : undefined,
      complexity: result.status === "Accepted" ? p.complexity : undefined,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/compiler/save (authenticated — save personal snippet / draft solution)
router.post("/save", requireAuth, async (req, res, next) => {
  try {
    const { language, code, problemId = null, title = "Saved Snippet", notes = "" } = req.body || {};
    if (!code || !language) return res.status(400).json({ error: "language and code are required." });

    let problemUid = "PLAYGROUND";
    let problemTitle = title;
    if (problemId) {
      const p = await CodingProblem.findById(problemId, { uid: 1, title: 1 }).lean();
      if (p) {
        problemUid = p.uid;
        problemTitle = p.title;
      }
    }

    const saved = await CodingSubmission.create({
      userId: req.user._id,
      problemId: problemId || null,
      problemUid,
      problemTitle,
      language,
      code,
      status: "Partial Accepted",
      mode: "saved",
      notes: String(notes || "").slice(0, 500),
    });

    return res.status(201).json({ id: String(saved._id), savedAt: saved.createdAt });
  } catch (err) {
    return next(err);
  }
});

// GET /api/compiler/submissions (authenticated, scoped to current user)
router.get("/submissions", requireAuth, async (req, res, next) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.problemId) filter.problemId = req.query.problemId;
    if (req.query.language) filter.language = req.query.language;
    const limit = Math.min(Math.max(parseInt(req.query.limit || "40", 10) || 40, 1), 100);

    const rows = await CodingSubmission.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    res.json({
      submissions: rows.map((s) => ({
        id: String(s._id),
        problem_id: s.problemId ? String(s.problemId) : null,
        problem_uid: s.problemUid,
        problem_title: s.problemTitle,
        language: s.language,
        code: s.code,
        status: s.status,
        passed_count: s.passedCount,
        total_count: s.totalCount,
        runtime_ms: s.runtimeMs,
        stderr_preview: s.stderrPreview,
        mode: s.mode,
        notes: s.notes,
        created_at: s.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
