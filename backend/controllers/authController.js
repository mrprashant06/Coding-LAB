const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Session = require("../models/Session");
const {
  BCRYPT_ROUNDS,
  MAX_LOGIN_ATTEMPTS,
  LOCKOUT_MINUTES,
  OTP_EXPIRY_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
  REFRESH_COOKIE_NAME,
} = require("../config/auth");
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
const {
  accountVerificationEmail,
  loginOtpEmail,
  passwordResetOtpEmail,
  passwordResetConfirmationEmail,
  newLoginAlertEmail,
} = require("../services/emailTemplates");
const {
  createOtpChallenge,
  verifyOtpChallenge,
  createPasswordResetToken,
  consumePasswordResetToken,
  invalidateAllResetTokens,
} = require("../services/otpService");
const {
  createSessionAndTokens,
  rotateRefreshSession,
  revokeSessionByRefreshToken,
  revokeSessionById,
  revokeAllUserSessions,
  clearAuthCookies,
  signAccessToken,
} = require("../services/tokenService");

function requireSmtpOr503(res) {
  if (!isSmtpConfigured()) {
    res.status(503).json({
      error:
        "Email service (SMTP) is not configured yet. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM_EMAIL in backend/.env (see README.md for Mailtrap dev setup).",
      code: "SMTP_NOT_CONFIGURED",
    });
    return false;
  }
  return true;
}

function sendLoginAlertAsync(user, method, req) {
  if (!isSmtpConfigured()) return;
  const tpl = newLoginAlertEmail({
    name: user.name,
    method,
    ip: req.ip || "",
    userAgent: String(req.headers["user-agent"] || "").slice(0, 180),
    timestamp: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
  });
  // Fire-and-forget alert so sign-in isn't blocked if alert email hiccups
  sendEmail({ to: user.email, ...tpl }).catch(() => {});
}

// POST /api/auth/register
async function register(req, res, next) {
  try {
    if (!requireSmtpOr503(res)) return undefined;

    const name = sanitizeText(req.body?.name, 80);
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    const confirmPassword = String(req.body?.confirmPassword ?? req.body?.confirm_password ?? password);
    const phoneCheck = validatePhone(req.body?.phone);
    const learningGoal = sanitizeText(req.body?.learningGoal ?? req.body?.learning_goal, 200);
    const prefRaw = sanitizeText(req.body?.preferredLanguage ?? req.body?.preferred_language, 24);
    const preferredLanguage = ALLOWED_LANGUAGES.includes(prefRaw) ? prefRaw : "Java";

    if (name.length < 2) return res.status(400).json({ error: "Full name must be at least 2 characters." });
    if (!isValidEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });
    if (!phoneCheck.valid) return res.status(400).json({ error: "Please enter a valid phone number." });

    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) return res.status(400).json({ error: pwCheck.message });
    if (password !== confirmPassword) return res.status(400).json({ error: "Passwords do not match." });

    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.emailVerified) {
        return res.status(409).json({ error: "An account with this email already exists. Please sign in instead." });
      }
      // Existing unverified account -> allow re-issuing verification OTP cleanly
      const { code, expiryMinutes, cooldownSeconds } = await createOtpChallenge({
        userId: existing._id,
        email,
        purpose: "verify_email",
        requestIp: req.ip,
      });
      const tpl = accountVerificationEmail({ name: existing.name, code, expiryMinutes });
      await sendEmail({ to: email, ...tpl });
      return res.status(200).json({
        message: "Account already pending verification. A new verification code was sent to your email.",
        email,
        requires_verification: true,
        otp_expiry_minutes: expiryMinutes,
        cooldown_seconds: cooldownSeconds,
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await User.create({
      name,
      email,
      passwordHash,
      phone: phoneCheck.value,
      preferredLanguage,
      learningGoal,
      emailVerified: false,
      accountStatus: "pending",
    });

    try {
      const { code, expiryMinutes, cooldownSeconds } = await createOtpChallenge({
        userId: user._id,
        email,
        purpose: "verify_email",
        requestIp: req.ip,
      });
      const tpl = accountVerificationEmail({ name, code, expiryMinutes });
      await sendEmail({ to: email, ...tpl });
      return res.status(201).json({
        message: "Account created! Enter the 6-digit verification code sent to your email.",
        email,
        requires_verification: true,
        otp_expiry_minutes: expiryMinutes,
        cooldown_seconds: cooldownSeconds,
      });
    } catch (emailErr) {
      // Clean rollback if SMTP send fails so no orphan unverified row blocks future registration
      await User.deleteOne({ _id: user._id });
      throw emailErr;
    }
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/verify-email
async function verifyEmail(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();
    if (!isValidEmail(email) || !isValidOtpFormat(otp)) {
      return res.status(400).json({ error: "Enter a valid email and 6-digit verification code." });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: "Invalid email or verification code." });

    await verifyOtpChallenge({ email, purpose: "verify_email", code: otp });

    user.emailVerified = true;
    user.emailVerifiedAt = new Date();
    user.accountStatus = "active";
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date();
    await user.save();

    const { accessToken, csrfToken } = await createSessionAndTokens({ user, rememberMe: false, req, res });
    return res.json({
      message: "Email verified! Welcome to codingLAB.",
      access_token: accessToken,
      csrf_token: csrfToken,
      user: user.toPublicProfile(),
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/resend-otp
async function resendOtp(req, res, next) {
  try {
    if (!requireSmtpOr503(res)) return undefined;

    const email = normalizeEmail(req.body?.email);
    const purpose = String(req.body?.purpose || "verify_email").trim();
    if (!isValidEmail(email) || !["verify_email", "login_otp", "password_reset"].includes(purpose)) {
      return res.status(400).json({ error: "Valid email and OTP purpose are required." });
    }

    // Generic message for login_otp & password_reset to avoid user enumeration
    const genericResp = {
      message: "If an eligible account matches that email, a new 6-digit code has been sent.",
      otp_expiry_minutes: OTP_EXPIRY_MINUTES,
      cooldown_seconds: OTP_RESEND_COOLDOWN_SECONDS,
    };

    const user = await User.findOne({ email });
    if (!user) return res.json(genericResp);
    if (purpose === "verify_email" && user.emailVerified) {
      return res.status(400).json({ error: "This email is already verified. Please sign in." });
    }
    if ((purpose === "login_otp" || purpose === "password_reset") && (!user.emailVerified || user.accountStatus === "disabled")) {
      return res.json(genericResp);
    }

    const { code, expiryMinutes, cooldownSeconds } = await createOtpChallenge({
      userId: user._id,
      email,
      purpose,
      requestIp: req.ip,
    });

    const tpl =
      purpose === "verify_email"
        ? accountVerificationEmail({ name: user.name, code, expiryMinutes })
        : purpose === "login_otp"
          ? loginOtpEmail({ name: user.name, code, expiryMinutes, ip: req.ip })
          : passwordResetOtpEmail({ name: user.name, code, expiryMinutes });

    await sendEmail({ to: email, ...tpl });
    return res.json({
      message: genericResp.message,
      otp_expiry_minutes: expiryMinutes,
      cooldown_seconds: cooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    const rememberMe = Boolean(req.body?.rememberMe ?? req.body?.remember_me);

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (user.accountStatus === "disabled") {
      return res.status(403).json({ error: "This account has been disabled. Contact support.", code: "ACCOUNT_DISABLED" });
    }

    if (user.isTemporarilyLocked()) {
      const mins = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000));
      return res.status(423).json({
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`,
        code: "ACCOUNT_LOCKED",
      });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000);
        user.accountStatus = user.emailVerified ? "locked" : user.accountStatus;
        await user.save();
        return res.status(423).json({
          error: `Too many failed login attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`,
          code: "ACCOUNT_LOCKED",
        });
      }
      await user.save();
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (!user.emailVerified || user.accountStatus === "pending") {
      return res.status(403).json({
        error: "Please verify your email address before signing in.",
        code: "EMAIL_UNVERIFIED",
        email: user.email,
      });
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.accountStatus = "active";
    user.lastLoginAt = new Date();
    await user.save();

    const { accessToken, csrfToken } = await createSessionAndTokens({ user, rememberMe, req, res });
    sendLoginAlertAsync(user, "Email & Password", req);

    return res.json({
      message: "Signed in successfully.",
      access_token: accessToken,
      csrf_token: csrfToken,
      user: user.toPublicProfile(),
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/request-login-otp
async function requestLoginOtp(req, res, next) {
  try {
    if (!requireSmtpOr503(res)) return undefined;

    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });

    const generic = {
      message: "If a verified account matches that email, a 6-digit sign-in OTP has been sent.",
      otp_expiry_minutes: OTP_EXPIRY_MINUTES,
      cooldown_seconds: OTP_RESEND_COOLDOWN_SECONDS,
    };

    const user = await User.findOne({ email });
    if (!user || !user.emailVerified || user.accountStatus === "disabled") {
      return res.json(generic);
    }

    const { code, expiryMinutes, cooldownSeconds } = await createOtpChallenge({
      userId: user._id,
      email,
      purpose: "login_otp",
      requestIp: req.ip,
    });
    const tpl = loginOtpEmail({ name: user.name, code, expiryMinutes, ip: req.ip });
    await sendEmail({ to: email, ...tpl });

    return res.json({
      message: generic.message,
      otp_expiry_minutes: expiryMinutes,
      cooldown_seconds: cooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/verify-login-otp
async function verifyLoginOtp(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();
    const rememberMe = Boolean(req.body?.rememberMe ?? req.body?.remember_me);

    if (!isValidEmail(email) || !isValidOtpFormat(otp)) {
      return res.status(400).json({ error: "Enter a valid email and 6-digit OTP code." });
    }

    const user = await User.findOne({ email });
    if (!user || !user.emailVerified || user.accountStatus === "disabled") {
      return res.status(400).json({ error: "Invalid email or OTP code." });
    }

    await verifyOtpChallenge({ email, purpose: "login_otp", code: otp });

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.accountStatus = "active";
    user.lastLoginAt = new Date();
    await user.save();

    const { accessToken, csrfToken } = await createSessionAndTokens({ user, rememberMe, req, res });
    sendLoginAlertAsync(user, "Email OTP", req);

    return res.json({
      message: "Signed in with Email OTP.",
      access_token: accessToken,
      csrf_token: csrfToken,
      user: user.toPublicProfile(),
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/forgot-password
async function forgotPassword(req, res, next) {
  try {
    if (!requireSmtpOr503(res)) return undefined;

    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });

    const generic = {
      message: "If an account exists for that email address, we have sent a 6-digit password reset code.",
      otp_expiry_minutes: OTP_EXPIRY_MINUTES,
      cooldown_seconds: OTP_RESEND_COOLDOWN_SECONDS,
    };

    const user = await User.findOne({ email });
    if (!user || user.accountStatus === "disabled") {
      return res.json(generic);
    }

    const { code, expiryMinutes, cooldownSeconds } = await createOtpChallenge({
      userId: user._id,
      email,
      purpose: "password_reset",
      requestIp: req.ip,
    });
    const tpl = passwordResetOtpEmail({ name: user.name, code, expiryMinutes });
    await sendEmail({ to: email, ...tpl });

    return res.json({
      message: generic.message,
      otp_expiry_minutes: expiryMinutes,
      cooldown_seconds: cooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/verify-reset-otp
async function verifyResetOtp(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();
    if (!isValidEmail(email) || !isValidOtpFormat(otp)) {
      return res.status(400).json({ error: "Enter a valid email and 6-digit reset OTP." });
    }

    const user = await User.findOne({ email });
    if (!user || user.accountStatus === "disabled") {
      return res.status(400).json({ error: "Invalid email or reset code." });
    }

    await verifyOtpChallenge({ email, purpose: "password_reset", code: otp });
    const { resetToken, expiresAt, expiryMinutes } = await createPasswordResetToken({
      userId: user._id,
      requestIp: req.ip,
    });

    return res.json({
      message: "Reset code verified. Enter your new password below.",
      reset_token: resetToken,
      expires_at: expiresAt,
      expiry_minutes: expiryMinutes,
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/reset-password
async function resetPassword(req, res, next) {
  try {
    const resetToken = String(req.body?.resetToken ?? req.body?.reset_token ?? "").trim();
    const newPassword = String(req.body?.newPassword ?? req.body?.new_password ?? "");
    const confirmPassword = String(req.body?.confirmPassword ?? req.body?.confirm_password ?? newPassword);

    const pwCheck = validatePasswordStrength(newPassword);
    if (!pwCheck.valid) return res.status(400).json({ error: pwCheck.message });
    if (newPassword !== confirmPassword) return res.status(400).json({ error: "Passwords do not match." });

    const tokenDoc = await consumePasswordResetToken(resetToken);
    const user = await User.findById(tokenDoc.userId).select("+passwordHash");
    if (!user) return res.status(400).json({ error: "Account not found." });

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.passwordChangedAt = new Date();
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    if (user.accountStatus === "locked") user.accountStatus = "active";
    await user.save();

    await invalidateAllResetTokens(user._id);
    await revokeAllUserSessions(user._id);
    clearAuthCookies(res);

    if (isSmtpConfigured()) {
      const tpl = passwordResetConfirmationEmail({
        name: user.name,
        timestamp: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
      });
      sendEmail({ to: user.email, ...tpl }).catch(() => {});
    }

    return res.json({ message: "Password reset successful. Please sign in with your new password." });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/refresh
async function refresh(req, res, next) {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawRefresh) {
      return res.status(401).json({ error: "No active session found.", code: "NO_SESSION" });
    }

    const { session, userId, csrfToken } = await rotateRefreshSession({ rawRefresh, req, res });
    const user = await User.findById(userId);
    if (!user || !user.emailVerified || user.accountStatus === "disabled") {
      await revokeSessionById(session._id, userId);
      clearAuthCookies(res);
      return res.status(401).json({ error: "Session is no longer valid.", code: "SESSION_INVALID" });
    }

    const accessToken = signAccessToken({ user, sessionId: session._id });
    return res.json({
      access_token: accessToken,
      csrf_token: csrfToken,
      user: user.toPublicProfile(),
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/logout
async function logout(req, res, next) {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
    await revokeSessionByRefreshToken(rawRefresh);
    clearAuthCookies(res);
    return res.json({ message: "Logged out successfully." });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/logout-all
async function logoutAll(req, res, next) {
  try {
    await revokeAllUserSessions(req.user._id);
    clearAuthCookies(res);
    return res.json({ message: "All sessions have been signed out." });
  } catch (err) {
    return next(err);
  }
}

// GET /api/auth/me
async function me(req, res) {
  return res.json({
    user: req.user.toPublicProfile(),
    smtp_configured: isSmtpConfigured(),
  });
}

// GET /api/auth/sessions
async function listSessions(req, res, next) {
  try {
    const docs = await Session.find({
      userId: req.user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastUsedAt: -1 })
      .lean();

    res.json({
      sessions: docs.map((s) => ({
        id: String(s._id),
        user_agent: s.userAgent || "Unknown device",
        ip: s.ip || "",
        remember_me: Boolean(s.rememberMe),
        current: String(s._id) === String(req.sessionId),
        created_at: s.createdAt,
        last_used_at: s.lastUsedAt,
        expires_at: s.expiresAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/auth/sessions/:id
async function revokeOneSession(req, res, next) {
  try {
    await revokeSessionById(req.params.id, req.user._id);
    res.json({ revoked: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  verifyEmail,
  resendOtp,
  login,
  requestLoginOtp,
  verifyLoginOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  refresh,
  logout,
  logoutAll,
  me,
  listSessions,
  revokeOneSession,
};
