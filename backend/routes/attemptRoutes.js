const express = require("express");
const Question = require("../models/Question");
const Attempt = require("../models/Attempt");
const { getBookmarkedIdSet, buildAttemptDetail } = require("../services/attemptService");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();
router.use(requireAuth);

// GET /api/attempts
router.get("/", async (req, res, next) => {
  try {
    const docs = await Attempt.find({ userId: req.user._id, status: "submitted" })
      .sort({ createdAt: -1 })
      .limit(50)
      .select("-answers -questionOrder")
      .lean();

    res.json({
      attempts: docs.map((a) => ({
        id: String(a._id),
        preset_id: a.presetId,
        preset_name: a.presetName,
        mode: a.mode,
        total_questions: a.totalQuestions,
        duration_seconds: a.durationSeconds,
        marks_correct: a.marksCorrect,
        marks_wrong: a.marksWrong,
        status: a.status,
        score: Number((a.score || 0).toFixed(2)),
        max_score: Number((a.maxScore || 0).toFixed(2)),
        correct_count: a.correctCount,
        wrong_count: a.wrongCount,
        unanswered_count: a.unansweredCount,
        accuracy: Number((a.accuracy || 0).toFixed(1)),
        time_taken_seconds: a.timeTakenSeconds,
        started_at: a.createdAt ? new Date(a.createdAt).toISOString().replace("T", " ").slice(0, 19) : null,
        submitted_at: a.submittedAt ? new Date(a.submittedAt).toISOString().replace("T", " ").slice(0, 19) : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/attempts/:id
router.get("/:id", async (req, res, next) => {
  try {
    const detail = await buildAttemptDetail(req.params.id, req.user._id);
    if (!detail) return res.status(404).json({ error: "Attempt not found." });
    return res.json(detail);
  } catch (err) {
    return next(err);
  }
});

// POST /api/attempts/:id/reattempt-wrong
router.post("/:id/reattempt-wrong", async (req, res, next) => {
  try {
    const att = await Attempt.findOne({ _id: req.params.id, userId: req.user._id });
    if (!att) return res.status(404).json({ error: "Attempt not found." });

    const wrongIds = att.answers
      .filter((a) => a.isCorrect === false || a.selectedOption === null)
      .map((a) => a.questionId);

    if (!wrongIds.length) {
      return res.status(400).json({ error: "No wrong or skipped questions to re-attempt — great job!" });
    }

    const qDocs = await Question.find({ _id: { $in: wrongIds } }).sort({ uid: 1 });
    const dur = qDocs.length * 60;
    const presetName = `Retry Wrong (${att.presetName})`;

    const nextAtt = await Attempt.create({
      userId: req.user._id,
      presetId: "reattempt-wrong",
      presetName,
      mode: "practice",
      totalQuestions: qDocs.length,
      durationSeconds: dur,
      marksCorrect: 1.0,
      marksWrong: 0.0,
      weighted: false,
      questionOrder: qDocs.map((q) => q._id),
      answers: qDocs.map((q) => ({ questionId: q._id, marksPos: 1.0, marksNeg: 0.0 })),
      maxScore: qDocs.length,
    });

    const bSet = await getBookmarkedIdSet(req.user._id);
    const sections = [];
    const seen = new Set();
    const questions = qDocs.map((q) => {
      if (!seen.has(q.subject)) {
        seen.add(q.subject);
        sections.push(q.subject);
      }
      const item = q.toApi({
        includeAnswer: false,
        bookmarked: bSet.has(String(q._id)),
        marksInfo: { pos: 1.0, neg: 0.0 },
      });
      item.has_hint = true;
      return item;
    });

    return res.status(201).json({
      attempt_id: String(nextAtt._id),
      preset_id: "reattempt-wrong",
      preset_name: presetName,
      mode: "practice",
      total_questions: qDocs.length,
      duration_seconds: dur,
      marks_correct: 1.0,
      marks_wrong: 0.0,
      weighted: false,
      max_score: qDocs.length,
      sections,
      questions,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
