const fs = require("fs");
const path = require("path");
const Question = require("../models/Question");
const SqlDataset = require("../models/SqlDataset");
const CodingProblem = require("../models/CodingProblem");
const LearningPath = require("../models/LearningPath");

const { EXPANDED_MCQS } = require("../data/expandedMcqs.seed");
const { SQL_DATASETS } = require("../data/sqlDatasets.seed");
const { CODING_PROBLEMS } = require("../data/codingProblems.seed");
const { LEARNING_PATHS } = require("../data/learningPaths.seed");

const SEED_PATH = path.join(__dirname, "..", "data", "questions.seed.json");
const LETTERS = ["A", "B", "C", "D"];

function rebalanceAnswers(items) {
  // Deterministic round-robin shuffle for expanded MCQs so A/B/C/D stay balanced
  let cursor = 0;
  return items.map((q) => {
    const blob = `${q.prompt} ${q.explanation} ${q.options.join(" ")}`;
    if (/\b(option[s]?\s+[ABCD]|both\s+[ABCD]\s+and\s+[ABCD]|all\s+of\s+the\s+above|none\s+of\s+the\s+above)\b/i.test(blob)) {
      return q;
    }
    const oldIdx = LETTERS.indexOf(q.answer);
    if (oldIdx === -1 || !Array.isArray(q.options) || q.options.length !== 4) return q;
    const newAns = LETTERS[cursor % 4];
    cursor++;
    const correct = q.options[oldIdx];
    const others = q.options.filter((_, i) => i !== oldIdx);
    const newIdx = LETTERS.indexOf(newAns);
    others.splice(newIdx, 0, correct);
    return { ...q, options: others, answer: newAns };
  });
}

function loadSeedQuestions() {
  const base = JSON.parse(fs.readFileSync(SEED_PATH, "utf-8"));
  const expanded = rebalanceAnswers(EXPANDED_MCQS);
  return [...base, ...expanded];
}

async function seedQuestionsIfEmpty() {
  const [qCnt, pCnt, dCnt, lCnt] = await Promise.all([
    Question.countDocuments(),
    CodingProblem.countDocuments(),
    SqlDataset.countDocuments(),
    LearningPath.countDocuments(),
  ]);
  if (qCnt >= 420 && pCnt >= CODING_PROBLEMS.length && dCnt >= SQL_DATASETS.length && lCnt >= LEARNING_PATHS.length) {
    return { skipped: true, questions: qCnt, codingProblems: pCnt, datasets: dCnt, paths: lCnt };
  }
  return reseedAll();
}

async function reseedAll() {
  const items = loadSeedQuestions();
  const qOps = items.map((q) => ({
    updateOne: {
      filter: { uid: q.uid },
      update: {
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
          codeLang: q.codeLang || null,
          options: q.options,
          answer: q.answer,
          hint: q.hint,
          explanation: q.explanation,
          examTip: q.examTip,
          tags: q.tags || [],
          companyTags: q.companyTags || [],
          estimatedSeconds: q.estimatedSeconds || 60,
          isCustom: false,
        },
      },
      upsert: true,
    },
  }));
  await Question.bulkWrite(qOps, { ordered: false });

  const dOps = SQL_DATASETS.map((d) => ({
    updateOne: { filter: { datasetId: d.datasetId }, update: { $set: d }, upsert: true },
  }));
  await SqlDataset.bulkWrite(dOps, { ordered: false });

  const pOps = CODING_PROBLEMS.map((p) => ({
    updateOne: { filter: { uid: p.uid }, update: { $set: p }, upsert: true },
  }));
  await CodingProblem.bulkWrite(pOps, { ordered: false });

  const lOps = LEARNING_PATHS.map((lp) => ({
    updateOne: { filter: { slug: lp.slug }, update: { $set: lp }, upsert: true },
  }));
  await LearningPath.bulkWrite(lOps, { ordered: false });

  const [questions, codingProblems, datasets, paths] = await Promise.all([
    Question.countDocuments(),
    CodingProblem.countDocuments(),
    SqlDataset.countDocuments(),
    LearningPath.countDocuments(),
  ]);
  return { skipped: false, questions, codingProblems, datasets, paths, count: questions };
}

async function reseedBuiltInQuestions() {
  return reseedAll();
}

module.exports = { loadSeedQuestions, seedQuestionsIfEmpty, reseedBuiltInQuestions, reseedAll };
