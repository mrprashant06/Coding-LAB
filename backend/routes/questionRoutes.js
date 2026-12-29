const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const Question = require("../models/Question");
const Bookmark = require("../models/Bookmark");
const { getBookmarkedIdSet } = require("../services/attemptService");
const { requireAuth, optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GET /api/questions (public preview when signed out; includes user's custom MCQs & bookmarks when signed in)
router.get("/", optionalAuth, async (req, res, next) => {
  try {
    const subject = String(req.query.subject || "").trim();
    const topic = String(req.query.topic || "").trim();
    const difficulty = String(req.query.difficulty || "").trim();
    const qType = String(req.query.type || "").trim();
    const search = String(req.query.search || "").trim();
    const bookmarkedOnly = ["1", "true", "yes"].includes(String(req.query.bookmarked || "").toLowerCase());
    const includeAnswers = !["0", "false", "no"].includes(String(req.query.include_answers || "true").toLowerCase());
    const limit = Math.min(Math.max(parseInt(req.query.limit || "500", 10) || 500, 1), 600);
    const page = Math.max(parseInt(req.query.page || "1", 10) || 1, 1);

    const filter = {};
    // Public users only see built-in questions; authenticated users also see their own custom MCQs
    if (req.user?._id) {
      filter.$or = [{ isCustom: false }, { createdBy: req.user._id }];
    } else {
      filter.isCustom = false;
    }
    if (subject) filter.subject = subject;
    if (topic) filter.topic = topic;
    if (difficulty) filter.difficulty = difficulty;
    if (qType) filter.questionType = qType;
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$and = [{ $or: [{ prompt: rx }, { topic: rx }, { explanation: rx }, { uid: rx }, { tags: rx }] }];
    }

    const bSet = await getBookmarkedIdSet(req.user?._id || null);
    if (bookmarkedOnly) {
      filter._id = { $in: [...bSet].map((id) => new mongoose.Types.ObjectId(id)) };
    }

    const [total, docs] = await Promise.all([
      Question.countDocuments(filter),
      Question.find(filter)
        .sort({ isCustom: -1, uid: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ]);

    res.json({
      count: docs.length,
      total,
      page,
      limit,
      questions: docs.map((q) =>
        q.toApi({ includeAnswer: includeAnswers, bookmarked: bSet.has(String(q._id)) })
      ),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/questions (authenticated users only)
router.post("/", requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const subject = String(body.subject || "").trim();
    const topic = String(body.topic || "").trim();
    const difficulty = String(body.difficulty || "Medium").trim();
    const prompt = String(body.prompt || "").trim();
    const explanation = String(body.explanation || "").trim();
    const options = Array.isArray(body.options) ? body.options.map((o) => String(o || "").trim()) : [];
    const answer = String(body.answer || "").trim().toUpperCase();
    const hint = String(body.hint || "Eliminate two unlikely options first and re-read the exact requirement.").trim();
    const examTip = String(body.exam_tip || body.examTip || "Double-check edge cases before finalizing.").trim();
    const code = String(body.code || "").trim() || null;
    const codeLang = String(body.code_lang || body.codeLang || "").trim() || null;

    if (!subject || !topic || !prompt || !explanation) {
      return res.status(400).json({ error: "subject, topic, prompt, and explanation are required." });
    }

    const uid = `CUST-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const doc = await Question.create({
      uid,
      subject,
      topic,
      difficulty,
      prompt,
      context: null,
      code,
      codeLang,
      options,
      answer,
      hint,
      explanation,
      examTip,
      isCustom: true,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      question: doc.toApi({ includeAnswer: true, bookmarked: false }),
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/questions/:id (only owner can delete their custom question)
router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const doc = await Question.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Question not found." });
    if (!doc.isCustom) {
      return res.status(403).json({ error: "Only custom user-added questions can be deleted." });
    }
    if (doc.createdBy && String(doc.createdBy) !== String(req.user._id)) {
      return res.status(403).json({ error: "You can only delete custom questions you created." });
    }
    await Bookmark.deleteMany({ questionId: doc._id });
    await doc.deleteOne();
    return res.json({ deleted: true, id: String(doc._id) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
