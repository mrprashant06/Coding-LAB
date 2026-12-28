require("dotenv").config();
const { connectDB, disconnectDB } = require("../config/db");
const { reseedAll } = require("../services/seedService");
const Question = require("../models/Question");

async function main() {
  try {
    await connectDB();
    const res = await reseedAll();
    const bySubject = await Question.aggregate([
      { $group: { _id: "$subject", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const byAnswer = await Question.aggregate([
      { $group: { _id: "$answer", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    console.log(`[Seed] Synced ${res.questions} MCQs · ${res.codingProblems} coding/SQL problems · ${res.datasets} datasets · ${res.paths} learning paths`);
    console.log("[Seed] MCQs by Subject:", Object.fromEntries(bySubject.map((r) => [r._id, r.count])));
    console.log("[Seed] MCQs by Answer:", Object.fromEntries(byAnswer.map((r) => [r._id, r.count])));
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error("[Seed] Error:", err);
  process.exit(1);
});
