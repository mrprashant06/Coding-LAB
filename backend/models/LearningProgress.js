const mongoose = require("mongoose");

const learningProgressSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    pathSlug: { type: String, required: true, index: true },
    completedModuleIds: { type: [String], default: [] },
    lastModuleId: { type: String, default: null },
  },
  { timestamps: true }
);

learningProgressSchema.index({ userId: 1, pathSlug: 1 }, { unique: true });

module.exports = mongoose.model("LearningProgress", learningProgressSchema);
