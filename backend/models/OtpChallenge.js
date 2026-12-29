const mongoose = require("mongoose");

const otpChallengeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    targetEmail: { type: String, default: null, lowercase: true, trim: true }, // used for email_change
    purpose: {
      type: String,
      required: true,
      enum: ["verify_email", "login_otp", "password_reset", "email_change"],
      index: true,
    },
    codeHash: { type: String, required: true },
    salt: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    lastSentAt: { type: Date, default: Date.now },
    consumedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
    requestIp: { type: String, default: "" },
  },
  { timestamps: true }
);

// MongoDB TTL cleanup after expiry + lookup index
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 });
otpChallengeSchema.index({ email: 1, purpose: 1, createdAt: -1 });

module.exports = mongoose.model("OtpChallenge", otpChallengeSchema);
