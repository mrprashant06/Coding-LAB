const crypto = require("crypto");
const User = require("../models/User");
const Session = require("../models/Session");
const { CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } = require("../config/auth");
const { verifyAccessToken } = require("../services/tokenService");

function extractBearer(req) {
  const h = req.headers.authorization || "";
  if (h.startsWith("Bearer ")) return h.slice(7).trim();
  return null;
}

async function resolveAuthenticatedUser(token) {
  if (!token) return null;
  const payload = verifyAccessToken(token);
  const [user, session] = await Promise.all([
    User.findById(payload.sub),
    Session.findOne({ _id: payload.sid, userId: payload.sub, revokedAt: null, expiresAt: { $gt: new Date() } }).lean(),
  ]);
  if (!user || !session) return null;
  return { user, session };
}

async function requireAuth(req, res, next) {
  try {
    const token = extractBearer(req);
    if (!token) {
      return res.status(401).json({ error: "Authentication required. Please sign in to continue.", code: "AUTH_REQUIRED" });
    }
    const resolved = await resolveAuthenticatedUser(token);
    if (!resolved) {
      return res.status(401).json({ error: "Session expired or revoked. Please sign in again.", code: "SESSION_EXPIRED" });
    }
    const { user, session } = resolved;
    if (user.accountStatus === "disabled") {
      return res.status(403).json({ error: "This account has been disabled.", code: "ACCOUNT_DISABLED" });
    }
    if (!user.emailVerified || user.accountStatus === "pending") {
      return res.status(403).json({ error: "Please verify your email address to access this resource.", code: "EMAIL_UNVERIFIED" });
    }
    req.user = user;
    req.sessionId = session._id;
    return next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Access token expired.", code: "TOKEN_EXPIRED" });
    }
    return res.status(401).json({ error: "Invalid authentication token.", code: "TOKEN_INVALID" });
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearer(req);
    if (!token) {
      req.user = null;
      return next();
    }
    const resolved = await resolveAuthenticatedUser(token);
    if (resolved && resolved.user.emailVerified && resolved.user.accountStatus === "active") {
      req.user = resolved.user;
      req.sessionId = resolved.session._id;
    } else {
      req.user = null;
    }
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

function safeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length || !a.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/**
 * Double-submit CSRF guard for cookie-authenticated endpoints (/api/auth/refresh, /api/auth/logout).
 * Only enforced when a refresh cookie is actually present on the request.
 */
function verifyCsrf(req, res, next) {
  const hasRefreshCookie = Boolean(req.cookies?.[REFRESH_COOKIE_NAME]);
  if (!hasRefreshCookie) return next();

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] || "";
  const headerToken = String(req.headers["x-csrf-token"] || "");
  if (!safeEqualString(cookieToken, headerToken)) {
    return res.status(403).json({ error: "Invalid or missing CSRF token.", code: "CSRF_INVALID" });
  }
  return next();
}

module.exports = { requireAuth, optionalAuth, verifyCsrf };
