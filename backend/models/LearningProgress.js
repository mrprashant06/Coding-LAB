const mongoose = require("mongoose");

const learningProgressSchema = new mongoose.Schema(
  {
    pathSlug: { type: String, required: true, unique: true, index: true },
    completedModuleIds: { type: [String], default: [] },
    lastModuleId: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LearningProgress", learningProgressSchema);
