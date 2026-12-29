const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const Session = require("../models/Session");
const {
  JWT_ACCESS_SECRET,
  JWT_ACCESS_TTL,
  REFRESH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  REFRESH_TTL_MS_DEFAULT,
  REFRESH_TTL_MS_REMEMBER,
  getRefreshCookieOptions,
  getCsrfCookieOptions,
} = require("../config/auth");

function hashOpaqueToken(raw) {
  return crypto.createHash("sha256").update(String(raw || "")).digest("hex");
}

function generateRefreshToken() {
  return crypto.randomBytes(48).toString("base64url");
}

function generateCsrfToken() {
  return crypto.randomBytes(24).toString("base64url");
}

function signAccessToken({ user, sessionId }) {
  return jwt.sign(
    {
      sub: String(user._id),
      sid: String(sessionId),
      role: user.role || "learner",
    },
    JWT_ACCESS_SECRET,
    { expiresIn: JWT_ACCESS_TTL, issuer: "codinglab" }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, JWT_ACCESS_SECRET, { issuer: "codinglab" });
}

function setAuthCookies(res, { refreshToken, maxAgeMs }) {
  const csrfToken = generateCsrfToken();
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(maxAgeMs));
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions(maxAgeMs));
  return csrfToken;
}

function clearAuthCookies(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, { ...getRefreshCookieOptions(0), maxAge: 0 });
  res.clearCookie(CSRF_COOKIE_NAME, { ...getCsrfCookieOptions(0), maxAge: 0 });
}

async function createSessionAndTokens({ user, rememberMe = false, req, res }) {
  const rawRefresh = generateRefreshToken();
  const maxAgeMs = rememberMe ? REFRESH_TTL_MS_REMEMBER : REFRESH_TTL_MS_DEFAULT;
  const expiresAt = new Date(Date.now() + maxAgeMs);

  const session = await Session.create({
    userId: user._id,
    tokenHash: hashOpaqueToken(rawRefresh),
    rememberMe: Boolean(rememberMe),
    userAgent: String(req.headers["user-agent"] || "").slice(0, 300),
    ip: String(req.ip || req.socket?.remoteAddress || "").slice(0, 64),
    expiresAt,
  });

  const accessToken = signAccessToken({ user, sessionId: session._id });
  const csrfToken = setAuthCookies(res, { refreshToken: rawRefresh, maxAgeMs });
  return { accessToken, csrfToken, session };
}

/**
 * Rotates refresh token cleanly.
 * Presenting a previously-revoked refresh token triggers replay detection and revokes ALL user sessions!
 */
async function rotateRefreshSession({ rawRefresh, req, res }) {
  const tokenHash = hashOpaqueToken(rawRefresh);
  const existing = await Session.findOne({ tokenHash });
  if (!existing) {
    const err = new Error("Session expired or invalid. Please sign in again.");
    err.status = 401;
    throw err;
  }

  if (existing.revokedAt) {
    // Replay attack detected -> revoke every active session belonging to this user
    await Session.updateMany({ userId: existing.userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    clearAuthCookies(res);
    const err = new Error("Security alert: session token reuse detected. All sessions have been signed out.");
    err.status = 401;
    throw err;
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    existing.revokedAt = new Date();
    await existing.save();
    clearAuthCookies(res);
    const err = new Error("Session expired. Please sign in again.");
    err.status = 401;
    throw err;
  }

  const maxAgeMs = existing.rememberMe ? REFRESH_TTL_MS_REMEMBER : REFRESH_TTL_MS_DEFAULT;
  const newRawRefresh = generateRefreshToken();
  const nextSession = await Session.create({
    userId: existing.userId,
    tokenHash: hashOpaqueToken(newRawRefresh),
    rememberMe: existing.rememberMe,
    userAgent: String(req.headers["user-agent"] || existing.userAgent || "").slice(0, 300),
    ip: String(req.ip || existing.ip || "").slice(0, 64),
    expiresAt: new Date(Date.now() + maxAgeMs),
    lastUsedAt: new Date(),
  });

  existing.revokedAt = new Date();
  existing.replacedBy = nextSession._id;
  await existing.save();

  const csrfToken = setAuthCookies(res, { refreshToken: newRawRefresh, maxAgeMs });
  return { session: nextSession, userId: existing.userId, csrfToken };
}

async function revokeSessionByRefreshToken(rawRefresh) {
  if (!rawRefresh) return;
  await Session.updateOne(
    { tokenHash: hashOpaqueToken(rawRefresh), revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

async function revokeSessionById(sessionId, userId) {
  return Session.updateOne(
    { _id: sessionId, userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

async function revokeAllUserSessions(userId, exceptSessionId = null) {
  const filter = { userId, revokedAt: null };
  if (exceptSessionId) filter._id = { $ne: exceptSessionId };
  return Session.updateMany(filter, { $set: { revokedAt: new Date() } });
}

module.exports = {
  hashOpaqueToken,
  signAccessToken,
  verifyAccessToken,
  setAuthCookies,
  clearAuthCookies,
  createSessionAndTokens,
  rotateRefreshSession,
  revokeSessionByRefreshToken,
  revokeSessionById,
  revokeAllUserSessions,
};
