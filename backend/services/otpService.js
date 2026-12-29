const crypto = require("crypto");
const OtpChallenge = require("../models/OtpChallenge");
const PasswordResetToken = require("../models/PasswordResetToken");
const {
  OTP_SECRET,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  RESET_TOKEN_EXPIRY_MINUTES,
} = require("../config/auth");

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(code, salt, purpose, email) {
  return crypto
    .createHmac("sha256", OTP_SECRET)
    .update(`${purpose}:${email}:${salt}:${code}`)
    .digest("hex");
}

function hashResetToken(rawToken) {
  return crypto
    .createHmac("sha256", OTP_SECRET)
    .update(`reset:${rawToken}`)
    .digest("hex");
}

function safeEqualHex(a, b) {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

async function getResendWaitSeconds({ email, purpose }) {
  const latest = await OtpChallenge.findOne({ email, purpose }).sort({ createdAt: -1 }).lean();
  if (!latest) return 0;
  const elapsedSec = (Date.now() - new Date(latest.lastSentAt).getTime()) / 1000;
  const wait = Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - elapsedSec);
  return wait > 0 ? wait : 0;
}

/**
 * Issues a cryptographically random 6-digit OTP stored strictly as a salted HMAC-SHA256 hash.
 * Invalidates prior unconsumed challenges for the same user/purpose.
 */
async function createOtpChallenge({ userId, email, targetEmail = null, purpose, requestIp = "" }) {
  const wait = await getResendWaitSeconds({ email, purpose });
  if (wait > 0) {
    const err = new Error(`Please wait ${wait} seconds before requesting a new OTP.`);
    err.status = 429;
    err.retryAfterSeconds = wait;
    throw err;
  }

  // Mark prior unconsumed challenges for this purpose as consumed so only latest OTP works
  await OtpChallenge.updateMany(
    { userId, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );

  const code = generateSixDigitOtp();
  const salt = crypto.randomBytes(16).toString("hex");
  const codeHash = hashOtp(code, salt, purpose, email);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  const challenge = await OtpChallenge.create({
    userId,
    email,
    targetEmail,
    purpose,
    codeHash,
    salt,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    lastSentAt: new Date(),
    expiresAt,
    requestIp: String(requestIp || "").slice(0, 64),
  });

  return {
    code,
    challenge,
    expiresAt,
    expiryMinutes: OTP_EXPIRY_MINUTES,
    cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  };
}

/**
 * Verifies an OTP once, enforces max attempts and expiration, and consumes atomically.
 */
async function verifyOtpChallenge({ email, purpose, code }) {
  const cleanCode = String(code || "").trim();
  const challenge = await OtpChallenge.findOne({ email, purpose, consumedAt: null }).sort({ createdAt: -1 });
  if (!challenge) {
    const err = new Error("No active OTP found. Please request a new code.");
    err.status = 400;
    throw err;
  }
  if (challenge.expiresAt.getTime() <= Date.now()) {
    challenge.consumedAt = new Date();
    await challenge.save();
    const err = new Error("This OTP has expired. Please request a new code.");
    err.status = 400;
    throw err;
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    challenge.consumedAt = new Date();
    await challenge.save();
    const err = new Error("Too many invalid OTP attempts. Please request a new code.");
    err.status = 429;
    throw err;
  }

  const candidateHash = hashOtp(cleanCode, challenge.salt, purpose, email);
  const match = safeEqualHex(candidateHash, challenge.codeHash);

  if (!match) {
    challenge.attempts += 1;
    const remaining = Math.max(0, challenge.maxAttempts - challenge.attempts);
    if (remaining === 0) challenge.consumedAt = new Date();
    await challenge.save();
    const err = new Error(
      remaining > 0
        ? `Invalid OTP code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
        : "Too many invalid OTP attempts. This code is now disabled; request a new one."
    );
    err.status = remaining === 0 ? 429 : 400;
    throw err;
  }

  // Atomic one-time consumption to prevent concurrent replay
  const consumed = await OtpChallenge.findOneAndUpdate(
    { _id: challenge._id, consumedAt: null },
    { $set: { consumedAt: new Date() } },
    { new: true }
  );
  if (!consumed) {
    const err = new Error("This OTP has already been used. Please request a new code.");
    err.status = 400;
    throw err;
  }
  return consumed;
}

async function createPasswordResetToken({ userId, requestIp = "" }) {
  // Invalidate any prior outstanding reset tokens for this user
  await PasswordResetToken.updateMany(
    { userId, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MINUTES * 60 * 1000);
  await PasswordResetToken.create({
    userId,
    tokenHash,
    expiresAt,
    requestIp: String(requestIp || "").slice(0, 64),
  });
  return { resetToken: rawToken, expiresAt, expiryMinutes: RESET_TOKEN_EXPIRY_MINUTES };
}

async function consumePasswordResetToken(rawToken) {
  const clean = String(rawToken || "").trim();
  if (!clean || clean.length < 20) {
    const err = new Error("Invalid or expired password reset token.");
    err.status = 400;
    throw err;
  }
  const tokenHash = hashResetToken(clean);
  const doc = await PasswordResetToken.findOneAndUpdate(
    { tokenHash, consumedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { consumedAt: new Date() } },
    { new: true }
  );
  if (!doc) {
    const err = new Error("This password reset link or token is invalid, expired, or has already been used.");
    err.status = 400;
    throw err;
  }
  return doc;
}

async function invalidateAllResetTokens(userId) {
  await PasswordResetToken.updateMany({ userId, consumedAt: null }, { $set: { consumedAt: new Date() } });
  await OtpChallenge.updateMany({ userId, purpose: "password_reset", consumedAt: null }, { $set: { consumedAt: new Date() } });
}

module.exports = {
  createOtpChallenge,
  verifyOtpChallenge,
  getResendWaitSeconds,
  createPasswordResetToken,
  consumePasswordResetToken,
  invalidateAllResetTokens,
};
