const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Session = require("../models/Session");
const OtpChallenge = require("../models/OtpChallenge");
const PasswordResetToken = require("../models/PasswordResetToken");
const Attempt = require("../models/Attempt");
const Bookmark = require("../models/Bookmark");
const CodingSubmission = require("../models/CodingSubmission");
const LearningProgress = require("../models/LearningProgress");
const UserActivity = require("../models/UserActivity");
const Achievement = require("../models/Achievement");

const { requireAuth } = require("../middleware/authMiddleware");
const { BCRYPT_ROUNDS } = require("../config/auth");
const {
  ALLOWED_LANGUAGES,
  normalizeEmail,
  isValidEmail,
  validatePasswordStrength,
  sanitizeText,
  validatePhone,
  isValidOtpFormat,
} = require("../utils/authValidation");
const { isSmtpConfigured, sendEmail } = require("../services/emailService");
const { securityNotificationEmail } = require("../services/emailTemplates");
const { createOtpChallenge, verifyOtpChallenge } = require("../services/otpService");
const { revokeAllUserSessions, clearAuthCookies } = require("../services/tokenService");

const router = express.Router();
router.use(requireAuth);

// PUT /api/users/profile
router.put("/profile", async (req, res, next) => {
  try {
    const user = req.user;
    if (req.body?.name !== undefined) {
      const name = sanitizeText(req.body.name, 80);
      if (name.length < 2) return res.status(400).json({ error: "Display name must be at least 2 characters." });
      user.name = name;
    }
    if (req.body?.phone !== undefined) {
      const phoneCheck = validatePhone(req.body.phone);
      if (!phoneCheck.valid) return res.status(400).json({ error: "Invalid phone number format." });
      user.phone = phoneCheck.value;
    }
    if (req.body?.preferredLanguage !== undefined || req.body?.preferred_language !== undefined) {
      const lang = sanitizeText(req.body.preferredLanguage ?? req.body.preferred_language, 24);
      if (!ALLOWED_LANGUAGES.includes(lang)) {
        return res.status(400).json({ error: `Preferred language must be one of: ${ALLOWED_LANGUAGES.join(", ")}.` });
      }
      user.preferredLanguage = lang;
    }
    if (req.body?.learningGoal !== undefined || req.body?.learning_goal !== undefined) {
      user.learningGoal = sanitizeText(req.body.learningGoal ?? req.body.learning_goal, 200);
    }
    await user.save();
    return res.json({ message: "Profile updated.", user: user.toPublicProfile() });
  } catch (err) {
    return next(err);
  }
});

// POST /api/users/request-email-change (verifies ownership of new email before updating!)
router.post("/request-email-change", async (req, res, next) => {
  try {
    if (!isSmtpConfigured()) {
      return res.status(503).json({
        error: "SMTP is not configured. Configure SMTP settings in backend/.env to change your email.",
        code: "SMTP_NOT_CONFIGURED",
      });
    }
    const newEmail = normalizeEmail(req.body?.newEmail ?? req.body?.new_email);
    const currentPassword = String(req.body?.currentPassword ?? req.body?.current_password ?? "");
    if (!isValidEmail(newEmail)) return res.status(400).json({ error: "Please enter a valid new email address." });
    if (newEmail === req.user.email) return res.status(400).json({ error: "New email matches your current email." });

    const withHash = await User.findById(req.user._id).select("+passwordHash");
    const ok = await bcrypt.compare(currentPassword, withHash.passwordHash);
    if (!ok) return res.status(401).json({ error: "Current password is incorrect." });

    const taken = await User.exists({ email: newEmail });
    if (taken) return res.status(409).json({ error: "That email address is already registered to another account." });

    const { code, expiryMinutes, cooldownSeconds } = await createOtpChallenge({
      userId: req.user._id,
      email: newEmail,
      targetEmail: newEmail,
      purpose: "email_change",
      requestIp: req.ip,
    });

    const tpl = securityNotificationEmail({
      name: req.user.name,
      title: "Verify your new email address",
      detail: `Enter the code below to confirm changing your codingLAB email address to ${newEmail}.`,
      code,
      expiryMinutes,
    });
    await sendEmail({ to: newEmail, ...tpl });

    return res.json({
      message: `Verification code sent to ${newEmail}.`,
      target_email: newEmail,
      otp_expiry_minutes: expiryMinutes,
      cooldown_seconds: cooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/users/verify-email-change
router.post("/verify-email-change", async (req, res, next) => {
  try {
    const newEmail = normalizeEmail(req.body?.newEmail ?? req.body?.new_email);
    const otp = String(req.body?.otp || "").trim();
    if (!isValidEmail(newEmail) || !isValidOtpFormat(otp)) {
      return res.status(400).json({ error: "Enter the new email and 6-digit OTP code." });
    }

    const challenge = await verifyOtpChallenge({ email: newEmail, purpose: "email_change", code: otp });
    if (String(challenge.userId) !== String(req.user._id)) {
      return res.status(403).json({ error: "This verification code does not belong to your account." });
    }
    const taken = await User.exists({ email: newEmail, _id: { $ne: req.user._id } });
    if (taken) return res.status(409).json({ error: "Email address is no longer available." });

    const oldEmail = req.user.email;
    req.user.email = newEmail;
    req.user.emailVerified = true;
    req.user.emailVerifiedAt = new Date();
    await req.user.save();

    if (isSmtpConfigured()) {
      const tpl = securityNotificationEmail({
        name: req.user.name,
        title: "Your codingLAB email was changed",
        detail: `Your account email was updated from ${oldEmail} to ${newEmail}.`,
      });
      sendEmail({ to: oldEmail, ...tpl }).catch(() => {});
    }

    return res.json({ message: "Email address updated and verified.", user: req.user.toPublicProfile() });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/users/change-password
router.put("/change-password", async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword ?? req.body?.current_password ?? "");
    const newPassword = String(req.body?.newPassword ?? req.body?.new_password ?? "");
    const confirmPassword = String(req.body?.confirmPassword ?? req.body?.confirm_password ?? newPassword);

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Current password and new password are required." });
    }
    const pwCheck = validatePasswordStrength(newPassword);
    if (!pwCheck.valid) return res.status(400).json({ error: pwCheck.message });
    if (newPassword !== confirmPassword) return res.status(400).json({ error: "New passwords do not match." });
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: "New password must be different from your current password." });
    }

    const user = await User.findById(req.user._id).select("+passwordHash");
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Current password is incorrect." });

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.passwordChangedAt = new Date();
    await user.save();

    // Revoke all other sessions while preserving the current active session
    await revokeAllUserSessions(user._id, req.sessionId);

    if (isSmtpConfigured()) {
      const tpl = securityNotificationEmail({
        name: user.name,
        title: "Your password was changed",
        detail: "Your codingLAB password was updated successfully. All other active sessions have been signed out.",
      });
      sendEmail({ to: user.email, ...tpl }).catch(() => {});
    }

    return res.json({ message: "Password updated. Other sessions have been signed out." });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/users/account
router.delete("/account", async (req, res, next) => {
  try {
    const password = String(req.body?.password || "");
    const confirmText = String(req.body?.confirmText ?? req.body?.confirm_text ?? "").trim();
    if (confirmText !== "DELETE") {
      return res.status(400).json({ error: 'Type "DELETE" to confirm permanent account deletion.' });
    }
    const user = await User.findById(req.user._id).select("+passwordHash");
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Password confirmation is incorrect." });

    const uid = user._id;
    await Promise.all([
      Session.deleteMany({ userId: uid }),
      OtpChallenge.deleteMany({ userId: uid }),
      PasswordResetToken.deleteMany({ userId: uid }),
      Attempt.deleteMany({ userId: uid }),
      Bookmark.deleteMany({ userId: uid }),
      CodingSubmission.deleteMany({ userId: uid }),
      LearningProgress.deleteMany({ userId: uid }),
      UserActivity.deleteMany({ userId: uid }),
      Achievement.deleteMany({ userId: uid }),
    ]);
    await user.deleteOne();
    clearAuthCookies(res);

    return res.json({ deleted: true, message: "Your account and personal data have been permanently deleted." });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
