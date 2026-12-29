const express = require("express");
const Question = require("../models/Question");
const Bookmark = require("../models/Bookmark");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();
router.use(requireAuth);

// GET /api/bookmarks
router.get("/", async (req, res, next) => {
  try {
    const docs = await Bookmark.find({ userId: req.user._id }).populate("questionId").sort({ createdAt: -1 });
    const bookmarks = docs
      .filter((b) => b.questionId)
      .map((b) => {
        const item = b.questionId.toApi({ includeAnswer: true, bookmarked: true });
        item.note = b.note || "";
        item.bookmarked_at = b.createdAt ? b.createdAt.toISOString().replace("T", " ").slice(0, 19) : null;
        return item;
      });
    res.json({ count: bookmarks.length, bookmarks });
  } catch (err) {
    next(err);
  }
});

// POST /api/bookmarks/toggle
router.post("/toggle", async (req, res, next) => {
  try {
    const questionId = req.body?.question_id;
    if (!questionId) return res.status(400).json({ error: "question_id is required." });

    const q = await Question.findById(questionId);
    if (!q) return res.status(404).json({ error: "Question not found." });

    const existing = await Bookmark.findOne({ userId: req.user._id, questionId: q._id });
    let bookmarked = false;
    if (existing) {
      await existing.deleteOne();
    } else {
      await Bookmark.create({ userId: req.user._id, questionId: q._id, note: String(req.body?.note || "").trim() });
      bookmarked = true;
    }

    const count = await Bookmark.countDocuments({ userId: req.user._id });
    return res.json({ question_id: String(q._id), bookmarked, count });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
