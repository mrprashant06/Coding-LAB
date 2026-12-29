const mongoose = require("mongoose");

const attemptAnswerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
    selectedOption: { type: String, enum: ["A", "B", "C", "D", null], default: null },
    isCorrect: { type: Boolean, default: null },
    marksAwarded: { type: Number, default: 0 },
    timeSpentSeconds: { type: Number, default: 0 },
    markedForReview: { type: Boolean, default: false },
    visited: { type: Boolean, default: false },
    hintUsed: { type: Boolean, default: false },
    marksPos: { type: Number, default: 1.0 },
    marksNeg: { type: Number, default: 0.0 },
  },
  { _id: false }
);

const attemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    presetId: { type: String, required: true, index: true },
    presetName: { type: String, required: true },
    mode: { type: String, required: true, enum: ["exam", "practice", "thinking"] },
    totalQuestions: { type: Number, required: true },
    durationSeconds: { type: Number, default: 0 },
    marksCorrect: { type: Number, default: 1.0 },
    marksWrong: { type: Number, default: 0.0 },
    weighted: { type: Boolean, default: false },
    questionOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: "Question" }],
    answers: [attemptAnswerSchema],
    status: {
      type: String,
      enum: ["in_progress", "submitted"],
      default: "in_progress",
      index: true,
    },
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    wrongCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
    timeTakenSeconds: { type: Number, default: 0 },
    submittedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Attempt", attemptSchema);
