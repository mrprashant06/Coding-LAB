const Question = require("../models/Question");
const Attempt = require("../models/Attempt");
const Bookmark = require("../models/Bookmark");
const { SUBJECT_ORDER } = require("../config/presets");

async function getBookmarkedIdSet(userId) {
  if (!userId) return new Set();
  const docs = await Bookmark.find({ userId }, { questionId: 1 }).lean();
  return new Set(docs.map((d) => String(d.questionId)));
}

function buildGateWeights(selectedQuestions) {
  const n = selectedQuestions.length;
  const twoMarkCount = n === 65 ? 35 : Math.floor(n / 2);
  const rankMap = { Hard: 0, Medium: 1, Easy: 2 };
  const ranked = [...selectedQuestions].sort(
    (a, b) => (rankMap[a.difficulty] ?? 1) - (rankMap[b.difficulty] ?? 1)
  );
  const twoIds = new Set(ranked.slice(0, twoMarkCount).map((q) => String(q._id)));

  const weights = new Map();
  for (const q of selectedQuestions) {
    const id = String(q._id);
    if (twoIds.has(id)) {
      weights.set(id, { pos: 2.0, neg: Number((2.0 / 3.0).toFixed(4)) });
    } else {
      weights.set(id, { pos: 1.0, neg: Number((1.0 / 3.0).toFixed(4)) });
    }
  }
  return weights;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function selectQuestionsForBlueprint(blueprint, { preferHard = false, difficulty = null } = {}) {
  const selected = [];
  const usedIds = new Set();

  const orderedSubjects = [
    ...SUBJECT_ORDER.filter((s) => (blueprint[s] || 0) > 0),
    ...Object.keys(blueprint).filter((s) => !SUBJECT_ORDER.includes(s) && (blueprint[s] || 0) > 0),
  ];

  for (const subject of orderedSubjects) {
    const need = Number(blueprint[subject] || 0);
    if (need <= 0) continue;

    const filter = { subject };
    if (["Easy", "Medium", "Hard"].includes(difficulty)) {
      filter.difficulty = difficulty;
    }
    let rows = await Question.find(filter);
    if (rows.length < need && difficulty) {
      rows = await Question.find({ subject });
    }

    if (preferHard) {
      const hardMed = shuffle(rows.filter((r) => r.difficulty === "Hard" || r.difficulty === "Medium"));
      const easy = shuffle(rows.filter((r) => r.difficulty === "Easy"));
      rows = [...hardMed, ...easy];
    } else {
      rows = shuffle(rows);
    }

    let picked = 0;
    for (const q of rows) {
      const id = String(q._id);
      if (usedIds.has(id)) continue;
      usedIds.add(id);
      selected.push(q);
      picked++;
      if (picked >= need) break;
    }
  }

  return selected;
}

async function buildAttemptDetail(attemptId, userId = null) {
  const filter = userId ? { _id: attemptId, userId } : { _id: attemptId };
  const att = await Attempt.findOne(filter);
  if (!att) return null;

  const qDocs = await Question.find({ _id: { $in: att.questionOrder } });
  const qMap = new Map(qDocs.map((q) => [String(q._id), q]));
  const ansMap = new Map(att.answers.map((a) => [String(a.questionId), a]));
  const bSet = await getBookmarkedIdSet(att.userId);

  const bySubject = new Map();
  const byTopic = new Map();
  const review = [];
  let fastWrong = 0;
  let slowRight = 0;
  let hintsUsed = 0;

  for (const qObjId of att.questionOrder) {
    const qid = String(qObjId);
    const q = qMap.get(qid);
    if (!q) continue;
    const ans = ansMap.get(qid);
    const sel = ans?.selectedOption || null;
    const isC = ans ? ans.isCorrect : null;
    const marks = Number(ans?.marksAwarded || 0);
    const tSpent = Number(ans?.timeSpentSeconds || 0);
    const marked = Boolean(ans?.markedForReview);
    const hintU = Boolean(ans?.hintUsed);
    const pos = Number(ans?.marksPos ?? att.marksCorrect);
    const neg = Number(ans?.marksNeg ?? att.marksWrong);
    if (hintU) hintsUsed++;

    if (!bySubject.has(q.subject)) {
      bySubject.set(q.subject, {
        subject: q.subject,
        total: 0,
        correct: 0,
        wrong: 0,
        unanswered: 0,
        score: 0,
        maxScore: 0,
        timeSpent: 0,
      });
    }
    const s = bySubject.get(q.subject);
    s.total++;
    s.maxScore += pos;
    s.score += marks;
    s.timeSpent += tSpent;

    const tKey = `${q.subject}::${q.topic}`;
    if (!byTopic.has(tKey)) {
      byTopic.set(tKey, {
        subject: q.subject,
        topic: q.topic,
        total: 0,
        correct: 0,
        wrong: 0,
        unanswered: 0,
        timeSpent: 0,
      });
    }
    const t = byTopic.get(tKey);
    t.total++;
    t.timeSpent += tSpent;

    if (sel === null) {
      s.unanswered++;
      t.unanswered++;
    } else if (isC === true) {
      s.correct++;
      t.correct++;
      if (tSpent > 90) slowRight++;
    } else {
      s.wrong++;
      t.wrong++;
      if (tSpent > 0 && tSpent < 20) fastWrong++;
    }

    const item = q.toApi({
      includeAnswer: true,
      bookmarked: bSet.has(qid),
      marksInfo: { pos, neg },
    });
    Object.assign(item, {
      selected_option: sel,
      is_correct: isC,
      marks_awarded: Number(marks.toFixed(2)),
      time_spent_seconds: tSpent,
      marked_for_review: marked,
      hint_used: hintU,
    });
    review.push(item);
  }

  const subjectBreakdown = [...bySubject.values()]
    .sort((a, b) => {
      const ia = SUBJECT_ORDER.indexOf(a.subject);
      const ib = SUBJECT_ORDER.indexOf(b.subject);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .map((s) => {
      const attempted = s.correct + s.wrong;
      return {
        subject: s.subject,
        total: s.total,
        correct: s.correct,
        wrong: s.wrong,
        unanswered: s.unanswered,
        accuracy: attempted ? Number(((s.correct / attempted) * 100).toFixed(1)) : 0,
        score: Number(s.score.toFixed(2)),
        max_score: Number(s.maxScore.toFixed(2)),
        time_spent_seconds: s.timeSpent,
        avg_time_seconds: Number((s.timeSpent / Math.max(attempted, 1)).toFixed(1)),
      };
    });

  const weakTopics = [...byTopic.values()]
    .map((t) => {
      const attempted = t.correct + t.wrong;
      const accuracy = attempted ? Number(((t.correct / attempted) * 100).toFixed(1)) : 0;
      return {
        subject: t.subject,
        topic: t.topic,
        accuracy,
        correct: t.correct,
        wrong: t.wrong,
        unanswered: t.unanswered,
        total: t.total,
      };
    })
    .filter((t) => (t.wrong > 0 || t.correct + t.wrong === 0) && t.accuracy < 75)
    .sort((a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong)
    .slice(0, 8);

  const insights = [];
  const attemptedTotal = att.correctCount + att.wrongCount;
  if (att.unansweredCount > att.totalQuestions * 0.25) {
    insights.push(
      `Time Management: ${att.unansweredCount} questions were left blank. Use the 2-Pass Method — skip tough items after 45 seconds and return later.`
    );
  }
  if (fastWrong >= 2) {
    insights.push(
      `Rushing Alert: ${fastWrong} wrong answer(s) took under 20s. Watch for classic trap words like NOT, NULL, DISTINCT, and edge values!`
    );
  }
  if (slowRight >= 2) {
    insights.push(
      `Speed Opportunity: ${slowRight} correct answer(s) took over 90s. Review the Exam Tip / <45s shortcuts to bank extra minutes.`
    );
  }
  if (att.marksWrong > 0 && att.wrongCount > 0) {
    const lost = Number((att.wrongCount * att.marksWrong).toFixed(2));
    insights.push(
      `Negative Marking Impact: Wrong guesses cost roughly ${lost} mark(s). Only guess if you can reliably eliminate 2 out of 4 choices!`
    );
  }
  if (att.accuracy >= 80 && attemptedTotal >= 5) {
    insights.push(
      "Strong Accuracy! Increase pace slightly or switch to GATE CS Weighted Drill to push your competitive ceiling."
    );
  }
  if (hintsUsed > 0) {
    insights.push(
      `Thinking Trainer: You used ${hintsUsed} hint(s). Try solving the same topics again without hints to lock in retention.`
    );
  }
  if (insights.length === 0) {
    insights.push(
      "Review every wrong and skipped question below, bookmark tricky patterns, and use 'Re-attempt Wrong' to reinforce weak areas."
    );
  }

  return {
    attempt: {
      id: String(att._id),
      preset_id: att.presetId,
      preset_name: att.presetName,
      mode: att.mode,
      status: att.status,
      total_questions: att.totalQuestions,
      duration_seconds: att.durationSeconds,
      marks_correct: att.marksCorrect,
      marks_wrong: att.marksWrong,
      score: Number(att.score.toFixed(2)),
      max_score: Number(att.maxScore.toFixed(2)),
      correct_count: att.correctCount,
      wrong_count: att.wrongCount,
      unanswered_count: att.unansweredCount,
      accuracy: Number(att.accuracy.toFixed(1)),
      time_taken_seconds: att.timeTakenSeconds,
      started_at: att.createdAt ? att.createdAt.toISOString().replace("T", " ").slice(0, 19) : null,
      submitted_at: att.submittedAt ? att.submittedAt.toISOString().replace("T", " ").slice(0, 19) : null,
    },
    subject_breakdown: subjectBreakdown,
    weak_topics: weakTopics,
    insights,
    review,
  };
}

module.exports = {
  getBookmarkedIdSet,
  buildGateWeights,
  shuffle,
  selectQuestionsForBlueprint,
  buildAttemptDetail,
};
