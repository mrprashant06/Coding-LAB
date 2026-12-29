const express = require("express");
const authCtrl = require("../controllers/authController");
const { requireAuth, verifyCsrf } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimit");

const router = express.Router();

const isTest = process.env.NODE_ENV === "test";
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 200 : 12,
  message: "Too many login attempts. Please wait before trying again.",
});
const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 200 : 10,
  message: "Too many OTP requests. Please wait before requesting another code.",
});
const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: isTest ? 200 : 15,
  message: "Too many registration attempts from this IP. Please try again later.",
});
const forgotLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 200 : 8,
  message: "Too many password reset requests. Please try again shortly.",
});

router.post("/register", registerLimiter, authCtrl.register);
router.post("/verify-email", otpLimiter, authCtrl.verifyEmail);
router.post("/resend-otp", otpLimiter, authCtrl.resendOtp);

router.post("/login", loginLimiter, authCtrl.login);
router.post("/request-login-otp", otpLimiter, authCtrl.requestLoginOtp);
router.post("/verify-login-otp", otpLimiter, authCtrl.verifyLoginOtp);

router.post("/forgot-password", forgotLimiter, authCtrl.forgotPassword);
router.post("/verify-reset-otp", otpLimiter, authCtrl.verifyResetOtp);
router.post("/reset-password", forgotLimiter, authCtrl.resetPassword);

router.post("/refresh", verifyCsrf, authCtrl.refresh);
router.post("/logout", verifyCsrf, authCtrl.logout);

// Authenticated account session endpoints
router.get("/me", requireAuth, authCtrl.me);
router.post("/logout-all", requireAuth, authCtrl.logoutAll);
router.get("/sessions", requireAuth, authCtrl.listSessions);
router.delete("/sessions/:id", requireAuth, authCtrl.revokeOneSession);

module.exports = router;
