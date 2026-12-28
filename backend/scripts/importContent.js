/* Phased Content Import & Validation CLI
 * Usage:
 *   node backend/scripts/importContent.js path/to/questions.json
 * Validates schema, rejects duplicates (normalized prompt + code), and upserts into MongoDB.
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { connectDB, disconnectDB } = require("../config/db");
const Question = require("../models/Question");

const VALID_DIFF = new Set(["Beginner", "Easy", "Medium", "Intermediate", "Hard", "Advanced", "Interview Level", "Expert"]);
const VALID_ANS = new Set(["A", "B", "C", "D"]);

function normalize(s) {
  return String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
}

async function runImport(filePath) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) throw new Error(`File not found: ${abs}`);
  const items = JSON.parse(fs.readFileSync(abs, "utf-8"));
  if (!Array.isArray(items)) throw new Error("Input JSON must be an array of question objects.");

  await connectDB();
  try {
    const existing = await Question.find({}, { prompt: 1, code: 1, subject: 1, uid: 1 }).lean();
    const seenKeys = new Set(existing.map((q) => `${q.subject}::${normalize(q.prompt)}::${normalize(q.code)}`));

    let accepted = 0;
    let skippedDup = 0;
    let rejected = 0;

    for (const q of items) {
      if (!q.uid || !q.subject || !q.topic || !q.prompt || !q.explanation || !Array.isArray(q.options) || q.options.length !== 4 || new Set(q.options).size !== 4 || !VALID_ANS.has(q.answer) || !VALID_DIFF.has(q.difficulty)) {
        console.warn(`[SKIP invalid] ${q.uid || "(no uid)"}`);
        rejected++;
        continue;
      }
      const key = `${q.subject}::${normalize(q.prompt)}::${normalize(q.code)}`;
      if (seenKeys.has(key)) {
        skippedDup++;
        continue;
      }
      seenKeys.add(key);
      await Question.updateOne(
        { uid: q.uid },
        {
          $set: {
            uid: q.uid,
            title: q.title || "",
            subject: q.subject,
            topic: q.topic,
            subtopic: q.subtopic || "",
            difficulty: q.difficulty,
            questionType: q.questionType || "mcq",
            prompt: q.prompt,
            context: q.context || null,
            code: q.code || null,
            codeLang: q.codeLang || q.code_lang || null,
            options: q.options,
            answer: q.answer,
            hint: q.hint || "Analyze edge cases and eliminate two unlikely choices first.",
            explanation: q.explanation,
            examTip: q.examTip || q.exam_tip || "Double-check constraints before finalizing.",
            tags: Array.isArray(q.tags) ? q.tags : [],
            companyTags: Array.isArray(q.companyTags) ? q.companyTags : [],
            estimatedSeconds: q.estimatedSeconds || 60,
            isCustom: false,
          },
        },
        { upsert: true }
      );
      accepted++;
    }

    const total = await Question.countDocuments();
    console.log(`[Import] Done! Added/Updated: ${accepted} | Duplicates skipped: ${skippedDup} | Invalid: ${rejected} | Total MCQs: ${total}`);
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  const arg = process.argv[2];
  if (!arg) {
    console.error("Usage: node backend/scripts/importContent.js <path-to-json>");
    process.exit(1);
  }
  runImport(arg).catch((err) => {
    console.error("[Import Error]", err.message);
    process.exit(1);
  });
}

module.exports = { runImport };
