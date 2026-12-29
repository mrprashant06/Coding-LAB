# © codingLAB — Learn. Practice. Compile. Master.

Full-stack **MERN** developer education, coding practice, SQL laboratory, technical interview preparation, and Computer-Based Test (CBT) exam platform — featuring a **complete authentication & user account system** (Email OTP, Password Reset, HttpOnly Refresh Rotation, CSRF protection), an **offline CodeMirror 6 workspace**, and a **separate isolated code/SQL execution runner microservice**.

> **Honest Roadmap Status:** Currently ships **462 verified, zero-duplicate items** (`420 MCQs` + `42 runtime-verified coding & SQL challenges` across **3 isolated SQL datasets** and **4 structured learning paths**). A phased content importer (`backend/scripts/importContent.js`) is included to grow toward the **1,645-item** long-term target without filler or duplicates.

---

## Table of Contents
1. [Tech Stack](#tech-stack)
2. [What's Included](#whats-included)
3. [Project Structure](#project-structure)
4. [Verified Question Bank & Content](#verified-question-bank--content-breakdown)
5. [Authentication & User Account System](#authentication--user-account-system)
6. [Windows Quick Start (Automatic & Manual PowerShell)](#windows-quick-start)
7. [Automated Tests](#automated-tests)
8. [REST API Reference](#rest-api-reference)
9. [Phased Content Expansion (`importContent.js`)](#phased-content-expansion-importcontentjs)
10. [Compiler Architecture & Security Limitations](#compiler-architecture-security--limitations)
11. [Free Cloud Deployment Guide (Vercel + Render + Atlas + Brevo)](#free-cloud-deployment-guide)
12. [Production Security Checklist](#production-security-checklist)

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 6, JavaScript ES6+, HTML5, CSS3 (independent Dark `#0B0F14` & Light `#F4F6F8` IDE themes, zero CDNs, responsive `360px–1920px` + print CSS) |
| **Code Editor** | **CodeMirror 6** (bundled offline, MIT-licensed — Java, JavaScript, TypeScript, SQL modes, `Ctrl+Enter` Run) |
| **Backend API** | Node.js 22, Express.js 4, REST APIs, `helmet`, strict allowlisted `cors`, `cookie-parser`, sliding-window rate limiting |
| **Authentication** | `bcryptjs` (cost 12), `jsonwebtoken` (15m in-memory access JWT), opaque `HttpOnly` refresh cookies with rotation & replay detection, double-submit `X-CSRF-Token`, `nodemailer` SMTP |
| **Database** | MongoDB 7 + Mongoose 8 (`14` models; `mongodb-memory-server` persistent local engine or external `MONGODB_URI` / MongoDB Atlas) |
| **Execution Runner** | Standalone microservice `runner/server.js` (`http://127.0.0.1:5055`) — never executes user code inside Express |
| **Sandboxed Runtimes** | **Java 21** (`javac`/`java -Xmx128m`), **Node.js 22** (`--permission`), **TypeScript 5.9** (`tsc --strictNullChecks`), **SQLite 3 WASM** (`sql.js`, `PRAGMA query_only = ON`) |

---

## What's Included
- **Developer IDE Workspace:** Flat GitHub/VS Code/LeetCode-inspired UI with vector SVG branding (`favicon.svg`, `logo.svg`, `logo-dark.svg`, `logo-light.svg`, `logo-icon.svg`), collapsible 5-section sidebar (`LEARN`, `PRACTICE`, `EXAMS`, `DEVELOPMENT`, `PERFORMANCE`), system-preference-aware no-flash theme init, `Ctrl+K` quick MCQ search, and live `Runner OK` / `Runner Offline` status pill.
- **Complete Multi-User Auth & Accounts:** Registration with 6-digit Email OTP verification, Email/Password **or** Email OTP login, Forgot/Reset Password, secure Logout with Browser Back guard, Profile & Security Settings (edit profile, OTP-verified email change, change password, active sessions revoke, cascading account deletion).
- **Per-User Scoped Data:** Exam attempts, bookmarks, coding submissions, roadmap progress, daily coding streaks (`UserActivity`), achievements (`8` real-criteria badges), and custom MCQs are scoped per user via compound MongoDB indexes. Public exploration works without login popups; personal/mutating actions require verified authentication.
- **14 CBT Exam Presets:** Full (`100Q/100m`), Half (`50Q/50m`), GATE CS weighted (`65Q/90m`, `+1/-0.33` & `+2/-0.67`), Infosys, Wipro, TCS NQT patterns, 5 Subject Sprints, Thinking Capacity Trainer, and 3-step Custom Mock Builder — with strict exam answer hiding (`403` on `/hint` & `/check`), 5-status Question Palette, auto-submit timer, keyboard shortcuts, and printable scorecards.
- **Integrated Split-Pane Coding & SQL Lab:** Resizable CodeMirror 6 workspace, local draft auto-save, Run vs Submit judging, SQL schema viewer + live table row preview, Editorial code comparison (unlocked after Accepted or reveal), Submission History reload, and standalone Online Compiler / Playground.

---

## Project Structure

```text
exam aptitude website/
├── backend/                     # Express 4 + Mongoose 8 REST API (:5000)
│   ├── config/
│   │   ├── db.js                # MongoDB Atlas / local / embedded loader
│   │   ├── auth.js              # JWT, OTP, lockout, cookie, CSRF & CORS config
│   │   └── presets.js           # 14 CBT exam blueprints (7 subjects)
│   ├── controllers/
│   │   └── authController.js    # Register, verify OTP, login, OTP login, reset, sessions
│   ├── data/                    # 420 MCQs, 42 coding/SQL problems, 3 SQL datasets, 4 paths
│   ├── middleware/
│   │   ├── authMiddleware.js    # requireAuth, optionalAuth, verifyCsrf
│   │   ├── rateLimit.js         # Sliding-window rate limiters (auth + exec)
│   │   └── errorHandler.js      # Centralized error handling
│   ├── models/                  # 14 Mongoose models:
│   │   │                        # User, OtpChallenge, PasswordResetToken, Session,
│   │   │                        # Question, Attempt, Bookmark, CodingProblem,
│   │   │                        # CodingSubmission, SqlDataset, LearningPath,
│   │   │                        # LearningProgress, UserActivity, Achievement
│   ├── routes/                  # 11 route modules:
│   │                            # meta, auth, user, question, exam, attempt,
│   │                            # bookmark, analytics, coding, compiler, learning
│   ├── scripts/                 # seed.js & importContent.js (phased dedup importer)
│   ├── services/                # seedService, activityService, attemptService,
│   │                            # otpService, tokenService, emailService, emailTemplates
│   ├── utils/
│   │   └── authValidation.js    # Email, phone, OTP & password strength validators
│   ├── test/
│   │   ├── api.test.js          # Core CBT, coding, learning, pagination & CRUD suite (6 tests)
│   │   └── auth.test.js         # Full auth, OTP, CSRF, replay & account suite (6 tests)
│   └── .env.example             # Documented environment template
├── frontend/                    # React 18 + Vite 6 + CodeMirror 6 IDE SPA
│   ├── public/                  # favicon.svg, logo.svg, logo-dark.svg, logo-light.svg, logo-icon.svg
│   ├── vite.config.js           # Dev server (:5173) proxying /api -> :5000
│   └── src/
│       ├── api/client.js        # In-memory JWT, credentials, X-CSRF-Token & silent refresh
│       ├── components/
│       │   ├── auth/            # AuthHelpers, LoginView, RegisterView, VerifyOtpView,
│       │   │                    # ForgotResetViews, ProfileView (Profile + Security Settings)
│       │   └── ...              # Sidebar, DashboardView, CodingProblemsView,
│       │                        # CodingWorkspaceView, CodeEditor, LearningPathsView,
│       │                        # AchievementsView, LobbyView, ExamArenaView,
│       │                        # QuestionPalette, ResultsView, AnalyticsView,
│       │                        # BookmarksView, QuestionBankView, StrategyView,
│       │                        # Charts, Modal, ToastContainer
│       ├── styles/global.css    # Dark/Light IDE design system + Auth styles + Print CSS
│       └── utils/               # format.jsx, highlighter.js
├── runner/                      # Standalone isolated code execution service (:5055)
│   ├── server.js                # Scrubbed env, temp dirs, Node 22 --permission, tsc, javac/java
│   ├── workers/sqlWorker.js     # In-memory read-only SQLite 3 WASM worker + schema preview
│   └── Dockerfile.runner        # Production container image for network-disabled runner
├── docker-compose.yml           # Optional MongoDB + production-runner + mysql-sandbox profiles
├── start.bat                    # Windows one-click launcher (runner :5055 + backend :5000)
└── package.json                 # Root scripts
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

## Authentication & User Account System

### Key Security Features
- **Registration + 6-Digit Email OTP Verification:** `bcryptjs` password hashing (cost `12`), CSPRNG `crypto.randomInt(100000, 1000000)` OTPs stored strictly as salted HMAC-SHA256 hashes in `OtpChallenge` (5-min expiry, 5 max attempts, 60s resend cooldown, atomic one-time consumption). Unverified accounts receive `403 EMAIL_UNVERIFIED`.
- **Dual Login Methods:**
  - **Email & Password** with `5`-attempt / `15`-minute temporary account lockout (`423 ACCOUNT_LOCKED`) and **Remember Me** (`30 days` vs `24 hours`).
  - **Email OTP Login** with countdown timer, resend cooldown, and one-time consumption.
- **Forgot & Reset Password:** Generic anti-enumeration responses (`200` regardless of email existence) → 6-digit reset OTP → single-use SHA-256 hashed `PasswordResetToken` (10-min TTL) → updates password, invalidates outstanding reset tokens/OTPs, and **revokes all existing sessions**.
- **Secure Dual-Token Sessions & CSRF:**
  - Short-lived access JWT (`15m`) kept **strictly in React memory** (never `localStorage`).
  - Opaque 48-byte refresh token stored SHA-256 hashed in MongoDB `Session`, sent as `HttpOnly; SameSite=Lax; Path=/api/auth` cookie (`Secure` in production).
  - **Refresh Token Rotation & Replay Detection:** Reusing an already-revoked refresh token automatically revokes every active session for that user.
  - **CSRF Double-Submit Protection:** `X-CSRF-Token` header paired with `codinglab_csrf` cookie on `/api/auth/refresh` and `/api/auth/logout`.
- **Logout & Browser Back Protection:** Revokes the server session, clears cookies, wipes private React state, replaces browser history, and enforces a `popstate` guard so Back navigation cannot show protected pages.
- **Profile & Security Settings:** Edit display name, phone, preferred language, and learning goal; change email via password + OTP verification sent to the **new** email; change password (revokes other sessions); inspect/revoke active sessions; permanently delete account (password + typing `"DELETE"`, cascading across all user collections).
- **6 Branded HTML Email Templates (`emailTemplates.js`):** Account Verification, Login OTP, Password Reset OTP, Password Reset Confirmation, New Login Alert, and Account Security Notification.

### SMTP Email Configuration (Required for OTP & Reset Emails)
Copy `backend/.env.example` to `backend/.env` and configure SMTP credentials (never commit `.env` files):
```env
SMTP_HOST=sandbox.smtp.mailtrap.io   # Dev: Mailtrap; Prod: Brevo / Resend / SES
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_smtp_user
SMTP_PASS=your_smtp_password
SMTP_FROM_NAME=codingLAB
SMTP_FROM_EMAIL=no-reply@codinglab.local
SUPPORT_EMAIL=support@codinglab.local
```
> If SMTP is not configured, email-sending endpoints honestly return **`503 SMTP_NOT_CONFIGURED`** instead of pretending emails were sent or hardcoding fake OTPs.

---

## Windows Quick Start

### Prerequisites
- **Node.js 22+** (required for `--permission` flag in the JS runner)
- **JDK 21+** (`javac` and `java` on `PATH` for Java execution)
- *(No local MongoDB install required — `mongodb-memory-server` auto-starts a persistent WiredTiger DB inside `backend/data/mongodb/` when external `MONGODB_URI` is unreachable and `USE_EMBEDDED_MONGO=true`.)*

### Option A — One-Click Launcher (`start.bat`)
Double-click **`start.bat`** inside the project root. It installs missing dependencies (`backend/`, `runner/`, `frontend/`), builds `frontend/dist/` if missing, launches `runner/server.js` on **`http://127.0.0.1:5055`**, and starts `backend/server.js` on **`http://127.0.0.1:5000`**.

### Option B — Manual in Windows PowerShell (Built App — 2 Windows)
> Note: Windows PowerShell 5.1 uses `;` (not `&&`), and paths with spaces must be quoted.

**First-time install & build (run once if `node_modules` or `frontend\dist` are missing):**
```powershell
cd "c:\Users\PRASHANT CHOUDHARY\Desktop\Database\exam aptitude website"
cd runner; npm install; cd ..
cd backend; npm install; cd ..
cd frontend; npm install; npm run build; cd ..
```

**PowerShell Window 1 — Isolated Code & SQL Runner (`:5055`)**
```powershell
cd "c:\Users\PRASHANT CHOUDHARY\Desktop\Database\exam aptitude website\runner"
npm start
```
Wait for: `[codingLAB Runner] Isolated execution service listening at http://127.0.0.1:5055`

**PowerShell Window 2 — Backend API + Embedded MongoDB + Built UI (`:5000`)**
```powershell
cd "c:\Users\PRASHANT CHOUDHARY\Desktop\Database\exam aptitude website\backend"
npm start
```
Wait for: `© codingLAB Server running at http://127.0.0.1:5000`

Open **http://127.0.0.1:5000** in your browser.

### Option C — Development Mode with Vite Hot-Reload (Add a 3rd Window)
Keep Windows 1 and 2 running, then open **PowerShell Window 3**:
```powershell
cd "c:\Users\PRASHANT CHOUDHARY\Desktop\Database\exam aptitude website\frontend"
npm run dev
```
Open **http://127.0.0.1:5173** (`frontend/vite.config.js` proxies `/api` requests to `:5000`).

### Useful PowerShell Tips
- **Rebuild frontend after UI changes:** `cd frontend; npm run build`
- **Stop a running server:** Press `Ctrl + C` in its PowerShell window.
- **Fix `EADDRINUSE` (port already busy):**
  ```powershell
  Get-NetTCPConnection -LocalPort 5000,5055 -ErrorAction SilentlyContinue | Select-Object LocalPort, OwningProcess
  ```

---

## Automated Tests

Runs both `backend/test/api.test.js` (6 tests) and `backend/test/auth.test.js` (6 tests) against an ephemeral MongoDB 7 instance with an injected test email transport:
```powershell
cd "c:\Users\PRASHANT CHOUDHARY\Desktop\Database\exam aptitude website\backend"
npm test
```
Latest verified run: **`12/12 passed, 0 failed`** (covering SMTP `503`, bcrypt/HMAC-OTP hashing, unverified `403`, OTP expiry/attempts/60s cooldown/replay, lockout `423`, refresh rotation & replay revocation, CSRF `403`, generic forgot/reset password, email change OTP, password change, logout, cascading delete, CBT `403` exam guards, negative marking, hidden-test stripping, pagination, bookmarks, and custom MCQ CRUD).

---

## REST API Reference

### Public & Optional-Auth Endpoints
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health, DB mode, library counts |
| `GET` | `/api/meta` | Subjects, topics, difficulties, 14 presets, coding counts, `target_library_count`, `smtp_configured` |
| `GET` | `/api/questions` | Filter & paginate built-in MCQs (also includes user's own custom MCQs & bookmark flags when authenticated) |
| `GET` | `/api/coding/problems` | Filter coding/SQL problems (includes `user_status` when authenticated) |
| `GET` | `/api/coding/problems/:slugOrUid` | Problem details + public test cases + dataset schema (hides hidden tests & editorial until Accepted/reveal) |
| `GET` | `/api/coding/daily` | Deterministic daily coding challenge |
| `GET` | `/api/coding/datasets` | List isolated SQL datasets |
| `GET` | `/api/learning/paths` | 4 roadmap structures (includes completion flags when authenticated) |
| `GET` | `/api/compiler/health` | Live connectivity check against runner `:5055` |
| `POST` | `/api/compiler/sql-preview` | Preview rows from an isolated dataset table |
| `POST` | `/api/compiler/run` | Execute sample / custom stdin against `:5055` (rate-limited; never exposes hidden tests) |

### Authentication & Account Endpoints
| Method | Endpoint | Auth |
|---|---|---|
| `POST` | `/api/auth/register` · `/verify-email` · `/resend-otp` | Public (rate-limited) |
| `POST` | `/api/auth/login` · `/request-login-otp` · `/verify-login-otp` | Public (rate-limited) |
| `POST` | `/api/auth/forgot-password` · `/verify-reset-otp` · `/reset-password` | Public (generic responses) |
| `POST` | `/api/auth/refresh` · `/logout` | Refresh cookie + `X-CSRF-Token` |
| `GET` | `/api/auth/me` · `/sessions` | Bearer JWT |
| `POST` / `DELETE` | `/api/auth/logout-all` · `/sessions/:id` | Bearer JWT |
| `PUT` | `/api/users/profile` · `/change-password` | Bearer JWT |
| `POST` | `/api/users/request-email-change` · `/verify-email-change` | Bearer JWT |
| `DELETE` | `/api/users/account` | Bearer JWT + password + `"DELETE"` |

### Protected User-Scoped Feature Endpoints (Bearer JWT Required)
| Method | Endpoint | Purpose |
|---|---|---|
| `POST` / `DELETE` | `/api/questions` · `/api/questions/:id` | Create or delete your own custom MCQs |
| `POST` | `/api/exams/start` · `/:id/hint` · `/:id/check` · `/:id/submit` | Launch/grade CBT exams (`403` on hint/check in strict exam mode) |
| `GET` / `POST` | `/api/attempts` · `/:id` · `/:id/reattempt-wrong` | User-scoped exam history, scorecards & retry sessions |
| `GET` / `POST` | `/api/bookmarks` · `/api/bookmarks/toggle` | User-scoped saved bookmarks |
| `GET` | `/api/analytics` | User-scoped MongoDB aggregation metrics, trends & weak topics |
| `POST` | `/api/compiler/submit` · `/api/compiler/save` | Judge public + hidden tests or save snapshot to user history |
| `GET` | `/api/compiler/submissions` | User-scoped coding submission history |
| `POST` | `/api/learning/paths/:slug/toggle` | Toggle user roadmap module completion & record streak activity |
| `GET` | `/api/learning/achievements` · `/api/learning/dashboard` | Real-criteria badges, streak, tests passed & recommendations |

---

## Phased Content Expansion (`importContent.js`)

```powershell
cd "c:\Users\PRASHANT CHOUDHARY\Desktop\Database\exam aptitude website\backend"
node scripts/importContent.js --type=mcq --file=./imports/java_batch_2.json --dry-run
node scripts/importContent.js --type=mcq --file=./imports/java_batch_2.json
node scripts/importContent.js --type=coding --file=./imports/sql_batch_2.json
```
Validates required fields, difficulty enums, option counts, duplicate UIDs, and normalized SHA-256 prompt hashes before inserting into MongoDB.

---

## Compiler Architecture, Security & Limitations

```text
React SPA (CodeMirror 6, in-memory JWT)
   → Express API (:5000, validation + auth + rate limits + hidden-test stripping)
      → HTTP POST /execute (+ optional x-runner-secret)
         → Isolated Runner Service (:5055)
            ├── SQL: sql.js WASM worker (in-memory, PRAGMA query_only = ON, single SELECT/WITH/EXPLAIN)
            ├── JS:  node --permission --allow-fs-read=<tmp> --max-old-space-size=128
            ├── TS:  tsc --strictNullChecks → JS sandbox execution
            └── Java: javac + java -Xmx128m in ephemeral temp dir (deleted in finally)
```

### Honest Limitations to Know
1. **Local Windows Dev Runner ≠ Kernel-Level Container Isolation:** Node 22 `--permission` protects JS and `sql.js` runs read-only WASM, while **Java 21 on Windows does not enforce OS-level network/syscall blocking natively**. Never expose the local Windows runner directly to untrusted public traffic. Use **`runner/Dockerfile.runner`** (`network_mode: none`, cgroups, non-root user) via `docker compose --profile production-runner up`, or integrate a self-hosted **Judge0** instance.
2. **SQL Sandbox Dialect:** Local zero-install SQL runs on **SQLite 3 WASM (`sql.js`)**. Standard ANSI SQL (`JOIN`, `GROUP BY`, `HAVING`, `CTE`, `WITH RECURSIVE`, Window Functions, `CASE`, subqueries) works identically, though MySQL-specific functions (`DATE_FORMAT`, `SHOW INDEX`) may differ. Use the optional `mysql-sandbox` profile in `docker-compose.yml` for strict MySQL 8 syntax.
3. **Database Compatibility:** This project uses **MongoDB + Mongoose (`14` models)**. MySQL-compatible databases like **TiDB** cannot replace MongoDB without rewriting the ORM and aggregation pipelines — use **MongoDB Atlas** instead.
4. **Question Bank Progress:** Currently ships **`462 / 1,645`** verified zero-duplicate items. Additional batches can be added via `importContent.js`.

---

## Free Cloud Deployment Guide

| Layer | Free Service | Notes |
|---|---|---|
| **Database** | **MongoDB Atlas (M0 Free)** | 512 MB, always on (*do NOT use TiDB*) |
| **Backend API (`backend/`)** | **Render Free Web Service** | Sleeps after 15m idle; set `USE_EMBEDDED_MONGO=false` |
| **Frontend (`frontend/`)** | **Vercel Hobby** | Root dir: `frontend`, Build: `npm run build`, Output: `dist` |
| **OTP / Reset Emails** | **Brevo SMTP** *(or Mailtrap for dev)* | Free tier: 300 emails/day |
| **Code Runner (`runner/`)** | **Optional: Oracle Cloud Always Free VM** | Docker + `network_mode: none` + HTTPS proxy *(not safe on free PaaS)* |

### Key Deployment Steps
1. **MongoDB Atlas:** Create an M0 free cluster, add a DB user, allow `0.0.0.0/0` in Network Access, and copy the `mongodb+srv://...` URI.
2. **Brevo SMTP:** Verify a sender email, copy `smtp-relay.brevo.com`, port `587`, login, and SMTP key.
3. **Secrets:** Generate two unique 64-char random hex secrets locally:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. **Render (`backend/`):** Create Web Service with Root Directory `backend`, Build `npm install`, Start `npm start`, and set `NODE_ENV=production`, `HOST=0.0.0.0`, `USE_EMBEDDED_MONGO=false`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `OTP_SECRET`, `COOKIE_SECURE=true`, `CORS_ORIGINS`, and `SMTP_*`. Verify `/api/health` returns `"db_mode": "external"`.
5. **Vercel (`frontend/`):** Add `frontend/vercel.json` to proxy `/api/:path*` to your Render URL so `SameSite=Lax` HttpOnly refresh cookies stay same-origin:
   ```json
   {
     "rewrites": [
       { "source": "/api/:path*", "destination": "https://YOUR-RENDER-URL.onrender.com/api/:path*" },
       { "source": "/(.*)", "destination": "/index.html" }
     ]
   }
   ```
   Deploy with Root Directory `frontend`, then update `CORS_ORIGINS` on Render to your exact Vercel URL.

---

## Production Security Checklist
1. Set `NODE_ENV=production` and `COOKIE_SECURE=true` (enforces HTTPS-only `Secure` cookies).
2. Generate unique 64-char random `JWT_ACCESS_SECRET` and `OTP_SECRET` values in your secrets manager.
3. Never commit `.env`, `.env.render`, or any `.env.*` file (only `.env.example` belongs in Git).
4. Restrict `CORS_ORIGINS` strictly to your deployed HTTPS frontend origin(s).
5. Use a transactional SMTP provider (Brevo, Resend, Postmark, AWS SES) with SPF/DKIM/DMARC.
6. Replace in-memory rate limits (`backend/middleware/rateLimit.js`) with Redis-backed rate limiting when scaling horizontally.
7. Always run `runner/` behind Docker `network_mode: none` + cgroups (`runner/Dockerfile.runner`) or self-hosted Judge0 on public servers.

---

© codingLAB · Learn. Practice. Compile. Master.
