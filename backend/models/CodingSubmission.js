const mongoose = require("mongoose");

const codingSubmissionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    problemId: { type: mongoose.Schema.Types.ObjectId, ref: "CodingProblem", default: null, index: true },
    problemUid: { type: String, default: "PLAYGROUND", index: true },
    problemTitle: { type: String, default: "Code Playground" },
    language: { type: String, required: true, enum: ["java", "javascript", "typescript", "sql"], index: true },
    code: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: [
        "Accepted",
        "Wrong Answer",
        "Compilation Error",
        "Runtime Error",
        "Time Limit Exceeded",
        "Memory Limit Exceeded",
        "Partial Accepted",
      ],
      index: true,
    },
    passedCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 0 },
    runtimeMs: { type: Number, default: 0 },
    stderrPreview: { type: String, default: "" },
    notes: { type: String, default: "" },
    mode: { type: String, enum: ["run", "submit", "saved"], default: "submit" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CodingSubmission", codingSubmissionSchema);
