const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, default: "", trim: true, maxlength: 24 },
    emailVerified: { type: Boolean, default: false, index: true },
    emailVerifiedAt: { type: Date, default: null },
    accountStatus: {
      type: String,
      enum: ["pending", "active", "locked", "disabled"],
      default: "pending",
      index: true,
    },
    role: { type: String, enum: ["learner", "admin"], default: "learner" },
    preferredLanguage: {
      type: String,
      enum: ["Java", "JavaScript", "TypeScript", "SQL", "Mixed"],
      default: "Java",
    },
    learningGoal: { type: String, default: "", trim: true, maxlength: 200 },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.methods.isTemporarilyLocked = function isTemporarilyLocked() {
  return Boolean(this.lockedUntil && this.lockedUntil.getTime() > Date.now());
};

userSchema.methods.toPublicProfile = function toPublicProfile() {
  const parts = String(this.name || "").trim().split(/\s+/).filter(Boolean);
  const initials = parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : (parts[0] || "CL").slice(0, 2).toUpperCase();
  return {
    id: String(this._id),
    name: this.name,
    initials,
    email: this.email,
    phone: this.phone || "",
    email_verified: Boolean(this.emailVerified),
    email_verified_at: this.emailVerifiedAt || null,
    account_status: this.accountStatus,
    role: this.role,
    preferred_language: this.preferredLanguage,
    learning_goal: this.learningGoal || "",
    last_login_at: this.lastLoginAt || null,
    password_changed_at: this.passwordChangedAt || null,
    created_at: this.createdAt || null,
    updated_at: this.updatedAt || null,
  };
};

module.exports = mongoose.model("User", userSchema);
