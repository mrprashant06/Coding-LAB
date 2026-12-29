const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
const { createApp } = require("../server");
const { reseedAll } = require("../services/seedService");
const { setEmailTransport } = require("../services/emailService");
const Question = require("../models/Question");

let mongod;
let app;
let accessToken;
const sentEmails = [];

function extractLatestOtp(to) {
  const matches = sentEmails.filter((m) => m.to === to);
  const last = matches[matches.length - 1];
  const m = last?.text?.match(/\b(\d{6})\b/);
  return m ? m[1] : null;
}

before(async () => {
  setEmailTransport({
    async sendMail(msg) {
      sentEmails.push(msg);
      return { messageId: `test-${sentEmails.length}` };
    },
  });
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri("codinglab_api_test"));
  await reseedAll();
  app = createApp();

  // Register + verify a dedicated learner for protected route checks
  await request(app)
    .post("/api/auth/register")
    .send({
      name: "API Test Learner",
      email: "learner@codinglab.test",
      password: "Strong!Password1",
      confirmPassword: "Strong!Password1",
      preferredLanguage: "Java",
    })
    .expect(201);

  const otp = extractLatestOtp("learner@codinglab.test");
  const ver = await request(app)
    .post("/api/auth/verify-email")
    .send({ email: "learner@codinglab.test", otp })
    .expect(200);
  accessToken = ver.body.access_token;
});

after(async () => {
  setEmailTransport(null);
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe("codingLAB REST API Suite (with Auth Integration)", () => {
  it("GET /api/health and /api/meta report expanded bank cleanly (public)", async () => {
    const h = await request(app).get("/api/health").expect(200);
    assert.equal(h.body.status, "ok");
    assert.equal(h.body.brand, "codingLAB");
    assert.equal(h.body.questions, 420);
    assert.equal(h.body.coding_problems, 42);
    assert.equal(h.body.sql_datasets, 3);
    assert.equal(h.body.learning_paths, 4);

    const meta = await request(app).get("/api/meta").expect(200);
    const subjMap = Object.fromEntries(meta.body.subjects.map((s) => [s.subject, s.count]));
    assert.deepEqual(subjMap, {
      MySQL: 75,
      "Core Java": 75,
      "Advanced Java": 65,
      JavaScript: 30,
      TypeScript: 30,
      "Web Basics": 45,
      Aptitude: 100,
    });
  });

  it("Protected endpoints reject unauthenticated calls with 401", async () => {
    await request(app).get("/api/bookmarks").expect(401);
    await request(app).get("/api/analytics").expect(401);
    await request(app).get("/api/attempts").expect(401);
    await request(app).get("/api/learning/dashboard").expect(401);
    await request(app).post("/api/exams/start").send({ preset_id: "half-tech-50" }).expect(401);
    await request(app).post("/api/compiler/submit").send({ code: "SELECT 1", language: "sql", problemId: "000000000000000000000001" }).expect(401);
  });

  it("Exam mode hides answers/hints and grades negative marking accurately", async () => {
    const start = await request(app)
      .post("/api/exams/start")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ preset_id: "half-tech-50", mode: "exam" })
      .expect(201);
    assert.equal(start.body.total_questions, 50);
    assert.equal(start.body.duration_seconds, 3000);
    assert.ok(start.body.questions.every((q) => !("answer" in q) && !("explanation" in q)));

    const attId = start.body.attempt_id;
    const firstId = start.body.questions[0].id;
    await request(app)
      .post(`/api/exams/${attId}/hint`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ question_id: firstId })
      .expect(403);
    await request(app)
      .post(`/api/exams/${attId}/check`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ question_id: firstId, selected_option: "A" })
      .expect(403);

    const dbQ0 = await Question.findById(firstId).lean();
    const wrongOpt = ["A", "B", "C", "D"].find((c) => c !== dbQ0.answer);
    const dbQ1 = await Question.findById(start.body.questions[1].id).lean();

    const sub = await request(app)
      .post(`/api/exams/${attId}/submit`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ answers: { [firstId]: wrongOpt, [start.body.questions[1].id]: dbQ1.answer }, time_taken_seconds: 120 })
      .expect(200);
    assert.equal(sub.body.attempt.score, 0.75);
    assert.equal(sub.body.attempt.correct_count, 1);
    assert.equal(sub.body.attempt.wrong_count, 1);
    assert.equal(sub.body.attempt.unanswered_count, 48);

    const ana = await request(app).get("/api/analytics").set("Authorization", `Bearer ${accessToken}`).expect(200);
    assert.equal(ana.body.summary.total_attempts, 1);
  });

  it("Coding problems API hides hidden test cases & editorial before accept", async () => {
    const list = await request(app).get("/api/coding/problems?language=sql").expect(200);
    assert.equal(list.body.total, 12);

    const detail = await request(app).get("/api/coding/problems/SQL-C01").expect(200);
    assert.equal(detail.body.editorial, null);
    assert.ok(detail.body.hidden_test_count >= 1);
    assert.ok(detail.body.public_test_cases.every((tc) => !tc.isHidden));
    assert.ok(detail.body.dataset && detail.body.dataset.tables.length === 3);
  });

  it("Learning paths toggle updates user-scoped progress & streak activity", async () => {
    const paths = await request(app).get("/api/learning/paths").set("Authorization", `Bearer ${accessToken}`).expect(200);
    assert.equal(paths.body.paths.length, 4);

    const first = paths.body.paths[0];
    const modId = first.modules[0].moduleId;
    const tog = await request(app)
      .post(`/api/learning/paths/${first.slug}/toggle`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ moduleId: modId })
      .expect(200);
    assert.equal(tog.body.completed, true);
    assert.equal(tog.body.completed_modules, 1);

    const dash = await request(app).get("/api/learning/dashboard").set("Authorization", `Bearer ${accessToken}`).expect(200);
    assert.ok(dash.body.coding_streak >= 1);
  });

  it("Supports pagination, bookmarks toggle, and custom MCQ CRUD", async () => {
    const paged = await request(app).get("/api/questions?subject=TypeScript&page=1&limit=10").expect(200);
    assert.equal(paged.body.total, 30);
    assert.equal(paged.body.questions.length, 10);

    const created = await request(app)
      .post("/api/questions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        subject: "TypeScript",
        topic: "Generics",
        difficulty: "Easy",
        prompt: "Which utility type makes all properties optional in TypeScript?",
        options: ["Partial<T>", "Required<T>", "Readonly<T>", "NonNullable<T>"],
        answer: "A",
        explanation: "Partial<T> maps every property to optional.",
      })
      .expect(201);
    const qid = created.body.question.id;

    const bm = await request(app)
      .post("/api/bookmarks/toggle")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ question_id: qid })
      .expect(200);
    assert.equal(bm.body.bookmarked, true);

    await request(app).delete(`/api/questions/${qid}`).set("Authorization", `Bearer ${accessToken}`).expect(200);
  });
});
