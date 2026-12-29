const express = require("express");
const Question = require("../models/Question");
const Attempt = require("../models/Attempt");
const { SUBJECT_ORDER, PRESET_MAP } = require("../config/presets");
const {
  getBookmarkedIdSet,
  buildGateWeights,
  shuffle,
  selectQuestionsForBlueprint,
  buildAttemptDetail,
} = require("../services/attemptService");
const { recordActivity } = require("../services/activityService");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();
router.use(requireAuth);

// POST /api/exams/start
router.post("/start", async (req, res, next) => {
  try {
    const body = req.body || {};
    const presetId = body.preset_id || "custom";
    const modeOverride = body.mode;
    const difficultyFilter = ["Easy", "Medium", "Hard"].includes(body.difficulty) ? body.difficulty : null;

    let selected = [];
    let presetName = "";
    let mode = "exam";
    let durationSeconds = 0;
    let marksCorrect = 1.0;
    let marksWrong = 0.0;
    let weights = null;

    if (PRESET_MAP[presetId]) {
      const preset = PRESET_MAP[presetId];
      mode = ["exam", "practice", "thinking"].includes(modeOverride) ? modeOverride : preset.mode;
      selected = await selectQuestionsForBlueprint(preset.blueprint, {
        preferHard: Boolean(preset.preferHard),
        difficulty: difficultyFilter,
      });
      presetName = preset.name;
      durationSeconds = mode === "thinking" ? 0 : preset.duration_minutes * 60;
      marksCorrect = Number(preset.marks_correct);
      marksWrong = Number(preset.marks_wrong);
      if (preset.weighted) weights = buildGateWeights(selected);
    } else if (presetId === "custom") {
      const subjects = Array.isArray(body.subjects) && body.subjects.length ? body.subjects : SUBJECT_ORDER;
      const count = Math.min(Math.max(parseInt(body.total_questions || "25", 10) || 25, 5), 150);
      const durationMin = Math.min(Math.max(parseInt(body.duration_minutes ?? count, 10), 0), 240);
      mode = ["exam", "practice", "thinking"].includes(modeOverride) ? modeOverride : "exam";
      marksCorrect = Number(body.marks_correct ?? 1.0);
      marksWrong = Number(body.marks_wrong ?? 0.0);

      const filter = { subject: { $in: subjects } };
      if (difficultyFilter) filter.difficulty = difficultyFilter;
      const pool = await Question.find(filter);
      if (!pool.length) {
        return res.status(400).json({ error: "No questions match your custom filters." });
      }
      selected = shuffle(pool)
        .slice(0, count)
        .sort((a, b) => {
          const ia = SUBJECT_ORDER.indexOf(a.subject);
          const ib = SUBJECT_ORDER.indexOf(b.subject);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });
      presetName = body.name || `Custom Test (${selected.length} Qs)`;
      durationSeconds = mode === "thinking" ? 0 : durationMin * 60;
    } else {
      return res.status(400).json({ error: `Unknown preset_id: ${presetId}` });
    }

    if (!selected.length) {
      return res.status(400).json({ error: "No questions available for this exam preset." });
    }

    const answerDocs = selected.map((q) => {
      const w = weights ? weights.get(String(q._id)) : { pos: marksCorrect, neg: marksWrong };
      return {
        questionId: q._id,
        marksPos: w.pos,
        marksNeg: w.neg,
      };
    });
    const maxScore = Number(answerDocs.reduce((sum, a) => sum + a.marksPos, 0).toFixed(2));

    const attempt = await Attempt.create({
      userId: req.user._id,
      presetId,
      presetName,
      mode,
      totalQuestions: selected.length,
      durationSeconds,
      marksCorrect,
      marksWrong,
      weighted: Boolean(weights),
      questionOrder: selected.map((q) => q._id),
      answers: answerDocs,
      maxScore,
    });

    const bSet = await getBookmarkedIdSet(req.user._id);
    const sections = [];
    const seen = new Set();
    const payloadQuestions = selected.map((q) => {
      if (!seen.has(q.subject)) {
        seen.add(q.subject);
        sections.push(q.subject);
      }
      const w = weights ? weights.get(String(q._id)) : { pos: marksCorrect, neg: marksWrong };
      const item = q.toApi({ includeAnswer: false, bookmarked: bSet.has(String(q._id)), marksInfo: w });
      if (mode === "practice" || mode === "thinking") item.has_hint = true;
      return item;
    });

    return res.status(201).json({
      attempt_id: String(attempt._id),
      preset_id: presetId,
      preset_name: presetName,
      mode,
      total_questions: selected.length,
      duration_seconds: durationSeconds,
      marks_correct: marksCorrect,
      marks_wrong: marksWrong,
      weighted: Boolean(weights),
      max_score: maxScore,
      sections,
      questions: payloadQuestions,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/exams/:id/hint
router.post("/:id/hint", async (req, res, next) => {
  try {
    const questionId = req.body?.question_id;
    if (!questionId) return res.status(400).json({ error: "question_id is required." });

    const att = await Attempt.findOne({ _id: req.params.id, userId: req.user._id });
    if (!att) return res.status(404).json({ error: "Attempt not found." });
    if (att.mode === "exam") {
      return res.status(403).json({
        error: "Hints are disabled in strict Exam Mode. Switch to Practice or Thinking Mode!",
      });
    }

    const q = await Question.findById(questionId);
    if (!q) return res.status(404).json({ error: "Question not found." });

    const ans = att.answers.find((a) => String(a.questionId) === String(questionId));
    if (ans) {
      ans.hintUsed = true;
      await att.save();
    }

    return res.json({ question_id: String(questionId), hint: q.hint });
  } catch (err) {
    return next(err);
  }
});

// POST /api/exams/:id/check
router.post("/:id/check", async (req, res, next) => {
  try {
    const questionId = req.body?.question_id;
    const selected = String(req.body?.selected_option || "").trim().toUpperCase();
    const timeSpent = Math.max(0, parseInt(req.body?.time_spent_seconds || "0", 10) || 0);

    if (!questionId || !["A", "B", "C", "D"].includes(selected)) {
      return res.status(400).json({ error: "question_id and selected_option (A-D) are required." });
    }

    const att = await Attempt.findOne({ _id: req.params.id, userId: req.user._id });
    if (!att) return res.status(404).json({ error: "Attempt not found." });
    if (att.mode === "exam") {
      return res.status(403).json({ error: "Instant answer check is disabled in strict Exam Mode." });
    }

    const q = await Question.findById(questionId);
    if (!q) return res.status(404).json({ error: "Question not found." });

    const isCorrect = selected === q.answer;
    const ans = att.answers.find((a) => String(a.questionId) === String(questionId));
    const pos = ans ? ans.marksPos : att.marksCorrect;
    const neg = ans ? ans.marksNeg : att.marksWrong;
    const marks = isCorrect ? pos : -neg;

    if (ans) {
      ans.selectedOption = selected;
      ans.isCorrect = isCorrect;
      ans.marksAwarded = Number(marks.toFixed(4));
      ans.timeSpentSeconds = Math.max(ans.timeSpentSeconds, timeSpent);
      ans.visited = true;
      await att.save();
    }

    return res.json({
      question_id: String(questionId),
      selected_option: selected,
      correct_answer: q.answer,
      is_correct: isCorrect,
      marks_awarded: Number(marks.toFixed(2)),
      hint: q.hint,
      explanation: q.explanation,
      exam_tip: q.examTip,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/exams/:id/submit
router.post("/:id/submit", async (req, res, next) => {
  try {
    const att = await Attempt.findOne({ _id: req.params.id, userId: req.user._id });
    if (!att) return res.status(404).json({ error: "Attempt not found." });
    if (att.status === "submitted") {
      return res.json(await buildAttemptDetail(att._id, req.user._id));
    }

    const answersPayload = req.body?.answers || {};
    const metaPayload = req.body?.meta || {};
    const timeTaken = Math.max(0, parseInt(req.body?.time_taken_seconds || "0", 10) || 0);

    const qDocs = await Question.find({ _id: { $in: att.questionOrder } }, { answer: 1 }).lean();
    const ansKeyMap = new Map(qDocs.map((q) => [String(q._id), q.answer]));

    let totalScore = 0;
    let correctCnt = 0;
    let wrongCnt = 0;
    let unansweredCnt = 0;

    for (const row of att.answers) {
      const qid = String(row.questionId);
      const rawSel = answersPayload[qid];
      const sel =
        typeof rawSel === "string" && ["A", "B", "C", "D"].includes(rawSel.trim().toUpperCase())
          ? rawSel.trim().toUpperCase()
          : null;
      const meta = metaPayload[qid] || {};
      const tSpent = Math.max(0, parseInt(meta.time_spent_seconds || "0", 10) || 0);

      row.selectedOption = sel;
      row.timeSpentSeconds = Math.max(row.timeSpentSeconds || 0, tSpent);
      row.markedForReview = Boolean(meta.marked_for_review);
      row.visited = Boolean(meta.visited || sel !== null);
      row.hintUsed = Boolean(row.hintUsed || meta.hint_used);

      if (sel === null) {
        row.isCorrect = null;
        row.marksAwarded = 0;
        unansweredCnt++;
      } else if (sel === ansKeyMap.get(qid)) {
        row.isCorrect = true;
        row.marksAwarded = Number(row.marksPos.toFixed(4));
        correctCnt++;
      } else {
        row.isCorrect = false;
        row.marksAwarded = Number((-row.marksNeg).toFixed(4));
        wrongCnt++;
      }
      totalScore += row.marksAwarded;
    }

    const attempted = correctCnt + wrongCnt;
    att.status = "submitted";
    att.score = Number(totalScore.toFixed(2));
    att.correctCount = correctCnt;
    att.wrongCount = wrongCnt;
    att.unansweredCount = unansweredCnt;
    att.accuracy = attempted ? Number(((correctCnt / attempted) * 100).toFixed(1)) : 0;
    att.timeTakenSeconds = timeTaken;
    att.submittedAt = new Date();
    await att.save();
    await recordActivity(req.user._id, { examsSubmitted: 1, secondsSpent: timeTaken });

    return res.json(await buildAttemptDetail(att._id, req.user._id));
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
