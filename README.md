# © codingLAB — Learn. Practice. Compile. Master.

Full-stack **MERN** developer education, coding practice, SQL laboratory, technical interview preparation, and Computer-Based Test (CBT) exam platform with an **offline CodeMirror 6 workspace** and a **separate isolated execution runner microservice**.

> **Honest Roadmap Status:** Currently ships **462 verified, zero-duplicate items** (`420 MCQs` + `42 runtime-verified coding & SQL challenges` across **3 isolated SQL datasets** and **4 structured learning paths**). A phased content importer (`backend/scripts/importContent.js`) is included to grow toward the **1,645-item** long-term target without filler or duplicates.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 6, JavaScript ES6+, HTML5, CSS3 (independent Dark `#0B0F14` & Light `#F4F6F8` IDE themes, zero CDNs) |
| **Code Editor** | **CodeMirror 6** (bundled offline, MIT-licensed — Java, JavaScript, TypeScript, SQL modes, `Ctrl+Enter` Run) |
| **Backend API** | Node.js 22, Express.js 4, REST APIs, sliding-window rate limiting |
| **Database** | MongoDB 7 + Mongoose 8 (`mongodb-memory-server` persistent local engine or external `MONGODB_URI`) |
| **Execution Runner** | Standalone microservice `runner/server.js` (`http://127.0.0.1:5055`) — never executes user code inside Express |
| **Sandboxed Runtimes** | **Java 21** (`javac`/`java -Xmx128m`), **Node.js 22** (`--permission`), **TypeScript 5.9** (`tsc --strictNullChecks`), **SQLite 3 WASM** (`sql.js`, `PRAGMA query_only = ON`) |

---

## Project Structure

```
exam aptitude website/
├── backend/                  # Express 4 + Mongoose 8 REST API (:5000)
│   ├── config/               # MongoDB loader & 14 CBT exam presets (7 subjects)
│   ├── data/                 # 420 MCQs, 42 coding/SQL problems, 3 SQL datasets, 4 learning paths
│   ├── middleware/           # Execution rate limiter (35 req/min)
│   ├── models/               # Question, Attempt, Bookmark, CodingProblem, CodingSubmission, SqlDataset, LearningPath, LearningProgress, UserActivity, Achievement
│   ├── routes/               # meta, question, exam, attempt, bookmark, analytics, coding, compiler, learning
│   ├── scripts/              # seed.js & importContent.js (phased JSON importer w/ dedup hash check)
│   ├── services/             # seedService.js & activityService.js (real streaks + 8 achievements)
│   └── test/api.test.js      # Automated backend integration suite (node --test)
├── frontend/                 # React 18 + Vite 6 + CodeMirror 6 IDE SPA
│   ├── public/               # Vector SVGs: favicon.svg, logo.svg, logo-dark.svg, logo-light.svg, logo-icon.svg
│   └── src/
│       ├── api/client.js     # Centralized REST client
│       ├── components/       # Sidebar, DashboardView, CodingProblemsView, CodingWorkspaceView, CodeEditor, LearningPathsView, AchievementsView, LobbyView, ExamArenaView, QuestionPalette, ResultsView, AnalyticsView, BookmarksView, QuestionBankView, StrategyView, Charts, Modal, ToastContainer
│       ├── styles/global.css # Complete IDE dark/light design system + responsive 360px–1920px + print CSS
│       └── utils/            # format.jsx, highlighter.js
├── runner/                   # Standalone isolated code execution service (:5055)
│   ├── server.js             # Scrubbed env, temp dirs, timeouts, byte caps, Node 22 --permission, tsc, javac/java
│   ├── workers/sqlWorker.js  # In-memory read-only SQLite 3 WASM worker + schema preview
│   └── Dockerfile.runner     # Production container image for network-disabled runner
├── docker-compose.yml        # Optional MongoDB + production-runner + mysql-sandbox profiles
├── start.bat                 # Windows one-click launcher (starts runner :5055 + backend :5000)
└── package.json              # Root scripts
```

---

## Verified Question Bank & Content Breakdown

### MCQs — `420` Verified (`300` original preserved + `120` hand-crafted)
| Subject | Count | Highlights |
|---|---:|---|
| MySQL | 75 | Joins, NULL traps, Subqueries, CTEs, Window Functions, Indexing, ACID |
| Core Java | 75 | String Pool, Integer Cache, OOP, Collections, Exceptions, Threads, Streams |
| Advanced Java | 65 | JDBC, Servlets, Spring Core/AOP, Spring Boot, JPA/Hibernate, REST, JWT |
| JavaScript | 30 | Closures, Hoisting, Event Loop, Promises, Prototypes, Node.js |
| TypeScript | 30 | Narrowing, Generics, Utility/Mapped/Conditional Types, `strictNullChecks` |
| Web Basics | 45 | HTML5 Semantics, CSS Box/Flex/Grid, DOM, Fetch, Web Security |
| Aptitude | 100 | Quant, Logical Reasoning, Verbal Ability & Visual Data Interpretation |

### Executable Coding & SQL Challenges — `42` Runtime-Verified (`42/42` Accepted)
| Language | Count | Datasets / Topics |
|---|---:|---|
| SQL (`sql.js` read-only) | 12 | 3 isolated multi-table datasets (`company_hr`, `ecommerce_orders`, `streaming_analytics`) |
| Java 21 | 12 | Arrays, Strings, DSA, OOP, Collections, Debugging |
| JavaScript (Node 22) | 10 | Array transforms, Memoize/Closures, Async/Promises, Algorithms, Debugging |
| TypeScript 5.9 (`strictNullChecks`) | 8 | Type guards, Generics, Utility types, Refactoring |

### Structured Learning Paths — `4`
1. Java Developer Roadmap
2. SQL Developer Roadmap
3. JavaScript Developer Roadmap
4. TypeScript Developer Roadmap

---

## Windows Quick Start

### Prerequisites
- **Node.js 22+** (required for `--permission` flag in the JS runner)
- **JDK 21+** (`javac` and `java` on `PATH` for Java execution)
- *(No external database install required locally — MongoDB starts automatically via `mongodb-memory-server` storing data in `backend/data/mongodb/`.)*

### Option A — One-Click Launcher
Double-click **`start.bat`** inside `exam aptitude website\`. It automatically:
1. Installs missing `node_modules` for `runner/`, `backend/`, and `frontend/`.
2. Builds `frontend/dist/` if missing.
3. Launches the isolated runner service on **`http://127.0.0.1:5055`** (minimized window).
4. Launches the Express + MongoDB server on **`http://127.0.0.1:5000`**.

### Option B — Manual npm Commands
```powershell
# 1. Start isolated runner microservice (terminal 1)
cd runner
npm install
npm start          # http://127.0.0.1:5055

# 2. Start backend + serve built frontend (terminal 2)
cd backend
npm install
npm start          # http://127.0.0.1:5000

# 3. Frontend build (when editing UI)
cd frontend
npm install
npm run build
```

### Automated Tests
```powershell
cd backend
npm test           # Runs node --test test/api.test.js against live MongoDB
```

---

## REST API Reference

### Core & CBT Exam Engine (Preserved)
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health, DB mode, library counts |
| `GET` | `/api/meta` | Subjects, topics, difficulties, 14 presets, coding counts, `target_library_count` |
| `GET` | `/api/questions` | Filter & paginate MCQs (`subject`, `difficulty`, `type`, `search`, `page`, `limit`, `include_answers`) |
| `POST` | `/api/questions` | Create custom MCQ |
| `DELETE` | `/api/questions/:id` | Delete custom MCQ only |
| `POST` | `/api/exams/start` | Launch preset or custom exam session |
| `POST` | `/api/exams/:id/hint` | Reveal thinking hint (`403` in strict exam mode) |
| `POST` | `/api/exams/:id/check` | Instant answer check (`403` in strict exam mode) |
| `POST` | `/api/exams/:id/submit` | Grade attempt, persist report & record real activity |
| `GET` | `/api/attempts` | List submitted attempt history |
| `GET` | `/api/attempts/:id` | Full scorecard & question review |
| `POST` | `/api/attempts/:id/reattempt-wrong` | Launch retry session with wrong/skipped questions |
| `GET` / `POST` | `/api/bookmarks` · `/api/bookmarks/toggle` | Manage saved bookmarks |
| `GET` | `/api/analytics` | MongoDB aggregation metrics, trends & weak topics |

### Coding Lab, Isolated Compiler & Learning Paths
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/coding/problems` | Filter coding/SQL problems (`language`, `type`, `difficulty`, `status`, `search`, `page`, `limit`) |
| `GET` | `/api/coding/problems/:slugOrUid` | Problem details + public test cases + dataset schema (hides hidden tests & editorial until Accepted or reveal) |
| `GET` | `/api/coding/daily` | Deterministic daily coding challenge from MongoDB |
| `GET` | `/api/coding/datasets` | List isolated SQL datasets |
| `GET` | `/api/compiler/health` | Live connectivity check against runner `:5055` |
| `POST` | `/api/compiler/sql-preview` | Preview rows from an isolated dataset table |
| `POST` | `/api/compiler/run` | Execute sample / custom stdin against `:5055` (rate-limited; never exposes hidden tests) |
| `POST` | `/api/compiler/submit` | Judge against public + hidden tests, persist `CodingSubmission`, update streak |
| `POST` | `/api/compiler/save` | Save code draft / personal snippet |
| `GET` | `/api/compiler/submissions` | Submission history (`problemId`, `language`, `limit`) |
| `GET` | `/api/learning/paths` | All 4 roadmaps with persisted module completion |
| `POST` | `/api/learning/paths/:slug/toggle` | Toggle roadmap module completion |
| `GET` | `/api/learning/achievements` | Evaluate & return 8 real-criteria achievements |
| `GET` | `/api/learning/dashboard` | Real streak, problems solved, SQL queries run, tests passed & recommendations |

---

## Phased Content Expansion (`importContent.js`)

To expand the library safely without duplicates:
```powershell
cd backend
node scripts/importContent.js --type=mcq --file=./imports/java_batch_2.json --dry-run
node scripts/importContent.js --type=mcq --file=./imports/java_batch_2.json
node scripts/importContent.js --type=coding --file=./imports/sql_batch_2.json
```
The importer validates required fields, difficulty enums, option lengths, duplicate UIDs, and normalized SHA-256 prompt hashes before inserting into MongoDB.

---

## Compiler Architecture, Security & Production Deployment

```
React SPA (CodeMirror 6)
   → Express API (:5000, validation + 35 req/min rate limit + hidden-test stripping)
      → HTTP POST /execute (+ optional x-runner-secret)
         → Isolated Runner Service (:5055)
            ├── SQL: sql.js WASM worker (in-memory, PRAGMA query_only = ON, single SELECT/WITH/EXPLAIN)
            ├── JS:  node --permission --allow-fs-read=<tmp> --max-old-space-size=128
            ├── TS:  tsc --strictNullChecks → JS sandbox execution
            └── Java: javac + java -Xmx128m in ephemeral temp dir (deleted in finally)
```

### Important Security & Dialect Limitations (Read Honestly)
1. **Local Windows Dev Runner ≠ Kernel-Level Container Isolation:**
   - The local `runner/server.js` protects against accidental mistakes and basic abuse using a separate process, scrubbed environment variables, ephemeral temp dirs, `100 KB` code / `64 KB` IO caps, `3.5s` run / `8s` compile timeouts, Node 22 `--permission`, and read-only SQLite WASM.
   - **Java 21 does not enforce OS-level network/syscall blocking natively on Windows.** Never expose the local Windows runner directly to untrusted public internet traffic.
   - **For production deployment**, run the included **`runner/Dockerfile.runner`** with Docker (`network_mode: none`, read-only root FS, `pids_limit`, CPU/memory cgroups, non-root user) via `docker compose --profile production-runner up`, **or** point `RUNNER_URL` at a self-hosted **Judge0** instance.
2. **SQL Sandbox Dialect:**
   - Local SQL execution uses **SQLite 3 WASM (`sql.js`)** so zero external MySQL server is required on Windows. Most ANSI SQL queries (`JOIN`, `GROUP BY`, `HAVING`, `CTE`, `WITH RECURSIVE`, Window Functions, `CASE`, subqueries) behave identically, though MySQL-specific syntax (`DATE_FORMAT`, `IFNULL` vs `COALESCE`, `SHOW INDEX`) may differ slightly.
   - An optional **`mysql-sandbox`** profile is provided in `docker-compose.yml` for strict MySQL 8 testing when Docker is running.
3. **Question Bank Progress:**
   - Currently delivers **462 / 1,645** verified items (`420` MCQs + `42` executable challenges). Additional batches can be validated and added cleanly via `backend/scripts/importContent.js`.
4. **No Multi-User Auth:**
   - This is a local single-learner workspace (no fake login or fabricated leaderboards). All streaks, submissions, roadmaps, bookmarks, and exam histories persist genuinely in MongoDB.

---

© codingLAB · Learn. Practice. Compile. Master.
