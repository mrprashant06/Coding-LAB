const mongoose = require("mongoose");

const userActivitySchema = new mongoose.Schema(
  {
    dateKey: { type: String, required: true, unique: true, index: true }, // YYYY-MM-DD
    problemsSolved: { type: Number, default: 0 },
    codeSubmissions: { type: Number, default: 0 },
    sqlQueriesRun: { type: Number, default: 0 },
    examsSubmitted: { type: Number, default: 0 },
    lessonsCompleted: { type: Number, default: 0 },
    secondsSpent: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("UserActivity", userActivitySchema);
