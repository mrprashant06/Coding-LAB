const UserActivity = require("../models/UserActivity");
const Achievement = require("../models/Achievement");
const CodingSubmission = require("../models/CodingSubmission");
const Attempt = require("../models/Attempt");
const LearningProgress = require("../models/LearningProgress");

function todayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

async function recordActivity(userId, inc = {}) {
  if (!userId) return;
  const key = todayKey();
  const update = {};
  for (const field of [
    "problemsSolved",
    "codeSubmissions",
    "sqlQueriesRun",
    "examsSubmitted",
    "lessonsCompleted",
    "secondsSpent",
  ]) {
    if (inc[field]) update[field] = inc[field];
  }
  if (!Object.keys(update).length) return;
  await UserActivity.updateOne({ userId, dateKey: key }, { $inc: update }, { upsert: true });
  await evaluateAchievements(userId);
}

async function computeStreak(userId) {
  if (!userId) return { current: 0, longest: 0, activeDays: 0 };
  const rows = await UserActivity.find(
    {
      userId,
      $or: [
        { problemsSolved: { $gt: 0 } },
        { codeSubmissions: { $gt: 0 } },
        { sqlQueriesRun: { $gt: 0 } },
        { examsSubmitted: { $gt: 0 } },
        { lessonsCompleted: { $gt: 0 } },
      ],
    },
    { dateKey: 1 }
  )
    .sort({ dateKey: -1 })
    .lean();

  if (!rows.length) return { current: 0, longest: 0, activeDays: 0 };
  const dateSet = new Set(rows.map((r) => r.dateKey));

  let current = 0;
  const cursor = new Date();
  if (!dateSet.has(todayKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (dateSet.has(todayKey(cursor))) {
    current++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  const sorted = [...dateSet].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00Z`);
    const cur = new Date(`${sorted[i]}T00:00:00Z`);
    const diff = Math.round((cur - prev) / 86_400_000);
    if (diff === 1) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  return { current, longest, activeDays: dateSet.size };
}

const ACHIEVEMENT_DEFS = [
  { key: "first-code", title: "First Accepted Solution", description: "Solved your first coding or SQL challenge.", category: "coding" },
  { key: "ten-accepted", title: "10 Accepted Solutions", description: "Reached 10 distinct Accepted coding/SQL problems.", category: "coding" },
  { key: "sql-starter", title: "SQL Explorer", description: "Solved at least 3 SQL query challenges.", category: "sql" },
  { key: "java-starter", title: "Java Problem Solver", description: "Solved at least 3 Java coding challenges.", category: "java" },
  { key: "first-exam", title: "Exam Ready", description: "Completed and submitted your first CBT exam.", category: "exams" },
  { key: "hundred-q", title: "100 Questions Completed", description: "Graded 100 or more MCQ exam questions.", category: "exams" },
  { key: "streak-7", title: "7-Day Learning Streak", description: "Completed real learning activity on 7 consecutive days.", category: "streak" },
  { key: "path-step", title: "Roadmap Builder", description: "Completed your first learning path module.", category: "learning" },
];

async function unlock(userId, def) {
  await Achievement.updateOne(
    { userId, key: def.key },
    { $setOnInsert: { userId, key: def.key, title: def.title, description: def.description, category: def.category, unlockedAt: new Date() } },
    { upsert: true }
  );
}

async function evaluateAchievements(userId) {
  if (!userId) return;
  const [acceptedByLang, exams, streak, progresses] = await Promise.all([
    CodingSubmission.aggregate([
      { $match: { userId, status: "Accepted", mode: "submit", problemUid: { $ne: "PLAYGROUND" } } },
      { $group: { _id: { uid: "$problemUid", lang: "$language" } } },
    ]),
    Attempt.find({ userId, status: "submitted" }, { correctCount: 1, wrongCount: 1 }).lean(),
    computeStreak(userId),
    LearningProgress.find({ userId }, { completedModuleIds: 1 }).lean(),
  ]);

  const distinctAccepted = acceptedByLang.length;
  const sqlAccepted = acceptedByLang.filter((r) => r._id.lang === "sql").length;
  const javaAccepted = acceptedByLang.filter((r) => r._id.lang === "java").length;
  const totalGraded = exams.reduce((s, e) => s + (e.correctCount || 0) + (e.wrongCount || 0), 0);
  const completedLessons = progresses.reduce((s, p) => s + (p.completedModuleIds?.length || 0), 0);

  if (distinctAccepted >= 1) await unlock(userId, ACHIEVEMENT_DEFS[0]);
  if (distinctAccepted >= 10) await unlock(userId, ACHIEVEMENT_DEFS[1]);
  if (sqlAccepted >= 3) await unlock(userId, ACHIEVEMENT_DEFS[2]);
  if (javaAccepted >= 3) await unlock(userId, ACHIEVEMENT_DEFS[3]);
  if (exams.length >= 1) await unlock(userId, ACHIEVEMENT_DEFS[4]);
  if (totalGraded >= 100) await unlock(userId, ACHIEVEMENT_DEFS[5]);
  if (streak.longest >= 7) await unlock(userId, ACHIEVEMENT_DEFS[6]);
  if (completedLessons >= 1) await unlock(userId, ACHIEVEMENT_DEFS[7]);
}

module.exports = { todayKey, recordActivity, computeStreak, evaluateAchievements, ACHIEVEMENT_DEFS };
