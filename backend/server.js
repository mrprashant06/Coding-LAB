require("dotenv").config();
const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const { connectDB, disconnectDB } = require("./config/db");
const { seedQuestionsIfEmpty } = require("./services/seedService");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const metaRoutes = require("./routes/metaRoutes");
const questionRoutes = require("./routes/questionRoutes");
const examRoutes = require("./routes/examRoutes");
const attemptRoutes = require("./routes/attemptRoutes");
const bookmarkRoutes = require("./routes/bookmarkRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const codingRoutes = require("./routes/codingRoutes");
const compilerRoutes = require("./routes/compilerRoutes");
const learningRoutes = require("./routes/learningRoutes");

function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));
  if (process.env.NODE_ENV !== "test") {
    app.use(morgan("dev"));
  }

  // REST API Routes
  app.use("/api", metaRoutes);
  app.use("/api/questions", questionRoutes);
  app.use("/api/exams", examRoutes);
  app.use("/api/attempts", attemptRoutes);
  app.use("/api/bookmarks", bookmarkRoutes);
  app.use("/api/analytics", analyticsRoutes);
  app.use("/api/coding", codingRoutes);
  app.use("/api/compiler", compilerRoutes);
  app.use("/api/learning", learningRoutes);

  // Serve production React build (frontend/dist)
  const distDir = path.resolve(__dirname, "..", "frontend", "dist");
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      return res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    app.get("/", (_req, res) => {
      res.status(200).json({
        message: "codingLAB API is running. Build frontend/ or start Vite dev server.",
        health: "/api/health",
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

async function startServer() {
  await connectDB();
  const seedInfo = await seedQuestionsIfEmpty();
  if (seedInfo.skipped) {
    console.log(
      `[MongoDB] Ready: ${seedInfo.questions} MCQs · ${seedInfo.codingProblems} coding/SQL problems · ${seedInfo.datasets} datasets · ${seedInfo.paths} paths.`
    );
  } else {
    console.log(
      `[MongoDB] Auto-seeded ${seedInfo.questions} MCQs · ${seedInfo.codingProblems} coding/SQL problems · ${seedInfo.datasets} datasets · ${seedInfo.paths} paths.`
    );
  }

  const app = createApp();
  const port = parseInt(process.env.PORT || "5000", 10);
  const host = process.env.HOST || "127.0.0.1";

  const server = app.listen(port, host, () => {
    console.log(`© codingLAB Server running at http://${host}:${port}`);
  });

  const shutdown = async (sig) => {
    console.log(`\n[Server] Received ${sig}, shutting down cleanly...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("[Startup Error]", err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
