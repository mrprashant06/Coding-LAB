const mongoose = require("mongoose");

const userActivitySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dateKey: { type: String, required: true, index: true }, // YYYY-MM-DD
    problemsSolved: { type: Number, default: 0 },
    codeSubmissions: { type: Number, default: 0 },
    sqlQueriesRun: { type: Number, default: 0 },
    examsSubmitted: { type: Number, default: 0 },
    lessonsCompleted: { type: Number, default: 0 },
    secondsSpent: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userActivitySchema.index({ userId: 1, dateKey: 1 }, { unique: true });

module.exports = mongoose.model("UserActivity", userActivitySchema);
