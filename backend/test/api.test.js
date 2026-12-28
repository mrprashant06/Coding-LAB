const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
const { createApp } = require("../server");
const { reseedAll } = require("../services/seedService");
const Question = require("../models/Question");

let mongod;
let app;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri("codinglab_test"));
  await reseedAll();
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe("codingLAB REST API Suite", () => {
  it("GET /api/health and /api/meta report expanded bank cleanly", async () => {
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

  it("Exam mode hides answers/hints and grades negative marking accurately", async () => {
    const start = await request(app)
      .post("/api/exams/start")
      .send({ preset_id: "half-tech-50", mode: "exam" })
      .expect(201);
    assert.equal(start.body.total_questions, 50);
    assert.equal(start.body.duration_seconds, 3000);
    assert.ok(start.body.questions.every((q) => !("answer" in q) && !("explanation" in q)));

    const attId = start.body.attempt_id;
    const firstId = start.body.questions[0].id;
    await request(app).post(`/api/exams/${attId}/hint`).send({ question_id: firstId }).expect(403);
    await request(app).post(`/api/exams/${attId}/check`).send({ question_id: firstId, selected_option: "A" }).expect(403);

    const dbQs = await Question.find(
      { _id: { $in: start.body.questions.slice(0, 3).map((q) => q.id) } },
      { answer: 1 }
    ).lean();
    const ansMap = new Map(dbQs.map((d) => [String(d._id), d.answer]));
    const [q0, q1, q2] = start.body.questions.slice(0, 3).map((q) => q.id);
    const wrongOpt = ["A", "B", "C", "D"].find((x) => x !== ansMap.get(q2));

    const submit = await request(app)
      .post(`/api/exams/${attId}/submit`)
      .send({
        answers: { [q0]: ansMap.get(q0), [q1]: ansMap.get(q1), [q2]: wrongOpt },
        meta: { [q2]: { time_spent_seconds: 10, visited: true } },
        time_taken_seconds: 120,
      })
      .expect(200);

    assert.equal(submit.body.attempt.correct_count, 2);
    assert.equal(submit.body.attempt.wrong_count, 1);
    assert.equal(submit.body.attempt.score, 1.75);

    const retry = await request(app).post(`/api/attempts/${attId}/reattempt-wrong`).expect(201);
    assert.equal(retry.body.total_questions, 48);

    // Achievement "first-exam" should be unlocked after real submitted exam
    const ach = await request(app).get("/api/learning/achievements").expect(200);
    assert.ok(ach.body.achievements.find((a) => a.key === "first-exam" && a.unlocked));
  });

  it("Coding problems API hides hidden test cases & editorial before accept", async () => {
    const list = await request(app).get("/api/coding/problems?language=sql").expect(200);
    assert.equal(list.body.total, 12);

    const detail = await request(app).get("/api/coding/problems/SQL-C01").expect(200);
    assert.equal(detail.body.uid, "SQL-C01");
    assert.equal(detail.body.hidden_test_count, 1);
    assert.equal(detail.body.editorial, null);
    assert.ok(detail.body.dataset && detail.body.dataset.tables.length === 3);

    const daily = await request(app).get("/api/coding/daily").expect(200);
    assert.ok(daily.body.problem && daily.body.problem.uid);
  });

  it("Learning paths toggle updates progress & streak activity", async () => {
    const p1 = await request(app).get("/api/learning/paths").expect(200);
    assert.equal(p1.body.paths.length, 4);

    const tog = await request(app)
      .post("/api/learning/paths/sql-developer-roadmap/toggle")
      .send({ moduleId: "sql-1" })
      .expect(200);
    assert.equal(tog.body.completed, true);
    assert.equal(tog.body.progress_pct, 25);

    const dash = await request(app).get("/api/learning/dashboard").expect(200);
    assert.ok(dash.body.coding_streak >= 1);
  });

  it("Supports pagination, bookmarks toggle, and custom MCQ CRUD", async () => {
    const paged = await request(app).get("/api/questions?page=1&limit=10").expect(200);
    assert.equal(paged.body.count, 10);
    assert.equal(paged.body.total, 420);

    const qid = paged.body.questions[0].id;
    const b1 = await request(app).post("/api/bookmarks/toggle").send({ question_id: qid }).expect(200);
    assert.equal(b1.body.bookmarked, true);
    await request(app).post("/api/bookmarks/toggle").send({ question_id: qid }).expect(200);

    await request(app).delete(`/api/questions/${qid}`).expect(403);
    const created = await request(app)
      .post("/api/questions")
      .send({
        subject: "TypeScript",
        topic: "Generics",
        difficulty: "Medium",
        prompt: "What does Partial<T> do?",
        options: ["Makes props optional", "Makes props readonly", "Deletes props", "Converts to any"],
        answer: "A",
        explanation: "Partial<T> turns all top-level properties optional.",
      })
      .expect(201);
    await request(app).delete(`/api/questions/${created.body.question.id}`).expect(200);
  });
});
