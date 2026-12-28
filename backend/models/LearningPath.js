const mongoose = require("mongoose");

const learningPathSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    language: { type: String, required: true },
    description: { type: String, required: true },
    estimatedHours: { type: Number, default: 12 },
    modules: [
      {
        moduleId: { type: String, required: true },
        title: { type: String, required: true },
        summary: { type: String, required: true },
        keyPoints: { type: [String], default: [] },
        linkedMcqSubject: { type: String, default: "" },
        linkedTopic: { type: String, default: "" },
        linkedProblemUids: { type: [String], default: [] },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("LearningPath", learningPathSchema);
