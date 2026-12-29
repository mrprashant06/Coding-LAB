const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
const { createApp } = require("../server");
const { setEmailTransport } = require("../services/emailService");
const User = require("../models/User");
const OtpChallenge = require("../models/OtpChallenge");
const Session = require("../models/Session");

let mongod;
let app;
const mailbox = [];

function getLatestEmail(to) {
  const list = mailbox.filter((m) => m.to === to);
  return list[list.length - 1] || null;
}

function getLatestOtp(to) {
  const msg = getLatestEmail(to);
  const m = msg?.text?.match(/\b(\d{6})\b/);
  return m ? m[1] : null;
}

function extractCookies(res) {
  const arr = res.headers["set-cookie"] || [];
  const map = {};
  for (const raw of arr) {
    const [pair] = raw.split(";");
    const eq = pair.indexOf("=");
    if (eq > 0) map[pair.slice(0, eq).trim()] = decodeURIComponent(pair.slice(eq + 1).trim());
  }
  return { raw: arr.join("; "), map };
}

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri("codinglab_auth_test"));
  app = createApp();
});

beforeEach(() => {
  mailbox.length = 0;
  setEmailTransport({
    async sendMail(msg) {
      mailbox.push(msg);
      return { messageId: `mock-${mailbox.length}` };
    },
  });
});

after(async () => {
  setEmailTransport(null);
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe("codingLAB Complete Auth & Security Lifecycle", () => {
  it("Returns honest 503 when SMTP is not configured (no orphan user created)", async () => {
    setEmailTransport(null);
    const saved = { host: process.env.SMTP_HOST, user: process.env.SMTP_USER, pass: process.env.SMTP_PASS };
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    try {
      const r = await request(app)
        .post("/api/auth/register")
        .send({ name: "No Smtp", email: "nosmtp@example.com", password: "Strong!Password1", confirmPassword: "Strong!Password1" })
        .expect(503);
      assert.equal(r.body.code, "SMTP_NOT_CONFIGURED");
      assert.equal(await User.countDocuments({ email: "nosmtp@example.com" }), 0);
    } finally {
      if (saved.host) process.env.SMTP_HOST = saved.host;
      if (saved.user) process.env.SMTP_USER = saved.user;
      if (saved.pass) process.env.SMTP_PASS = saved.pass;
    }
  });

  it("Validates registration fields, blocks weak passwords & duplicate verified emails", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ name: "A", email: "bad-email", password: "weak", confirmPassword: "weak" })
      .expect(400);

    await request(app)
      .post("/api/auth/register")
      .send({ name: "Alice Dev", email: "alice@example.com", password: "weak", confirmPassword: "weak" })
      .expect(400);

    await request(app)
      .post("/api/auth/register")
      .send({ name: "Alice Dev", email: "alice@example.com", password: "Strong!Password1", confirmPassword: "Mismatch!Password1" })
      .expect(400);

    const reg = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Alice Dev",
        email: "alice@example.com",
        password: "Strong!Password1",
        confirmPassword: "Strong!Password1",
        phone: "+91 9876543210",
        learningGoal: "Master Java & SQL",
        preferredLanguage: "Java",
      })
      .expect(201);
    assert.equal(reg.body.requires_verification, true);

    // Ensure OTP is NEVER stored plaintext in MongoDB
    const otp = getLatestOtp("alice@example.com");
    assert.ok(/^\d{6}$/.test(otp));
    const storedOtp = await OtpChallenge.findOne({ email: "alice@example.com", purpose: "verify_email" }).lean();
    assert.notEqual(storedOtp.codeHash, otp);
    assert.ok(storedOtp.codeHash.length === 64);

    // Unverified account cannot log in
    const unvLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "Strong!Password1" })
      .expect(403);
    assert.equal(unvLogin.body.code, "EMAIL_UNVERIFIED");

    // Verify OTP activates account & sets HttpOnly refresh cookie + CSRF cookie
    const ver = await request(app)
      .post("/api/auth/verify-email")
      .send({ email: "alice@example.com", otp })
      .expect(200);
    assert.ok(ver.body.access_token);
    assert.equal(ver.body.user.email_verified, true);
    assert.equal(ver.body.user.passwordHash, undefined);
    const ck = extractCookies(ver);
    assert.ok(ck.raw.includes("HttpOnly"));
    assert.ok(ck.map.codinglab_refresh);
    assert.ok(ck.map.codinglab_csrf);

    // OTP replay blocked (one-time consumption)
    await request(app).post("/api/auth/verify-email").send({ email: "alice@example.com", otp }).expect(400);

    // Duplicate verified email rejected
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Alice Clone", email: "alice@example.com", password: "Strong!Password1", confirmPassword: "Strong!Password1" })
      .expect(409);
  });

  it("Handles OTP expiration, max attempts lockout, and password login lockout", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Bob Test", email: "bob@example.com", password: "Strong!Password1", confirmPassword: "Strong!Password1" })
      .expect(201);

    // Wrong OTP 5 times disables challenge
    for (let i = 0; i < 4; i++) {
      await request(app).post("/api/auth/verify-email").send({ email: "bob@example.com", otp: "000000" }).expect(400);
    }
    await request(app).post("/api/auth/verify-email").send({ email: "bob@example.com", otp: "000000" }).expect(429);

    // Resend immediately must be blocked by 60s cooldown (429)
    await request(app).post("/api/auth/resend-otp").send({ email: "bob@example.com", purpose: "verify_email" }).expect(429);

    // Advance lastSentAt past cooldown to simulate waiting 60s, then test expired OTP rejection
    await OtpChallenge.updateMany({ email: "bob@example.com" }, { $set: { lastSentAt: new Date(Date.now() - 65_000) } });
    await request(app).post("/api/auth/resend-otp").send({ email: "bob@example.com", purpose: "verify_email" }).expect(200);
    const freshOtp = getLatestOtp("bob@example.com");
    await OtpChallenge.updateOne({ email: "bob@example.com", consumedAt: null }, { $set: { expiresAt: new Date(Date.now() - 5000) } });
    await request(app).post("/api/auth/verify-email").send({ email: "bob@example.com", otp: freshOtp }).expect(400);

    // Advance cooldown again and verify properly
    await OtpChallenge.updateMany({ email: "bob@example.com" }, { $set: { lastSentAt: new Date(Date.now() - 65_000) } });
    await request(app).post("/api/auth/resend-otp").send({ email: "bob@example.com", purpose: "verify_email" }).expect(200);
    await request(app).post("/api/auth/verify-email").send({ email: "bob@example.com", otp: getLatestOtp("bob@example.com") }).expect(200);

    // 5 wrong passwords lock account temporarily (423)
    for (let i = 0; i < 4; i++) {
      await request(app).post("/api/auth/login").send({ email: "bob@example.com", password: "Wrong!Password1" }).expect(401);
    }
    await request(app).post("/api/auth/login").send({ email: "bob@example.com", password: "Wrong!Password1" }).expect(423);
    await request(app).post("/api/auth/login").send({ email: "bob@example.com", password: "Strong!Password1" }).expect(423);
  });

  it("Supports Email OTP login, Refresh Rotation, Replay Detection, CSRF, and Logout", async () => {
    // Request OTP login for Alice
    await request(app).post("/api/auth/request-login-otp").send({ email: "alice@example.com" }).expect(200);
    const loginOtp = getLatestOtp("alice@example.com");
    const otpRes = await request(app)
      .post("/api/auth/verify-login-otp")
      .send({ email: "alice@example.com", otp: loginOtp, rememberMe: true })
      .expect(200);
    const { raw, map } = extractCookies(otpRes);

    // Missing CSRF header rejected (403)
    await request(app).post("/api/auth/refresh").set("Cookie", raw).expect(403);

    // Valid refresh rotates cookie
    const ref1 = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", raw)
      .set("X-CSRF-Token", map.codinglab_csrf)
      .expect(200);
    const ck2 = extractCookies(ref1);
    assert.notEqual(ck2.map.codinglab_refresh, map.codinglab_refresh);

    // Replaying old revoked refresh token triggers replay detection -> revokes all sessions!
    await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", raw)
      .set("X-CSRF-Token", map.codinglab_csrf)
      .expect(401);
    assert.equal(await Session.countDocuments({ revokedAt: null, userId: otpRes.body.user.id }), 0);

    // Fresh login -> logout revokes session & clears cookies -> /me returns 401
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "Strong!Password1" })
      .expect(200);
    const lc = extractCookies(login);
    await request(app).get("/api/auth/me").set("Authorization", `Bearer ${login.body.access_token}`).expect(200);
    await request(app)
      .post("/api/auth/logout")
      .set("Cookie", lc.raw)
      .set("X-CSRF-Token", lc.map.codinglab_csrf)
      .expect(200);
    await request(app).get("/api/auth/me").set("Authorization", `Bearer ${login.body.access_token}`).expect(401);
  });

  it("Forgot/Reset Password uses generic messages, single-use tokens, rejects old password, revokes sessions", async () => {
    const rKnown = await request(app).post("/api/auth/forgot-password").send({ email: "alice@example.com" }).expect(200);
    const rUnknown = await request(app).post("/api/auth/forgot-password").send({ email: "nobody@example.com" }).expect(200);
    assert.equal(rKnown.body.message, rUnknown.body.message);

    const resetOtp = getLatestOtp("alice@example.com");
    const verReset = await request(app)
      .post("/api/auth/verify-reset-otp")
      .send({ email: "alice@example.com", otp: resetOtp })
      .expect(200);
    const resetToken = verReset.body.reset_token;
    assert.ok(resetToken);

    await request(app)
      .post("/api/auth/reset-password")
      .send({ resetToken, newPassword: "NewStrong!Password2", confirmPassword: "NewStrong!Password2" })
      .expect(200);

    // Reused reset token rejected
    await request(app)
      .post("/api/auth/reset-password")
      .send({ resetToken, newPassword: "Another!Password3", confirmPassword: "Another!Password3" })
      .expect(400);

    // Old password rejected; new password accepted
    await request(app).post("/api/auth/login").send({ email: "alice@example.com", password: "Strong!Password1" }).expect(401);
    await request(app).post("/api/auth/login").send({ email: "alice@example.com", password: "NewStrong!Password2" }).expect(200);
  });

  it("Updates profile, verifies email change OTP, changes password, and deletes account cleanly", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "NewStrong!Password2" })
      .expect(200);
    const token = login.body.access_token;

    // Profile update
    const prof = await request(app)
      .put("/api/users/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Alice Updated", preferredLanguage: "TypeScript", learningGoal: "GATE CS 2027" })
      .expect(200);
    assert.equal(prof.body.user.name, "Alice Updated");
    assert.equal(prof.body.user.preferred_language, "TypeScript");

    // Email change requires password + OTP sent to NEW address
    await request(app)
      .post("/api/users/request-email-change")
      .set("Authorization", `Bearer ${token}`)
      .send({ newEmail: "alice.new@example.com", currentPassword: "NewStrong!Password2" })
      .expect(200);
    const ecOtp = getLatestOtp("alice.new@example.com");
    const ecDone = await request(app)
      .post("/api/users/verify-email-change")
      .set("Authorization", `Bearer ${token}`)
      .send({ newEmail: "alice.new@example.com", otp: ecOtp })
      .expect(200);
    assert.equal(ecDone.body.user.email, "alice.new@example.com");

    // Change password while logged in
    await request(app)
      .put("/api/users/change-password")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: "NewStrong!Password2", newPassword: "Final!Password3", confirmPassword: "Final!Password3" })
      .expect(200);

    // Delete account permanently with confirmation text + password
    await request(app)
      .delete("/api/users/account")
      .set("Authorization", `Bearer ${token}`)
      .send({ password: "Final!Password3", confirmText: "DELETE" })
      .expect(200);
    assert.equal(await User.countDocuments({ email: "alice.new@example.com" }), 0);
  });
});
