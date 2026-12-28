const mongoose = require("mongoose");

const testCaseSchema = new mongoose.Schema(
  {
    name: { type: String, default: "Test Case" },
    input: { type: String, default: "" },
    expectedOutput: { type: String, default: "" },
    referenceSql: { type: String, default: "" },
    overrideSeedSql: { type: String, default: "" },
    orderSensitive: { type: Boolean, default: true },
    isHidden: { type: Boolean, default: false },
  },
  { _id: false }
);

const codingProblemSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    language: {
      type: String,
      required: true,
      enum: ["java", "javascript", "typescript", "sql"],
      index: true,
    },
    problemType: {
      type: String,
      default: "coding",
      enum: ["coding", "sql", "debugging", "output", "oop", "dsa", "refactoring"],
      index: true,
    },
    topic: { type: String, required: true, index: true },
    subtopic: { type: String, default: "" },
    difficulty: {
      type: String,
      required: true,
      enum: ["Beginner", "Easy", "Intermediate", "Advanced", "Interview Level", "Expert"],
      index: true,
    },
    statement: { type: String, required: true },
    constraints: { type: [String], default: [] },
    examples: [{ input: String, output: String, explanation: String }],
    hints: { type: [String], default: [] },
    starterCode: { type: String, required: true },
    referenceSolution: { type: String, required: true },
    explanation: { type: String, required: true },
    complexity: {
      time: { type: String, default: "" },
      space: { type: String, default: "" },
    },
    commonMistakes: { type: [String], default: [] },
    learningOutcome: { type: String, default: "" },
    tags: { type: [String], default: [] },
    companyTags: { type: [String], default: [] },
    estimatedMinutes: { type: Number, default: 15 },
    points: { type: Number, default: 10 },
    datasetId: { type: String, default: null },
    isDailyPool: { type: Boolean, default: true },
    testCases: { type: [testCaseSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CodingProblem", codingProblemSchema);
