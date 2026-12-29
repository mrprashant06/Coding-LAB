const express = require("express");
const Question = require("../models/Question");
const Attempt = require("../models/Attempt");
const Bookmark = require("../models/Bookmark");
const CodingProblem = require("../models/CodingProblem");
const SqlDataset = require("../models/SqlDataset");
const LearningPath = require("../models/LearningPath");
const { getDbMode } = require("../config/db");
const { SUBJECT_ORDER, PRESETS } = require("../config/presets");
const { optionalAuth } = require("../middleware/authMiddleware");
const { isSmtpConfigured } = require("../services/emailService");

const router = express.Router();

router.get("/health", async (_req, res, next) => {
  try {
    const [questions, codingProblems, datasets, paths, attempts, bookmarks] = await Promise.all([
      Question.countDocuments(),
      CodingProblem.countDocuments(),
      SqlDataset.countDocuments(),
      LearningPath.countDocuments(),
      Attempt.countDocuments(),
      Bookmark.countDocuments(),
    ]);
    res.json({
      status: "ok",
      brand: "codingLAB",
      stack: "MERN (MongoDB + Express + React + Node.js) + Isolated Runner",
      db_mode: getDbMode(),
      questions,
      coding_problems: codingProblems,
      sql_datasets: datasets,
      learning_paths: paths,
      attempts,
      bookmarks,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/meta", optionalAuth, async (req, res, next) => {
  try {
    const uid = req.user?._id || null;
    const [total, codingTotal, datasetsTotal, pathsTotal, bookmarks, attemptsSubmitted, subjAgg, diffAgg, topicAgg, codingLangAgg] =
      await Promise.all([
        Question.countDocuments(),
        CodingProblem.countDocuments(),
        SqlDataset.countDocuments(),
        LearningPath.countDocuments(),
        uid ? Bookmark.countDocuments({ userId: uid }) : Promise.resolve(0),
        uid ? Attempt.countDocuments({ userId: uid, status: "submitted" }) : Promise.resolve(0),
        Question.aggregate([{ $group: { _id: "$subject", count: { $sum: 1 } } }]),
        Question.aggregate([{ $group: { _id: "$difficulty", count: { $sum: 1 } } }]),
        Question.aggregate([
          { $group: { _id: { subject: "$subject", topic: "$topic" }, count: { $sum: 1 } } },
          { $sort: { "_id.subject": 1, "_id.topic": 1 } },
        ]),
        CodingProblem.aggregate([{ $group: { _id: "$language", count: { $sum: 1 } } }]),
      ]);

    const bySubject = new Map(subjAgg.map((r) => [r._id, r.count]));
    const subjects = [
      ...SUBJECT_ORDER.filter((s) => bySubject.has(s)).map((s) => ({ subject: s, count: bySubject.get(s) })),
      ...[...bySubject.entries()]
        .filter(([s]) => !SUBJECT_ORDER.includes(s))
        .map(([subject, count]) => ({ subject, count })),
    ];

    const difficulties = Object.fromEntries(diffAgg.map((r) => [r._id, r.count]));
    const topics = {};
    for (const r of topicAgg) {
      const s = r._id.subject;
      if (!topics[s]) topics[s] = [];
      topics[s].push({ topic: r._id.topic, count: r.count });
    }

    res.json({
      brand: "codingLAB",
      total_questions: total,
      coding_problems_count: codingTotal,
      sql_datasets_count: datasetsTotal,
      learning_paths_count: pathsTotal,
      total_library_count: total + codingTotal,
      target_library_count: 1645,
      coding_by_language: Object.fromEntries(codingLangAgg.map((r) => [r._id, r.count])),
      bookmarks_count: bookmarks,
      attempts_submitted: attemptsSubmitted,
      authenticated: Boolean(uid),
      smtp_configured: isSmtpConfigured(),
      db_mode: getDbMode(),
      subjects,
      difficulties,
      topics,
      presets: PRESETS,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
