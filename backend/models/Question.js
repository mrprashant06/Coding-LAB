const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, trim: true, index: true },
    title: { type: String, default: "", trim: true },
    subject: { type: String, required: true, trim: true, index: true },
    topic: { type: String, required: true, trim: true, index: true },
    subtopic: { type: String, default: "", trim: true },
    difficulty: {
      type: String,
      required: true,
      enum: ["Beginner", "Easy", "Medium", "Intermediate", "Hard", "Advanced", "Interview Level", "Expert"],
      index: true,
    },
    questionType: {
      type: String,
      default: "mcq",
      enum: ["mcq", "output", "debugging", "interview"],
    },
    prompt: { type: String, required: true, trim: true },
    context: { type: mongoose.Schema.Types.Mixed, default: null },
    code: { type: String, default: null },
    codeLang: { type: String, default: null },
    options: {
      type: [String],
      required: true,
      validate: [
        {
          validator: (arr) => Array.isArray(arr) && arr.length === 4 && arr.every((o) => o && o.trim()),
          message: "Options must contain exactly 4 non-empty choices.",
        },
        {
          validator: (arr) => new Set(arr.map((s) => s.trim())).size === 4,
          message: "All 4 options must be distinct.",
        },
      ],
    },
    answer: { type: String, required: true, enum: ["A", "B", "C", "D"] },
    hint: { type: String, required: true, trim: true },
    explanation: { type: String, required: true, trim: true },
    examTip: { type: String, required: true, trim: true },
    expectedOutcome: { type: String, default: "" },
    tags: { type: [String], default: [] },
    estimatedSeconds: { type: Number, default: 60 },
    companyTags: { type: [String], default: [] },
    isCustom: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  },
  { timestamps: true }
);

questionSchema.methods.toApi = function toApi({ includeAnswer = false, bookmarked = false, marksInfo = null } = {}) {
  const doc = {
    id: String(this._id),
    uid: this.uid,
    title: this.title || "",
    subject: this.subject,
    topic: this.topic,
    subtopic: this.subtopic || "",
    difficulty: this.difficulty,
    question_type: this.questionType || "mcq",
    prompt: this.prompt,
    context: this.context || null,
    code: this.code || null,
    code_lang: this.codeLang || null,
    options: this.options,
    tags: this.tags || [],
    company_tags: this.companyTags || [],
    estimated_seconds: this.estimatedSeconds || 60,
    is_custom: Boolean(this.isCustom),
    bookmarked: Boolean(bookmarked),
  };
  if (marksInfo) {
    doc.marks_pos = marksInfo.pos;
    doc.marks_neg = marksInfo.neg;
  }
  if (includeAnswer) {
    doc.answer = this.answer;
    doc.hint = this.hint;
    doc.explanation = this.explanation;
    doc.exam_tip = this.examTip;
    doc.expected_outcome = this.expectedOutcome || "";
  }
  return doc;
};

module.exports = mongoose.model("Question", questionSchema);
