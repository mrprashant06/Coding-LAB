const express = require("express");
const CodingProblem = require("../models/CodingProblem");
const CodingSubmission = require("../models/CodingSubmission");
const SqlDataset = require("../models/SqlDataset");
const { optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getStatusMap(userId) {
  if (!userId) return new Map();
  const rows = await CodingSubmission.aggregate([
    { $match: { userId, problemId: { $ne: null }, mode: "submit" } },
    {
      $group: {
        _id: "$problemId",
        statuses: { $addToSet: "$status" },
        attempts: { $sum: 1 },
      },
    },
  ]);
  const map = new Map();
  for (const r of rows) {
    const solved = r.statuses.includes("Accepted");
    map.set(String(r._id), { status: solved ? "solved" : "attempted", attempts: r.attempts });
  }
  return map;
}

// GET /api/coding/problems
router.get("/problems", optionalAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.language) filter.language = String(req.query.language).toLowerCase();
    if (req.query.topic) filter.topic = String(req.query.topic);
    if (req.query.difficulty) filter.difficulty = String(req.query.difficulty);
    if (req.query.type) filter.problemType = String(req.query.type);
    if (req.query.company) filter.companyTags = String(req.query.company);
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(String(req.query.search)), "i");
      filter.$or = [{ title: rx }, { topic: rx }, { uid: rx }, { tags: rx }];
    }

    const page = Math.max(parseInt(req.query.page || "1", 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || "60", 10) || 60, 1), 100);
    const statusFilter = String(req.query.status || "").toLowerCase();

    const [docs, statusMap] = await Promise.all([
      CodingProblem.find(filter)
        .select("-testCases -referenceSolution -explanation -commonMistakes")
        .sort({ uid: 1 })
        .lean(),
      getStatusMap(req.user?._id || null),
    ]);

    let items = docs.map((p) => {
      const st = statusMap.get(String(p._id)) || { status: "unsolved", attempts: 0 };
      return {
        id: String(p._id),
        uid: p.uid,
        slug: p.slug,
        title: p.title,
        language: p.language,
        problem_type: p.problemType,
        topic: p.topic,
        subtopic: p.subtopic,
        difficulty: p.difficulty,
        tags: p.tags,
        company_tags: p.companyTags,
        estimated_minutes: p.estimatedMinutes,
        points: p.points,
        dataset_id: p.datasetId,
        user_status: st.status,
        attempts_count: st.attempts,
      };
    });

    if (["solved", "attempted", "unsolved"].includes(statusFilter)) {
      items = items.filter((p) => p.user_status === statusFilter);
    }

    const total = items.length;
    const paged = items.slice((page - 1) * limit, page * limit);
    res.json({ total, page, limit, problems: paged });
  } catch (err) {
    next(err);
  }
});

// GET /api/coding/daily — deterministic daily rotation from real MongoDB problems
router.get("/daily", optionalAuth, async (req, res, next) => {
  try {
    const all = await CodingProblem.find({ isDailyPool: true })
      .select("-testCases -referenceSolution -explanation -commonMistakes")
      .sort({ uid: 1 })
      .lean();
    if (!all.length) return res.json({ problem: null });
    const dayNumber = Math.floor(Date.now() / 86_400_000);
    const pick = all[dayNumber % all.length];
    const statusMap = await getStatusMap(req.user?._id || null);
    const st = statusMap.get(String(pick._id)) || { status: "unsolved", attempts: 0 };
    return res.json({
      date: new Date().toISOString().slice(0, 10),
      problem: {
        id: String(pick._id),
        uid: pick.uid,
        slug: pick.slug,
        title: pick.title,
        language: pick.language,
        problem_type: pick.problemType,
        topic: pick.topic,
        difficulty: pick.difficulty,
        estimated_minutes: pick.estimatedMinutes,
        points: pick.points,
        user_status: st.status,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/coding/datasets
router.get("/datasets", async (_req, res, next) => {
  try {
    const docs = await SqlDataset.find().sort({ datasetId: 1 }).lean();
    res.json({ datasets: docs });
  } catch (err) {
    next(err);
  }
});

// GET /api/coding/problems/:slugOrUid — hides hidden tests & reference solution until authorized reveal/accept
router.get("/problems/:slugOrUid", optionalAuth, async (req, res, next) => {
  try {
    const key = req.params.slugOrUid;
    const p = await CodingProblem.findOne({ $or: [{ slug: key }, { uid: key }] }).lean();
    if (!p) return res.status(404).json({ error: "Coding problem not found." });

    const [solved, dataset] = await Promise.all([
      req.user?._id
        ? CodingSubmission.exists({ userId: req.user._id, problemId: p._id, status: "Accepted", mode: "submit" })
        : Promise.resolve(false),
      p.datasetId ? SqlDataset.findOne({ datasetId: p.datasetId }).lean() : null,
    ]);

    const revealSolution = req.query.reveal === "true" || Boolean(solved);
    const publicCases = (p.testCases || [])
      .filter((tc) => !tc.isHidden)
      .map((tc, i) => ({
        index: i + 1,
        name: tc.name,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        orderSensitive: tc.orderSensitive,
      }));
    const hiddenCount = (p.testCases || []).filter((tc) => tc.isHidden).length;

    return res.json({
      id: String(p._id),
      uid: p.uid,
      slug: p.slug,
      title: p.title,
      language: p.language,
      problem_type: p.problemType,
      topic: p.topic,
      subtopic: p.subtopic,
      difficulty: p.difficulty,
      statement: p.statement,
      constraints: p.constraints,
      examples: p.examples,
      hints: p.hints,
      starter_code: p.starterCode,
      learning_outcome: p.learningOutcome,
      tags: p.tags,
      company_tags: p.companyTags,
      estimated_minutes: p.estimatedMinutes,
      points: p.points,
      dataset,
      public_test_cases: publicCases,
      hidden_test_count: hiddenCount,
      is_solved: Boolean(solved),
      editorial: revealSolution
        ? {
            reference_solution: p.referenceSolution,
            explanation: p.explanation,
            complexity: p.complexity,
            common_mistakes: p.commonMistakes,
          }
        : null,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
