const express = require("express");
const Attempt = require("../models/Attempt");
const { SUBJECT_ORDER } = require("../config/presets");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();
router.use(requireAuth);

// GET /api/analytics — user-scoped MongoDB aggregation pipelines
router.get("/", async (req, res, next) => {
  try {
    const uid = req.user._id;
    const [attempts, subjAgg, topicAgg] = await Promise.all([
      Attempt.find({ userId: uid, status: "submitted" })
        .sort({ createdAt: 1 })
        .select("presetName mode score maxScore accuracy correctCount wrongCount unansweredCount totalQuestions timeTakenSeconds submittedAt")
        .lean(),
      Attempt.aggregate([
        { $match: { userId: uid, status: "submitted" } },
        { $unwind: "$answers" },
        {
          $lookup: {
            from: "questions",
            localField: "answers.questionId",
            foreignField: "_id",
            as: "q",
          },
        },
        { $unwind: "$q" },
        {
          $group: {
            _id: "$q.subject",
            seen: { $sum: 1 },
            correct: { $sum: { $cond: [{ $eq: ["$answers.isCorrect", true] }, 1, 0] } },
            wrong: { $sum: { $cond: [{ $eq: ["$answers.isCorrect", false] }, 1, 0] } },
            skipped: { $sum: { $cond: [{ $eq: ["$answers.selectedOption", null] }, 1, 0] } },
            avgTime: {
              $avg: {
                $cond: [{ $gt: ["$answers.timeSpentSeconds", 0] }, "$answers.timeSpentSeconds", null],
              },
            },
          },
        },
      ]),
      Attempt.aggregate([
        { $match: { userId: uid, status: "submitted" } },
        { $unwind: "$answers" },
        { $match: { "answers.selectedOption": { $ne: null } } },
        {
          $lookup: {
            from: "questions",
            localField: "answers.questionId",
            foreignField: "_id",
            as: "q",
          },
        },
        { $unwind: "$q" },
        {
          $group: {
            _id: { subject: "$q.subject", topic: "$q.topic" },
            correct: { $sum: { $cond: [{ $eq: ["$answers.isCorrect", true] }, 1, 0] } },
            wrong: { $sum: { $cond: [{ $eq: ["$answers.isCorrect", false] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const totalAttempts = attempts.length;
    const totalCorrect = attempts.reduce((s, r) => s + (r.correctCount || 0), 0);
    const totalWrong = attempts.reduce((s, r) => s + (r.wrongCount || 0), 0);
    const totalAnswered = totalCorrect + totalWrong;
    const overallAccuracy = totalAnswered ? Number(((totalCorrect / totalAnswered) * 100).toFixed(1)) : 0;
    const bestScorePct = attempts.reduce((best, r) => {
      const pct = r.maxScore > 0 ? Number(((r.score / r.maxScore) * 100).toFixed(1)) : 0;
      return Math.max(best, pct);
    }, 0);
    const totalTime = attempts.reduce((s, r) => s + (r.timeTakenSeconds || 0), 0);

    const subjMap = new Map(subjAgg.map((r) => [r._id, r]));
    const subjects = SUBJECT_ORDER.map((subj) => {
      const row = subjMap.get(subj) || { seen: 0, correct: 0, wrong: 0, skipped: 0, avgTime: 0 };
      const attCnt = row.correct + row.wrong;
      return {
        subject: subj,
        seen: row.seen,
        correct: row.correct,
        wrong: row.wrong,
        skipped: row.skipped,
        accuracy: attCnt ? Number(((row.correct / attCnt) * 100).toFixed(1)) : 0,
        avg_time_seconds: row.avgTime ? Number(row.avgTime.toFixed(1)) : 0,
      };
    });

    const weakTopics = topicAgg
      .map((r) => {
        const attCnt = r.correct + r.wrong;
        return {
          subject: r._id.subject,
          topic: r._id.topic,
          correct: r.correct,
          wrong: r.wrong,
          accuracy: attCnt ? Number(((r.correct / attCnt) * 100).toFixed(1)) : 0,
        };
      })
      .filter((t) => t.correct + t.wrong >= 1 && t.accuracy < 75)
      .sort((a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong)
      .slice(0, 8);

    const trend = attempts.slice(-12).map((r, idx) => ({
      id: String(r._id),
      label: `#${idx + 1}`,
      preset_name: r.presetName,
      pct: r.maxScore > 0 ? Number(((r.score / r.maxScore) * 100).toFixed(1)) : 0,
      accuracy: Number((r.accuracy || 0).toFixed(1)),
      submitted_at: r.submittedAt ? new Date(r.submittedAt).toISOString().replace("T", " ").slice(0, 19) : null,
    }));

    res.json({
      summary: {
        total_attempts: totalAttempts,
        questions_solved: totalAnswered,
        total_correct: totalCorrect,
        total_wrong: totalWrong,
        overall_accuracy: overallAccuracy,
        best_score_pct: bestScorePct,
        total_time_seconds: totalTime,
      },
      subjects,
      weak_topics: weakTopics,
      trend,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
