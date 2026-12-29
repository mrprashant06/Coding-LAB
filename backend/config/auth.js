const crypto = require("crypto");

const IS_PROD = process.env.NODE_ENV === "production";
const IS_TEST = process.env.NODE_ENV === "test";

function resolveSecret(envKey) {
  const val = process.env[envKey];
  if (val && val.length >= 24 && !val.startsWith("replace-with-")) return val;
  if (IS_PROD) {
    throw new Error(`[Security Error] ${envKey} must be set to a strong random secret (>= 24 chars) in production.`);
  }
  // Ephemeral random dev/test secret (never hardcoded; tokens invalidate cleanly on restart if unset)
  return crypto.randomBytes(32).toString("hex");
}

const JWT_ACCESS_SECRET = resolveSecret("JWT_ACCESS_SECRET");
const OTP_SECRET = resolveSecret("OTP_SECRET");
const JWT_ACCESS_TTL = process.env.JWT_ACCESS_TTL || "15m";
const BCRYPT_ROUNDS = Math.max(IS_TEST ? 10 : 12, parseInt(process.env.BCRYPT_ROUNDS || (IS_TEST ? "10" : "12"), 10) || 12);

const OTP_EXPIRY_MINUTES = Math.max(1, parseInt(process.env.OTP_EXPIRY_MINUTES || "5", 10) || 5);
const OTP_MAX_ATTEMPTS = Math.max(1, parseInt(process.env.OTP_MAX_ATTEMPTS || "5", 10) || 5);
const OTP_RESEND_COOLDOWN_SECONDS = Math.max(IS_TEST ? 1 : 30, parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || "60", 10) || 60);
const RESET_TOKEN_EXPIRY_MINUTES = Math.max(5, parseInt(process.env.RESET_TOKEN_EXPIRY_MINUTES || "10", 10) || 10);

const MAX_LOGIN_ATTEMPTS = Math.max(3, parseInt(process.env.MAX_LOGIN_ATTEMPTS || "5", 10) || 5);
const LOCKOUT_MINUTES = Math.max(1, parseInt(process.env.LOCKOUT_MINUTES || "15", 10) || 15);

const REFRESH_COOKIE_NAME = "codinglab_refresh";
const CSRF_COOKIE_NAME = "codinglab_csrf";
const REFRESH_TTL_MS_DEFAULT = 24 * 60 * 60 * 1000; // 24 hours
const REFRESH_TTL_MS_REMEMBER = 30 * 24 * 60 * 60 * 1000; // 30 days

const COOKIE_SECURE = IS_PROD || String(process.env.COOKIE_SECURE || "").toLowerCase() === "true";

function getRefreshCookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: maxAgeMs,
  };
}

function getCsrfCookieOptions(maxAgeMs) {
  return {
    httpOnly: false,
    secure: COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeMs,
  };
}

function getAllowedOrigins() {
  const raw =
    process.env.CORS_ORIGINS ||
    "http://127.0.0.1:5000,http://localhost:5000,http://127.0.0.1:5173,http://localhost:5173";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

module.exports = {
  IS_PROD,
  IS_TEST,
  JWT_ACCESS_SECRET,
  OTP_SECRET,
  JWT_ACCESS_TTL,
  BCRYPT_ROUNDS,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  RESET_TOKEN_EXPIRY_MINUTES,
  MAX_LOGIN_ATTEMPTS,
  LOCKOUT_MINUTES,
  REFRESH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  REFRESH_TTL_MS_DEFAULT,
  REFRESH_TTL_MS_REMEMBER,
  COOKIE_SECURE,
  getRefreshCookieOptions,
  getCsrfCookieOptions,
  getAllowedOrigins,
};
