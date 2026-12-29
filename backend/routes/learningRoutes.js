const express = require("express");
const LearningPath = require("../models/LearningPath");
const LearningProgress = require("../models/LearningProgress");
const UserActivity = require("../models/UserActivity");
const Achievement = require("../models/Achievement");
const CodingProblem = require("../models/CodingProblem");
const CodingSubmission = require("../models/CodingSubmission");
const Attempt = require("../models/Attempt");
const Bookmark = require("../models/Bookmark");
const { requireAuth, optionalAuth } = require("../middleware/authMiddleware");
const { recordActivity, computeStreak, evaluateAchievements, ACHIEVEMENT_DEFS } = require("../services/activityService");

const router = express.Router();

// GET /api/learning/paths (public structure; personalized completion flags when signed in)
router.get("/paths", optionalAuth, async (req, res, next) => {
  try {
    const uid = req.user?._id || null;
    const [paths, progresses] = await Promise.all([
      LearningPath.find().sort({ language: 1 }).lean(),
      uid ? LearningProgress.find({ userId: uid }).lean() : Promise.resolve([]),
    ]);
    const progMap = new Map(progresses.map((p) => [p.pathSlug, p]));

    const result = paths.map((lp) => {
      const prog = progMap.get(lp.slug);
      const doneSet = new Set(prog?.completedModuleIds || []);
      const totalModules = lp.modules.length;
      const doneCount = lp.modules.filter((m) => doneSet.has(m.moduleId)).length;
      const nextMod = lp.modules.find((m) => !doneSet.has(m.moduleId)) || lp.modules[lp.modules.length - 1];
      return {
        slug: lp.slug,
        title: lp.title,
        language: lp.language,
        description: lp.description,
        estimated_hours: lp.estimatedHours,
        total_modules: totalModules,
        completed_modules: doneCount,
        progress_pct: totalModules ? Math.round((doneCount / totalModules) * 100) : 0,
        last_module_id: prog?.lastModuleId || null,
        next_module_title: nextMod?.title || "",
        modules: lp.modules.map((m) => ({
          ...m,
          completed: doneSet.has(m.moduleId),
        })),
      };
    });

    res.json({ paths: result });
  } catch (err) {
    next(err);
  }
});

// POST /api/learning/paths/:slug/toggle (authenticated)
router.post("/paths/:slug/toggle", requireAuth, async (req, res, next) => {
  try {
    const moduleId = String(req.body?.moduleId || "").trim();
    if (!moduleId) return res.status(400).json({ error: "moduleId is required." });

    const lp = await LearningPath.findOne({ slug: req.params.slug }).lean();
    if (!lp) return res.status(404).json({ error: "Learning path not found." });
    if (!lp.modules.some((m) => m.moduleId === moduleId)) {
      return res.status(404).json({ error: "Module not found in learning path." });
    }

    let prog = await LearningProgress.findOne({ userId: req.user._id, pathSlug: lp.slug });
    if (!prog) prog = new LearningProgress({ userId: req.user._id, pathSlug: lp.slug, completedModuleIds: [] });

    const idx = prog.completedModuleIds.indexOf(moduleId);
    let completed = false;
    if (idx >= 0) {
      prog.completedModuleIds.splice(idx, 1);
    } else {
      prog.completedModuleIds.push(moduleId);
      prog.lastModuleId = moduleId;
      completed = true;
      await recordActivity(req.user._id, { lessonsCompleted: 1 });
    }
    await prog.save();

    return res.json({
      slug: lp.slug,
      moduleId,
      completed,
      completed_modules: prog.completedModuleIds.length,
      total_modules: lp.modules.length,
      progress_pct: Math.round((prog.completedModuleIds.length / lp.modules.length) * 100),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/learning/achievements (authenticated)
router.get("/achievements", requireAuth, async (req, res, next) => {
  try {
    await evaluateAchievements(req.user._id);
    const unlocked = await Achievement.find({ userId: req.user._id }).lean();
    const map = new Map(unlocked.map((a) => [a.key, a.unlockedAt]));
    res.json({
      unlocked_count: unlocked.length,
      total_count: ACHIEVEMENT_DEFS.length,
      achievements: ACHIEVEMENT_DEFS.map((d) => ({
        ...d,
        unlocked: map.has(d.key),
        unlocked_at: map.get(d.key) || null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/learning/dashboard (authenticated — real per-user activity & recommendations)
router.get("/dashboard", requireAuth, async (req, res, next) => {
  try {
    const uid = req.user._id;
    const [streak, activities, distinctSolved, recentSubs, lastExam, bookmarksCnt, unattemptedProblems] =
      await Promise.all([
        computeStreak(uid),
        UserActivity.find({ userId: uid }).lean(),
        CodingSubmission.aggregate([
          { $match: { userId: uid, status: "Accepted", mode: "submit", problemUid: { $ne: "PLAYGROUND" } } },
          { $group: { _id: "$problemUid" } },
        ]),
        CodingSubmission.find({ userId: uid, mode: "submit" }).sort({ createdAt: -1 }).limit(5).select("-code").lean(),
        Attempt.findOne({ userId: uid, status: "submitted" }).sort({ createdAt: -1 }).select("presetName score maxScore accuracy submittedAt").lean(),
        Bookmark.countDocuments({ userId: uid }),
        CodingProblem.find().select("uid slug title language difficulty topic").sort({ uid: 1 }).limit(6).lean(),
      ]);

    const solvedUids = new Set(distinctSolved.map((r) => r._id));
    const totalSqlQueries = activities.reduce((s, r) => s + (r.sqlQueriesRun || 0), 0);
    const totalTestsPassed = await CodingSubmission.aggregate([
      { $match: { userId: uid, mode: "submit" } },
      { $group: { _id: null, passed: { $sum: "$passedCount" } } },
    ]);

    const recommended = unattemptedProblems
      .filter((p) => !solvedUids.has(p.uid))
      .slice(0, 4)
      .map((p) => ({ uid: p.uid, slug: p.slug, title: p.title, language: p.language, difficulty: p.difficulty, topic: p.topic }));

    res.json({
      problems_solved: distinctSolved.length,
      coding_streak: streak.current,
      longest_streak: streak.longest,
      active_days: streak.activeDays,
      sql_queries_executed: totalSqlQueries,
      tests_passed: totalTestsPassed[0]?.passed || 0,
      bookmarks_count: bookmarksCnt,
      recent_submissions: recentSubs.map((s) => ({
        id: String(s._id),
        problem_uid: s.problemUid,
        problem_title: s.problemTitle,
        language: s.language,
        status: s.status,
        runtime_ms: s.runtimeMs,
        created_at: s.createdAt,
      })),
      last_exam: lastExam
        ? {
            id: String(lastExam._id),
            preset_name: lastExam.presetName,
            score: lastExam.score,
            max_score: lastExam.maxScore,
            accuracy: lastExam.accuracy,
            submitted_at: lastExam.submittedAt,
          }
        : null,
      recommended_problems: recommended,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
