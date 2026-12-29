import React, { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, setAccessToken, setOnSessionExpired, tryRestoreSession } from "./api/client";
import Sidebar from "./components/Sidebar";
import DashboardView from "./components/DashboardView";
import LobbyView from "./components/LobbyView";
import CodingProblemsView from "./components/CodingProblemsView";
import CodingWorkspaceView from "./components/CodingWorkspaceView";
import LearningPathsView from "./components/LearningPathsView";
import { AchievementsView, CodingHistoryView } from "./components/AchievementsView";
import ExamArenaView from "./components/ExamArenaView";
import ResultsView from "./components/ResultsView";
import BookmarksView from "./components/BookmarksView";
import AnalyticsView from "./components/AnalyticsView";
import StrategyView from "./components/StrategyView";
import QuestionBankView from "./components/QuestionBankView";
import LoginView from "./components/auth/LoginView";
import RegisterView from "./components/auth/RegisterView";
import VerifyOtpView from "./components/auth/VerifyOtpView";
import { ForgotPasswordView, ResetPasswordView } from "./components/auth/ForgotResetViews";
import ProfileView from "./components/auth/ProfileView";
import Modal from "./components/Modal";
import ToastContainer from "./components/ToastContainer";
import {
  IconBookmark,
  IconLogOut,
  IconMenu,
  IconMoon,
  IconSearch,
  IconSettings,
  IconSun,
  IconUser,
} from "./components/Icons";
import { LETTERS, renderRichText } from "./utils/format";

const PROTECTED_VIEWS = new Set([
  "bookmarks",
  "analytics",
  "history",
  "coding-history",
  "achievements",
  "profile",
  "security",
  "exam",
  "results",
]);

function getInitialTheme() {
  try {
    const saved = localStorage.getItem("codinglab_theme");
    if (saved === "light" || saved === "dark") return saved;
    if (window.matchMedia?.("(prefers-color-scheme: light)").matches) return "light";
  } catch {
    /* ignore storage errors */
  }
  return "dark";
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem("codinglab_sidebar_collapsed") === "true"
  );
  const [view, setView] = useState("dashboard");
  const [viewLoading, setViewLoading] = useState(false);

  // Auth state (access token held strictly in client memory inside api/client.js)
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState(null);
  const [pendingView, setPendingView] = useState(null);
  const [authFlow, setAuthFlow] = useState({ email: "", expiryMinutes: 5, cooldownSeconds: 60, message: "", resetToken: "" });
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const [meta, setMeta] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [dash, setDash] = useState(null);
  const [paths, setPaths] = useState([]);
  const [daily, setDaily] = useState(null);
  const [datasets, setDatasets] = useState([]);
  const [runnerStatus, setRunnerStatus] = useState({ connected: false });
  const [achievements, setAchievements] = useState(null);
  const [codingSubmissions, setCodingSubmissions] = useState([]);

  const [problems, setProblems] = useState([]);
  const [problemFilters, setProblemFilters] = useState({
    language: "",
    type: "",
    difficulty: "",
    status: "",
    search: "",
  });
  const [activeProblem, setActiveProblem] = useState(null);
  const [playgroundLang, setPlaygroundLang] = useState("java");

  const [history, setHistory] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [bankQuestions, setBankQuestions] = useState([]);
  const [bankTotal, setBankTotal] = useState(0);
  const [bankPage, setBankPage] = useState(1);
  const BANK_LIMIT = 50;
  const [bankFilters, setBankFilters] = useState({ subject: "", difficulty: "", search: "" });

  const [exam, setExam] = useState(null);
  const [paused, setPaused] = useState(false);
  const [results, setResults] = useState(null);
  const [modal, setModal] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [bootError, setBootError] = useState(null);

  const examRef = useRef(null);
  examRef.current = exam;
  const formRef = useRef(null);
  const userRef = useRef(null);
  userRef.current = user;
  const menuRef = useRef(null);

  const addToast = useCallback((msg, kind = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, kind }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3400);
  }, []);

  const clearPrivateState = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setAnalytics(null);
    setDash(null);
    setHistory([]);
    setBookmarks([]);
    setCodingSubmissions([]);
    setAchievements(null);
    setExam(null);
    setPaused(false);
    setResults(null);
    setUserMenuOpen(false);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("codinglab_theme", theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", theme === "dark" ? "#0B0F14" : "#F4F6F8");
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("codinglab_sidebar_collapsed", String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  // Close topbar user dropdown on outside click
  useEffect(() => {
    if (!userMenuOpen) return undefined;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [userMenuOpen]);

  // Guard Browser Back button so protected views never render after logout
  useEffect(() => {
    const onPopState = () => {
      const target = window.history.state?.view;
      if (!target) return;
      if (PROTECTED_VIEWS.has(target) && !userRef.current) {
        setView("login");
      } else {
        setView(target);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const pushView = useCallback((nextView, replace = false) => {
    setView(nextView);
    try {
      const state = { view: nextView };
      if (replace) window.history.replaceState(state, "", window.location.pathname);
      else window.history.pushState(state, "", window.location.pathname);
    } catch {
      /* ignore history issues */
    }
  }, []);

  const refreshCore = useCallback(async (isAuthedOverride = null) => {
    const authed = isAuthedOverride !== null ? isAuthedOverride : Boolean(userRef.current);
    const [m, p, dl, ds] = await Promise.all([
      apiFetch("/api/meta"),
      apiFetch("/api/learning/paths"),
      apiFetch("/api/coding/daily"),
      apiFetch("/api/coding/datasets"),
    ]);
    setMeta(m);
    setPaths(p.paths || []);
    setDaily(dl.problem || null);
    setDatasets(ds.datasets || []);

    if (authed) {
      const [a, d] = await Promise.all([
        apiFetch("/api/analytics"),
        apiFetch("/api/learning/dashboard"),
      ]);
      setAnalytics(a);
      setDash(d);
    } else {
      setAnalytics(null);
      setDash(null);
    }
  }, []);

  const refreshRunnerHealth = useCallback(async () => {
    try {
      const r = await apiFetch("/api/compiler/health");
      setRunnerStatus(r);
    } catch {
      setRunnerStatus({ connected: false });
    }
  }, []);

  // Session expiry callback wired into api/client.js
  useEffect(() => {
    setOnSessionExpired(() => {
      clearPrivateState();
      pushView("login", true);
      addToast("Your session expired. Please sign in again.", "err");
      refreshCore(false).catch(() => {});
    });
    return () => setOnSessionExpired(null);
  }, [clearPrivateState, pushView, addToast, refreshCore]);

  // Initial boot: restore HttpOnly refresh session if cookie exists, then load core data
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const restored = await tryRestoreSession();
        if (!active) return;
        const authedUser = restored?.user || null;
        if (authedUser) setUser(authedUser);
        await refreshCore(Boolean(authedUser));
        refreshRunnerHealth();
      } catch (err) {
        if (active) setBootError(err.message);
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => { active = false; };
  }, [refreshCore, refreshRunnerHealth]);

  const loadBank = useCallback(
    async (overrideFilters, overridePage) => {
      const f = overrideFilters || bankFilters;
      const p = overridePage || 1;
      const params = new URLSearchParams({
        include_answers: "true",
        limit: String(BANK_LIMIT),
        page: String(p),
      });
      if (f.subject) params.set("subject", f.subject);
      if (f.difficulty) params.set("difficulty", f.difficulty);
      if (f.search) params.set("search", f.search);
      const data = await apiFetch(`/api/questions?${params.toString()}`);
      setBankQuestions(data.questions || []);
      setBankTotal(typeof data.total === "number" ? data.total : (data.questions || []).length);
      setBankPage(p);
    },
    [bankFilters]
  );

  const loadProblems = useCallback(
    async (overrideFilters) => {
      const f = overrideFilters || problemFilters;
      const params = new URLSearchParams({ limit: "100" });
      if (f.language) params.set("language", f.language);
      if (f.type) params.set("type", f.type);
      if (f.difficulty) params.set("difficulty", f.difficulty);
      if (f.status) params.set("status", f.status);
      if (f.search) params.set("search", f.search);
      const data = await apiFetch(`/api/coding/problems?${params.toString()}`);
      setProblems(data.problems || []);
    },
    [problemFilters]
  );

  const loadBookmarks = useCallback(async () => {
    const data = await apiFetch("/api/bookmarks");
    setBookmarks(data.bookmarks || []);
  }, []);

  const loadAnalyticsAndHistory = useCallback(async () => {
    const [a, h] = await Promise.all([apiFetch("/api/analytics"), apiFetch("/api/attempts")]);
    setAnalytics(a);
    setHistory(h.attempts || []);
  }, []);

  const loadAchievements = useCallback(async () => {
    const data = await apiFetch("/api/learning/achievements");
    setAchievements(data);
  }, []);

  const loadCodingHistory = useCallback(async () => {
    const data = await apiFetch("/api/compiler/submissions?limit=60");
    setCodingSubmissions(data.submissions || []);
  }, []);

  const requireAuthThen = useCallback(
    (intendedView = null, msg = "Please sign in to access this feature.") => {
      if (userRef.current) return true;
      setPendingView(intendedView);
      addToast(msg, "err");
      pushView("login");
      return false;
    },
    [addToast, pushView]
  );

  const handleAuthSuccess = useCallback(
    async (res) => {
      setAccessToken(res.access_token);
      setUser(res.user);
      userRef.current = res.user;
      addToast(res.message || "Signed in to codingLAB!");
      await refreshCore(true);
      const dest = pendingView && pendingView !== "login" ? pendingView : "dashboard";
      setPendingView(null);
      pushView(dest, true);
      if (dest === "bookmarks") loadBookmarks().catch(() => {});
      else if (dest === "analytics" || dest === "history") loadAnalyticsAndHistory().catch(() => {});
      else if (dest === "achievements") loadAchievements().catch(() => {});
      else if (dest === "coding-history") loadCodingHistory().catch(() => {});
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [addToast, refreshCore, pendingView, pushView, loadBookmarks, loadAnalyticsAndHistory, loadAchievements, loadCodingHistory]
  );

  const performLogout = useCallback(async (allDevices = false) => {
    try {
      await apiFetch(allDevices ? "/api/auth/logout-all" : "/api/auth/logout", { method: "POST" }, { skipAuthRefresh: true });
    } catch {
      /* always clear client state even if network hiccups */
    }
    clearPrivateState();
    pushView("login", true);
    await refreshCore(false).catch(() => {});
    addToast(allDevices ? "All sessions signed out." : "Logged out securely.");
  }, [clearPrivateState, pushView, refreshCore, addToast]);

  const confirmLogout = useCallback(() => {
    setUserMenuOpen(false);
    setModal({
      title: "Sign out of codingLAB?",
      body: <p style={{ margin: 0 }}>Your current session will be revoked and private data cleared from this tab.</p>,
      footer: (
        <>
          <button className="btn" type="button" onClick={() => setModal(null)}>Cancel</button>
          <button
            className="btn btn-danger"
            type="button"
            onClick={() => {
              setModal(null);
              performLogout(false);
            }}
          >
            Logout
          </button>
        </>
      ),
    });
  }, [performLogout]);

  const submitExam = useCallback(
    async (auto = false) => {
      const cur = examRef.current;
      if (!cur) return;
      const timeTaken =
        cur.duration_seconds > 0
          ? Math.max(0, cur.duration_seconds - cur.remaining_seconds)
          : cur.elapsed_seconds;

      const metaClean = {};
      Object.entries(cur.meta).forEach(([qid, m]) => {
        metaClean[qid] = {
          time_spent_seconds: m.time_spent_seconds,
          marked_for_review: m.marked_for_review,
          visited: m.visited,
          hint_used: m.hint_used,
        };
      });

      try {
        const report = await apiFetch(`/api/exams/${cur.attempt_id}/submit`, {
          method: "POST",
          body: JSON.stringify({ answers: cur.answers, meta: metaClean, time_taken_seconds: timeTaken }),
        });
        setResults(report);
        setExam(null);
        setPaused(false);
        pushView("results");
        await refreshCore(true);
        addToast(auto ? "Time is up! Exam auto-submitted." : "Exam submitted! Scorecard ready.");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err) {
        addToast(err.message, "err");
      }
    },
    [addToast, refreshCore, pushView]
  );

  useEffect(() => {
    if (view !== "exam" || !exam || paused) return undefined;
    const id = setInterval(() => {
      setExam((prev) => {
        if (!prev) return prev;
        const q = prev.questions[prev.currentIndex];
        const nextMeta = { ...prev.meta };
        if (q && nextMeta[q.id]) {
          nextMeta[q.id] = {
            ...nextMeta[q.id],
            time_spent_seconds: nextMeta[q.id].time_spent_seconds + 1,
          };
        }
        if (prev.duration_seconds > 0) {
          const rem = Math.max(0, prev.remaining_seconds - 1);
          if (rem === 0) setTimeout(() => submitExam(true), 0);
          return { ...prev, remaining_seconds: rem, meta: nextMeta };
        }
        return { ...prev, elapsed_seconds: prev.elapsed_seconds + 1, meta: nextMeta };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [view, Boolean(exam), paused, submitExam]);

  const initExamState = (data) => {
    const qMeta = {};
    data.questions.forEach((q, idx) => {
      qMeta[q.id] = {
        visited: idx === 0,
        marked_for_review: false,
        time_spent_seconds: 0,
        hint_used: false,
        hint_text: null,
        checked: null,
      };
    });
    setExam({
      ...data,
      answers: {},
      meta: qMeta,
      currentIndex: 0,
      activeSection: "ALL",
      paletteFilter: "all",
      remaining_seconds: data.duration_seconds,
      elapsed_seconds: 0,
    });
    setPaused(false);
    pushView("exam");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const guardLeaveExam = useCallback(
    (proceed) => {
      if (view === "exam" && examRef.current) {
        setModal({
          title: "Leave Active Exam?",
          body: (
            <p style={{ margin: 0 }}>
              Your exam timer is still running. Leaving now will discard unsaved progress for this session.
            </p>
          ),
          footer: (
            <>
              <button className="btn" type="button" onClick={() => setModal(null)}>Stay in Exam</button>
              <button
                className="btn btn-danger"
                type="button"
                onClick={() => {
                  setModal(null);
                  setExam(null);
                  setPaused(false);
                  proceed();
                }}
              >
                Leave Exam
              </button>
            </>
          ),
        });
        return;
      }
      proceed();
    },
    [view]
  );

  const startPresetForce = async (presetId, modeOverride = null) => {
    setSidebarOpen(false);
    if (!requireAuthThen("mocks", "Sign in to start timed CBT exams and record your score.")) return;
    try {
      const payload = { preset_id: presetId };
      if (modeOverride) payload.mode = modeOverride;
      const data = await apiFetch("/api/exams/start", { method: "POST", body: JSON.stringify(payload) });
      initExamState(data);
    } catch (err) {
      addToast(err.message, "err");
    }
  };

  const handleStartPreset = (presetId, modeOverride = null) => {
    setSidebarOpen(false);
    if (!userRef.current) {
      requireAuthThen("mocks", "Sign in to launch CBT mock tests and save your scorecard.");
      return;
    }
    if (view === "exam" && exam) {
      setModal({
        title: "Switch Exam Preset?",
        body: <p style={{ margin: 0 }}>Start a new session? Your active exam attempt will be closed.</p>,
        footer: (
          <>
            <button className="btn" type="button" onClick={() => setModal(null)}>Cancel</button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setModal(null);
                startPresetForce(presetId, modeOverride);
              }}
            >
              Start New
            </button>
          </>
        ),
      });
      return;
    }
    startPresetForce(presetId, modeOverride);
  };

  const handleStartCustom = async (custom) => {
    if (!requireAuthThen("builder", "Sign in to launch a custom CBT test.")) return;
    if (!custom.subjects.length) {
      addToast("Select at least one subject to start.", "err");
      return;
    }
    try {
      const data = await apiFetch("/api/exams/start", {
        method: "POST",
        body: JSON.stringify({
          preset_id: "custom",
          subjects: custom.subjects,
          total_questions: Number(custom.total_questions),
          duration_minutes: Number(custom.duration_minutes),
          difficulty: custom.difficulty || undefined,
          mode: custom.mode,
          marks_correct: 1.0,
          marks_wrong: Number(custom.marks_wrong),
        }),
      });
      initExamState(data);
    } catch (err) {
      addToast(err.message, "err");
    }
  };

  const navigateForce = useCallback(
    async (targetView) => {
      if (PROTECTED_VIEWS.has(targetView) && !userRef.current) {
        requireAuthThen(targetView);
        return;
      }
      pushView(targetView);
      const needsLoad = ["bookmarks", "analytics", "history", "bank", "problems", "achievements", "coding-history"].includes(targetView);
      if (needsLoad) setViewLoading(true);
      try {
        if (targetView === "dashboard" || targetView === "paths") await refreshCore();
        else if (targetView === "bookmarks") await loadBookmarks();
        else if (targetView === "analytics" || targetView === "history") await loadAnalyticsAndHistory();
        else if (targetView === "bank") await loadBank(bankFilters, 1);
        else if (targetView === "problems") await loadProblems();
        else if (targetView === "achievements") await loadAchievements();
        else if (targetView === "coding-history") await loadCodingHistory();
      } catch (err) {
        addToast(err.message, "err");
      } finally {
        setViewLoading(false);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [requireAuthThen, pushView, refreshCore, loadBookmarks, loadAnalyticsAndHistory, loadBank, bankFilters, loadProblems, loadAchievements, loadCodingHistory, addToast]
  );

  const handleNavigate = useCallback(
    (targetView) => {
      setSidebarOpen(false);
      setUserMenuOpen(false);
      guardLeaveExam(() => navigateForce(targetView));
    },
    [guardLeaveExam, navigateForce]
  );

  const handleOpenCodingFilter = useCallback(
    (patch = {}) => {
      setSidebarOpen(false);
      guardLeaveExam(async () => {
        const next = { language: "", type: "", difficulty: "", status: "", search: "", ...patch };
        setProblemFilters(next);
        pushView("problems");
        setViewLoading(true);
        try {
          await loadProblems(next);
        } catch (err) {
          addToast(err.message, "err");
        } finally {
          setViewLoading(false);
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    },
    [guardLeaveExam, pushView, loadProblems, addToast]
  );

  const handleOpenProblem = useCallback(
    (slugOrUid) => {
      setSidebarOpen(false);
      guardLeaveExam(async () => {
        try {
          const full = await apiFetch(`/api/coding/problems/${encodeURIComponent(slugOrUid)}`);
          setActiveProblem(full);
          pushView("workspace");
          refreshRunnerHealth();
        } catch (err) {
          addToast(err.message, "err");
        }
      });
    },
    [guardLeaveExam, pushView, refreshRunnerHealth, addToast]
  );

  const handleOpenPlayground = useCallback(
    (lang = "java") => {
      setSidebarOpen(false);
      guardLeaveExam(() => {
        setActiveProblem(null);
        setPlaygroundLang(lang);
        pushView("workspace");
        refreshRunnerHealth();
      });
    },
    [guardLeaveExam, pushView, refreshRunnerHealth]
  );

  const handleOpenDaily = useCallback(() => {
    if (daily?.slug || daily?.uid) handleOpenProblem(daily.slug || daily.uid);
    else handleOpenCodingFilter({});
  }, [daily, handleOpenProblem, handleOpenCodingFilter]);

  const handleToggleModule = useCallback(
    async (slug, moduleId) => {
      if (!requireAuthThen("paths", "Sign in to track your learning path progress.")) return;
      try {
        await apiFetch(`/api/learning/paths/${slug}/toggle`, {
          method: "POST",
          body: JSON.stringify({ moduleId }),
        });
        await refreshCore(true);
      } catch (err) {
        addToast(err.message, "err");
      }
    },
    [requireAuthThen, refreshCore, addToast]
  );

  const handleStartSubjectFromPath = (subj) => {
    const sprintMap = {
      MySQL: "sprint-mysql",
      "Core Java": "sprint-core-java",
      "Advanced Java": "sprint-adv-java",
      "Web Basics": "sprint-web",
      Aptitude: "sprint-aptitude",
    };
    if (sprintMap[subj]) handleStartPreset(sprintMap[subj], "practice");
    else {
      handleStartCustom({
        subjects: [subj],
        total_questions: 20,
        duration_minutes: 20,
        difficulty: "",
        mode: "practice",
        marks_wrong: 0,
      });
    }
  };

  const getStatus = useCallback(
    (q) => {
      if (!exam) return "not-visited";
      const sel = exam.answers[q.id];
      const m = exam.meta[q.id];
      if (sel && m?.marked_for_review) return "ans-marked";
      if (sel) return "answered";
      if (m?.marked_for_review) return "marked";
      if (m?.visited) return "not-answered";
      return "not-visited";
    },
    [exam]
  );

  const jumpQuestion = useCallback((idx) => {
    setExam((prev) => {
      if (!prev || idx < 0 || idx >= prev.questions.length) return prev;
      const q = prev.questions[idx];
      return {
        ...prev,
        currentIndex: idx,
        meta: { ...prev.meta, [q.id]: { ...prev.meta[q.id], visited: true } },
      };
    });
  }, []);

  const selectOption = useCallback((letter) => {
    setExam((prev) => {
      if (!prev) return prev;
      const q = prev.questions[prev.currentIndex];
      if (prev.meta[q.id].checked) return prev;
      return {
        ...prev,
        answers: { ...prev.answers, [q.id]: letter },
        meta: { ...prev.meta, [q.id]: { ...prev.meta[q.id], visited: true } },
      };
    });
  }, []);

  const clearResponse = useCallback(() => {
    setExam((prev) => {
      if (!prev) return prev;
      const q = prev.questions[prev.currentIndex];
      if (prev.meta[q.id].checked) return prev;
      const nextAns = { ...prev.answers };
      delete nextAns[q.id];
      return { ...prev, answers: nextAns };
    });
  }, []);

  const toggleMarkNext = useCallback(() => {
    setExam((prev) => {
      if (!prev) return prev;
      const q = prev.questions[prev.currentIndex];
      const toggled = !prev.meta[q.id].marked_for_review;
      const nextIdx = prev.currentIndex + 1 < prev.questions.length ? prev.currentIndex + 1 : prev.currentIndex;
      const nextQ = prev.questions[nextIdx];
      return {
        ...prev,
        currentIndex: nextIdx,
        meta: {
          ...prev.meta,
          [q.id]: { ...prev.meta[q.id], marked_for_review: toggled },
          ...(nextIdx !== prev.currentIndex ? { [nextQ.id]: { ...prev.meta[nextQ.id], visited: true } } : {}),
        },
      };
    });
  }, []);

  const promptSubmitExam = useCallback(() => {
    const cur = examRef.current;
    if (!cur) return;
    let ans = 0;
    let marked = 0;
    let blank = 0;
    cur.questions.forEach((q) => {
      const sel = cur.answers[q.id];
      const m = cur.meta[q.id];
      if (sel && m?.marked_for_review) { ans++; marked++; }
      else if (sel) ans++;
      else if (m?.marked_for_review) { marked++; blank++; }
      else blank++;
    });
    setModal({
      title: "Submit Test?",
      body: (
        <>
          <p style={{ marginTop: 0 }}>Ready to submit <strong>{cur.preset_name}</strong> and view your scorecard?</p>
          <section className="metrics-strip" style={{ gridTemplateColumns: "repeat(3, 1fr)", marginTop: 12, marginBottom: 0 }}>
            <div className="metric-cell"><span className="metric-lbl">Answered</span><span className="metric-val" style={{ color: "var(--fg-green)" }}>{ans}</span></div>
            <div className="metric-cell"><span className="metric-lbl">Unanswered</span><span className="metric-val" style={{ color: "var(--fg-red)" }}>{blank}</span></div>
            <div className="metric-cell"><span className="metric-lbl">Marked</span><span className="metric-val" style={{ color: "var(--fg-violet)" }}>{marked}</span></div>
          </section>
        </>
      ),
      footer: (
        <>
          <button className="btn" type="button" onClick={() => setModal(null)}>Continue Exam</button>
          <button className="btn btn-success" type="button" onClick={() => { setModal(null); submitExam(false); }}>Confirm Submit</button>
        </>
      ),
    });
  }, [submitExam]);

  const saveAndNext = useCallback(() => {
    const cur = examRef.current;
    if (!cur) return;
    if (cur.currentIndex + 1 < cur.total_questions) jumpQuestion(cur.currentIndex + 1);
    else promptSubmitExam();
  }, [jumpQuestion, promptSubmitExam]);

  const revealHint = useCallback(async () => {
    const cur = examRef.current;
    if (!cur) return;
    const q = cur.questions[cur.currentIndex];
    if (cur.meta[q.id].hint_text) return;
    try {
      const res = await apiFetch(`/api/exams/${cur.attempt_id}/hint`, {
        method: "POST",
        body: JSON.stringify({ question_id: q.id }),
      });
      setExam((prev) =>
        prev ? { ...prev, meta: { ...prev.meta, [q.id]: { ...prev.meta[q.id], hint_used: true, hint_text: res.hint } } } : prev
      );
    } catch (err) {
      addToast(err.message, "err");
    }
  }, [addToast]);

  const checkAnswer = async () => {
    if (!exam) return;
    const q = exam.questions[exam.currentIndex];
    const sel = exam.answers[q.id];
    if (!sel) {
      addToast("Select an option A–D first.", "err");
      return;
    }
    try {
      const res = await apiFetch(`/api/exams/${exam.attempt_id}/check`, {
        method: "POST",
        body: JSON.stringify({ question_id: q.id, selected_option: sel, time_spent_seconds: exam.meta[q.id].time_spent_seconds }),
      });
      setExam((prev) =>
        prev ? { ...prev, meta: { ...prev.meta, [q.id]: { ...prev.meta[q.id], checked: res } } } : prev
      );
    } catch (err) {
      addToast(err.message, "err");
    }
  };

  const toggleBookmark = useCallback(
    async (qid) => {
      if (!requireAuthThen(view, "Sign in to save bookmarks to your account.")) return;
      try {
        const res = await apiFetch("/api/bookmarks/toggle", {
          method: "POST",
          body: JSON.stringify({ question_id: qid }),
        });
        setMeta((prev) => (prev ? { ...prev, bookmarks_count: res.count } : prev));
        setExam((prev) =>
          prev ? { ...prev, questions: prev.questions.map((q) => (q.id === qid ? { ...q, bookmarked: res.bookmarked } : q)) } : prev
        );
        setResults((prev) =>
          prev ? { ...prev, review: prev.review.map((q) => (q.id === qid ? { ...q, bookmarked: res.bookmarked } : q)) } : prev
        );
        setBankQuestions((prev) => prev.map((q) => (q.id === qid ? { ...q, bookmarked: res.bookmarked } : q)));
        if (!res.bookmarked) setBookmarks((prev) => prev.filter((q) => q.id !== qid));
        addToast(res.bookmarked ? "Saved to Bookmarks" : "Removed from Bookmarks");
      } catch (err) {
        addToast(err.message, "err");
      }
    },
    [requireAuthThen, view, addToast]
  );

  const handleReattemptWrong = async (attemptId) => {
    try {
      const data = await apiFetch(`/api/attempts/${attemptId}/reattempt-wrong`, { method: "POST" });
      initExamState(data);
      addToast(`Loaded ${data.total_questions} wrong/skipped question(s) for retry.`);
    } catch (err) {
      addToast(err.message, "err");
    }
  };

  const handleOpenReport = async (attemptId) => {
    try {
      const report = await apiFetch(`/api/attempts/${attemptId}`);
      setResults(report);
      pushView("results");
    } catch (err) {
      addToast(err.message, "err");
    }
  };

  const showQuestionPaper = () => {
    if (!exam) return;
    setModal({
      title: `Question Paper Overview (${exam.questions.length} Qs)`,
      body: exam.questions.map((q, idx) => (
        <div key={q.id} style={{ padding: "9px 0", borderBottom: "1px solid var(--border-subtle)", display: "flex", gap: 10, justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11.2, color: "var(--text-muted)", marginBottom: 3 }}>
              <strong>{`Q${idx + 1}`}</strong> · {q.subject} · {q.topic} · {q.difficulty} · [{getStatus(q).replace("-", " ")}]
            </div>
            <div style={{ fontSize: 13 }}>{renderRichText(q.prompt)}</div>
          </div>
          <button className="btn btn-sm" type="button" onClick={() => { setModal(null); jumpQuestion(idx); }}>Jump</button>
        </div>
      )),
    });
  };

  const showInstructions = () => {
    if (!exam) return;
    setModal({
      title: "Exam Instructions & Shortcuts",
      body: (
        <>
          <ul style={{ marginTop: 0, lineHeight: 1.75, paddingLeft: 20, color: "var(--text-secondary)" }}>
            <li><strong style={{ color: "var(--text-main)" }}>Mode:</strong> {exam.mode.toUpperCase()} {exam.mode === "exam" ? "(Strict CBT — answers hidden until submission)" : "(Hints & instant check enabled)"}</li>
            <li><strong style={{ color: "var(--text-main)" }}>Marking Scheme:</strong> {exam.weighted ? "GATE Weighted (+1 / −0.33 and +2 / −0.67)" : `+${exam.marks_correct} correct / −${exam.marks_wrong} wrong / 0 skipped`}</li>
            <li><strong style={{ color: "var(--text-main)" }}>Timer:</strong> {exam.duration_seconds > 0 ? `${Math.round(exam.duration_seconds / 60)} minutes — auto-submits at 00:00` : "Untimed session"}</li>
          </ul>
          <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: 6, padding: 12, fontSize: 12.6 }}>
            <strong>Keyboard Shortcuts</strong>
            <div style={{ marginTop: 6, color: "var(--text-secondary)", lineHeight: 1.9 }}>
              <kbd>1</kbd>–<kbd>4</kbd> Select option A–D · <kbd>N</kbd>/<kbd>→</kbd> Save &amp; Next · <kbd>P</kbd>/<kbd>←</kbd> Previous · <kbd>M</kbd> Mark &amp; Next · <kbd>C</kbd> Clear · <kbd>B</kbd> Bookmark · <kbd>H</kbd> Hint
            </div>
          </div>
        </>
      ),
    });
  };

  const submitNewQuestion = async () => {
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    const subj = String(fd.get("subject") || "");
    const payload = {
      subject: subj,
      topic: fd.get("topic"),
      difficulty: fd.get("difficulty"),
      answer: fd.get("answer"),
      prompt: fd.get("prompt"),
      code: fd.get("code"),
      code_lang: subj === "MySQL" ? "sql" : subj.includes("Java") ? "java" : subj === "TypeScript" ? "typescript" : "javascript",
      options: [fd.get("optA"), fd.get("optB"), fd.get("optC"), fd.get("optD")],
      explanation: fd.get("explanation"),
      hint: fd.get("hint") || undefined,
      exam_tip: fd.get("exam_tip") || undefined,
    };
    try {
      await apiFetch("/api/questions", { method: "POST", body: JSON.stringify(payload) });
      setModal(null);
      addToast("Custom MCQ saved to MongoDB!");
      await refreshCore();
      await loadBank(bankFilters, 1);
    } catch (err) {
      addToast(err.message, "err");
    }
  };

  const openAddQuestionModal = () => {
    if (!requireAuthThen("bank", "Sign in to add custom MCQs to your bank.")) return;
    setModal({
      title: "Add Custom MCQ",
      body: (
        <form ref={formRef} style={{ display: "flex", flexDirection: "column", gap: 11 }}>
          <div className="form-grid">
            <label className="field">Subject
              <select name="subject" defaultValue="MySQL">
                <option>MySQL</option><option>Core Java</option><option>Advanced Java</option>
                <option>JavaScript</option><option>TypeScript</option><option>Web Basics</option><option>Aptitude</option>
              </select>
            </label>
            <label className="field">Topic <input type="text" name="topic" required placeholder="e.g. Indexing" /></label>
            <label className="field">Difficulty
              <select name="difficulty" defaultValue="Medium"><option>Easy</option><option>Medium</option><option>Hard</option></select>
            </label>
            <label className="field">Correct Answer
              <select name="answer" defaultValue="A">{LETTERS.map((l) => <option key={l}>{l}</option>)}</select>
            </label>
          </div>
          <label className="field">Question Prompt <textarea name="prompt" required placeholder="Write your MCQ question…" /></label>
          <label className="field">Optional Code Snippet <textarea name="code" placeholder="SELECT * FROM ..." /></label>
          <div className="form-grid">
            <label className="field">Option A <input type="text" name="optA" required /></label>
            <label className="field">Option B <input type="text" name="optB" required /></label>
            <label className="field">Option C <input type="text" name="optC" required /></label>
            <label className="field">Option D <input type="text" name="optD" required /></label>
          </div>
          <label className="field">Explanation <textarea name="explanation" required placeholder="Explain why the answer is right…" /></label>
          <div className="form-grid">
            <label className="field">Hint (optional) <input type="text" name="hint" placeholder="Short thinking clue" /></label>
            <label className="field">Exam Tip (optional) <input type="text" name="exam_tip" placeholder="Quick <45s shortcut" /></label>
          </div>
        </form>
      ),
      footer: (
        <>
          <button className="btn" type="button" onClick={() => setModal(null)}>Cancel</button>
          <button className="btn btn-primary" type="button" onClick={submitNewQuestion}>Save Question</button>
        </>
      ),
    });
  };

  const handleDeleteCustom = async (qid) => {
    try {
      await apiFetch(`/api/questions/${qid}`, { method: "DELETE" });
      addToast("Custom question deleted.");
      await refreshCore();
      await loadBank(bankFilters, bankPage);
    } catch (err) {
      addToast(err.message, "err");
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handleNavigate("bank");
        return;
      }
      if (view !== "exam" || !examRef.current) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (modal) return;
      const k = e.key.toLowerCase();
      if (["1", "2", "3", "4"].includes(k)) selectOption(LETTERS[Number(k) - 1]);
      else if (k === "b" && !e.ctrlKey && !e.metaKey) toggleBookmark(examRef.current.questions[examRef.current.currentIndex].id);
      else if (k === "c" && !e.ctrlKey && !e.metaKey) clearResponse();
      else if (k === "arrowright" || k === "n") saveAndNext();
      else if (k === "arrowleft" || k === "p") jumpQuestion(examRef.current.currentIndex - 1);
      else if (k === "m") toggleMarkNext();
      else if (k === "h" && examRef.current.mode !== "exam") revealHint();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, modal, handleNavigate, selectOption, toggleBookmark, clearResponse, saveAndNext, jumpQuestion, toggleMarkNext, revealHint]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  // Boot loading state
  if ((!authReady || !meta) && !bootError) {
    return (
      <div className="boot-screen">
        <div className="boot-inner">
          <img src="/logo-icon.svg" alt="codingLAB" className="boot-logo" />
          <strong style={{ color: "var(--text-main)", fontSize: 15 }}>codingLAB</strong>
          <span>Connecting to MongoDB &amp; workspace services…</span>
        </div>
      </div>
    );
  }

  // Standalone Auth Pages (Login, Register, Verify Email OTP, Forgot & Reset Password)
  if (view === "login") {
    return (
      <>
        <LoginView
          theme={theme}
          onToggleTheme={toggleTheme}
          smtpConfigured={meta?.smtp_configured}
          prefillEmail={authFlow.email}
          onBackExplore={() => pushView("dashboard")}
          onGoRegister={() => pushView("register")}
          onGoForgot={(email) => { setAuthFlow((f) => ({ ...f, email })); pushView("forgot"); }}
          onGoVerifyEmail={(email) => { setAuthFlow((f) => ({ ...f, email })); pushView("verify-email"); }}
          onAuthSuccess={handleAuthSuccess}
        />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  if (view === "register") {
    return (
      <>
        <RegisterView
          theme={theme}
          onToggleTheme={toggleTheme}
          smtpConfigured={meta?.smtp_configured}
          onBackExplore={() => pushView("dashboard")}
          onGoLogin={() => pushView("login")}
          onRegistered={({ email, expiryMinutes, cooldownSeconds, message }) => {
            setAuthFlow({ email, expiryMinutes, cooldownSeconds, message, resetToken: "" });
            pushView("verify-email");
          }}
        />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  if (view === "verify-email") {
    return (
      <>
        <VerifyOtpView
          theme={theme}
          onToggleTheme={toggleTheme}
          smtpConfigured={meta?.smtp_configured}
          email={authFlow.email}
          initialExpiryMinutes={authFlow.expiryMinutes}
          initialCooldownSeconds={authFlow.cooldownSeconds}
          initialMessage={authFlow.message}
          onBackExplore={() => pushView("dashboard")}
          onGoLogin={() => pushView("login")}
          onVerified={handleAuthSuccess}
        />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  if (view === "forgot") {
    return (
      <>
        <ForgotPasswordView
          theme={theme}
          onToggleTheme={toggleTheme}
          smtpConfigured={meta?.smtp_configured}
          prefillEmail={authFlow.email}
          onBackExplore={() => pushView("dashboard")}
          onGoLogin={() => pushView("login")}
          onResetTokenReady={({ email, resetToken }) => {
            setAuthFlow((f) => ({ ...f, email, resetToken }));
            pushView("reset-password");
          }}
        />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  if (view === "reset-password") {
    return (
      <>
        <ResetPasswordView
          theme={theme}
          onToggleTheme={toggleTheme}
          email={authFlow.email}
          resetToken={authFlow.resetToken}
          onBackExplore={() => pushView("dashboard")}
          onGoLogin={() => pushView("login")}
          onGoForgot={(email) => { setAuthFlow((f) => ({ ...f, email, resetToken: "" })); pushView("forgot"); }}
          onResetComplete={() => {
            clearPrivateState();
            setAuthFlow((f) => ({ ...f, resetToken: "" }));
            addToast("Password reset successful. Sign in with your new password.");
          }}
        />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  const pageTitleMap = {
    dashboard: "Dashboard",
    paths: "Learning Paths",
    subjects: "Programming Languages",
    mocks: "Timed CBT Exams",
    builder: "Custom Mock Builder",
    problems: problemFilters.language ? `${problemFilters.language.toUpperCase()} Practice` : "Coding Problems",
    workspace: activeProblem ? `${activeProblem.uid} · ${activeProblem.title}` : "Online Compiler & Playground",
    exam: exam ? exam.preset_name : "Exam Arena",
    results: results ? `${results.attempt.preset_name} · Scorecard` : "Scorecard",
    bookmarks: "Bookmarks",
    analytics: "My Progress",
    history: "Exam History",
    "coding-history": "Coding History",
    achievements: "Achievements",
    strategy: "Weak Topics & Strategy",
    bank: "Question Bank",
    profile: "Account Profile",
    security: "Security Settings",
  };

  const sidebarActiveView =
    view === "problems" && problemFilters.language === "sql"
      ? "sql-practice"
      : view === "problems" && problemFilters.language === "java"
        ? "java-practice"
        : view === "problems" && problemFilters.language === "javascript"
          ? "js-practice"
          : view === "problems" && problemFilters.language === "typescript"
            ? "ts-practice"
            : view === "workspace" && !activeProblem
              ? playgroundLang === "java"
                ? "compiler"
                : "playground"
              : view;

  return (
    <div className="app-shell">
      <Sidebar
        meta={meta}
        user={user}
        view={sidebarActiveView}
        theme={theme}
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onNavigate={handleNavigate}
        onOpenCodingFilter={handleOpenCodingFilter}
        onOpenPlayground={handleOpenPlayground}
        onOpenDaily={handleOpenDaily}
        onStartPreset={handleStartPreset}
        onOpenAuth={(target) => { setSidebarOpen(false); pushView(target); }}
        onLogout={confirmLogout}
      />

      <div className={`main-wrap ${sidebarCollapsed ? "collapsed" : ""}`}>
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn mobile-only" type="button" title="Open menu" onClick={() => setSidebarOpen(true)}>
              <IconMenu size={16} />
            </button>
            <img src="/logo-icon.svg" alt="" className="brand-icon mobile-only" style={{ width: 24, height: 24 }} aria-hidden="true" />
            <div className="breadcrumb">
              <span className="breadcrumb-root desktop-only">codingLAB</span>
              <span className="breadcrumb-sep desktop-only">/</span>
              <span className="breadcrumb-cur">{pageTitleMap[view] || "Workspace"}</span>
            </div>
          </div>

          <div className="topbar-right">
            <button className="cmd-btn" type="button" title="Quick jump to Question Bank (Ctrl+K)" onClick={() => handleNavigate("bank")}>
              <IconSearch size={13} />
              <span>Search MCQs…</span>
              <kbd>Ctrl K</kbd>
            </button>

            <span
              className="runner-pill"
              title={runnerStatus.connected ? "Isolated compiler runner online at http://127.0.0.1:5055" : "Runner service unreachable — run start.bat or npm run start:runner"}
            >
              <span className={`dot ${runnerStatus.connected ? "ok" : "off"}`} />
              {runnerStatus.connected ? "Runner OK" : "Runner Offline"}
            </span>

            {user && (
              <button className="icon-btn with-count" type="button" title="View bookmarks" onClick={() => handleNavigate("bookmarks")}>
                <IconBookmark size={14} filled={Boolean(meta?.bookmarks_count)} />
                <span>{meta?.bookmarks_count || 0}</span>
              </button>
            )}

            <button className="icon-btn" type="button" title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"} aria-label="Toggle color theme" onClick={toggleTheme}>
              {theme === "dark" ? <IconSun size={15} /> : <IconMoon size={15} />}
            </button>

            {user ? (
              <div className="user-menu-wrap" ref={menuRef}>
                <button
                  type="button"
                  className="user-trigger"
                  aria-expanded={userMenuOpen}
                  onClick={() => setUserMenuOpen((o) => !o)}
                >
                  <span className="avatar-sm">{user.initials || "CL"}</span>
                  <span className="desktop-only">{user.name.split(" ")[0]}</span>
                </button>
                {userMenuOpen && (
                  <div className="user-dropdown" role="menu">
                    <div className="user-drop-head">
                      <div style={{ fontWeight: 700, fontSize: 12.6 }}>{user.name}</div>
                      <div className="mono" style={{ fontSize: 10.8, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis" }}>{user.email}</div>
                    </div>
                    <button type="button" className="user-drop-item" onClick={() => handleNavigate("profile")}>
                      <IconUser size={14} /> Profile
                    </button>
                    <button type="button" className="user-drop-item" onClick={() => handleNavigate("security")}>
                      <IconSettings size={14} /> Security Settings
                    </button>
                    <button type="button" className="user-drop-item danger" onClick={confirmLogout}>
                      <IconLogOut size={14} /> Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => pushView("login")}>Login</button>
                <button className="btn btn-primary btn-sm desktop-only" type="button" onClick={() => pushView("register")}>Create Account</button>
              </>
            )}
          </div>
        </header>

        <main className={`view-container ${view === "workspace" ? "flush" : ""}`}>
          {bootError ? (
            <div className="panel empty-state">
              <h3>Backend Connection Error</h3>
              <p>{bootError}</p>
              <p>Ensure Express, MongoDB &amp; Runner are running via <code>start.bat</code> or <code>npm start</code>.</p>
            </div>
          ) : view === "dashboard" ? (
            <DashboardView
              meta={meta}
              analytics={analytics}
              dash={dash}
              paths={paths}
              daily={daily}
              onNavigate={handleNavigate}
              onOpenProblem={handleOpenProblem}
              onOpenPlayground={handleOpenPlayground}
              onOpenCodingFilter={handleOpenCodingFilter}
              onStartPreset={handleStartPreset}
            />
          ) : view === "paths" ? (
            <LearningPathsView paths={paths} onToggleModule={handleToggleModule} onOpenProblem={handleOpenProblem} onStartSubject={handleStartSubjectFromPath} />
          ) : view === "mocks" || view === "subjects" || view === "builder" ? (
            <LobbyView
              mode={view}
              meta={meta}
              analytics={analytics}
              onStartPreset={handleStartPreset}
              onStartCustom={handleStartCustom}
              onOpenCodingFilter={handleOpenCodingFilter}
              onNavigate={handleNavigate}
            />
          ) : view === "problems" ? (
            <CodingProblemsView
              loading={viewLoading}
              problems={problems}
              filters={problemFilters}
              onFilterChange={(patch) => {
                const next = { ...problemFilters, ...patch };
                setProblemFilters(next);
                setViewLoading(true);
                loadProblems(next).catch((err) => addToast(err.message, "err")).finally(() => setViewLoading(false));
              }}
              onOpenProblem={handleOpenProblem}
            />
          ) : view === "workspace" ? (
            <CodingWorkspaceView
              key={activeProblem ? activeProblem.uid : `pg-${playgroundLang}`}
              problem={activeProblem}
              initialLanguage={playgroundLang}
              datasets={datasets}
              theme={theme}
              runnerStatus={runnerStatus}
              isAuthenticated={Boolean(user)}
              onRequireAuth={() => requireAuthThen("workspace")}
              onBack={() => handleOpenCodingFilter(problemFilters)}
              onSolved={() => refreshCore(true).catch(() => {})}
              onToast={addToast}
            />
          ) : view === "profile" || view === "security" ? (
            user ? (
              <ProfileView
                initialTab={view}
                user={user}
                dash={dash}
                analytics={analytics}
                paths={paths}
                smtpConfigured={meta?.smtp_configured}
                onUserUpdated={(updated) => setUser(updated)}
                onLogout={confirmLogout}
                onLogoutAll={() => performLogout(true)}
                onAccountDeleted={() => {
                  clearPrivateState();
                  pushView("dashboard", true);
                  refreshCore(false).catch(() => {});
                }}
                onToast={addToast}
              />
            ) : null
          ) : view === "achievements" ? (
            <AchievementsView data={achievements} />
          ) : view === "coding-history" ? (
            <CodingHistoryView submissions={codingSubmissions} onOpenProblem={handleOpenProblem} />
          ) : view === "exam" && exam ? (
            <ExamArenaView
              exam={exam}
              paused={paused}
              onTogglePause={() => setPaused((p) => !p)}
              getStatus={getStatus}
              onJump={jumpQuestion}
              onSelectOption={selectOption}
              onClear={clearResponse}
              onMarkNext={toggleMarkNext}
              onSaveNext={saveAndNext}
              onSetSection={(sec) => {
                setExam((prev) => {
                  if (!prev) return prev;
                  if (sec === "ALL") return { ...prev, activeSection: sec };
                  const idx = prev.questions.findIndex((q) => q.subject === sec);
                  if (idx < 0) return { ...prev, activeSection: sec };
                  const q = prev.questions[idx];
                  return { ...prev, activeSection: sec, currentIndex: idx, meta: { ...prev.meta, [q.id]: { ...prev.meta[q.id], visited: true } } };
                });
              }}
              onSetPaletteFilter={(f) => setExam((prev) => (prev ? { ...prev, paletteFilter: f } : prev))}
              onHint={revealHint}
              onCheck={checkAnswer}
              onToggleBookmark={toggleBookmark}
              onShowPaper={showQuestionPaper}
              onShowGuide={showInstructions}
              onPromptSubmit={promptSubmitExam}
            />
          ) : view === "results" && results ? (
            <ResultsView results={results} onReattemptWrong={handleReattemptWrong} onToggleBookmark={toggleBookmark} onBackLobby={() => handleNavigate("dashboard")} />
          ) : view === "bookmarks" ? (
            <BookmarksView loading={viewLoading} bookmarks={bookmarks} onToggleBookmark={toggleBookmark} onBackLobby={() => handleNavigate("dashboard")} />
          ) : view === "analytics" || view === "history" ? (
            <AnalyticsView
              mode={view}
              loading={viewLoading}
              analytics={analytics}
              history={history}
              onOpenReport={handleOpenReport}
              onReattemptWrong={handleReattemptWrong}
              onStartMock={() => handleStartPreset("full-tech-100", "exam")}
            />
          ) : view === "strategy" ? (
            <StrategyView />
          ) : view === "bank" ? (
            <QuestionBankView
              loading={viewLoading}
              questions={bankQuestions}
              total={bankTotal}
              page={bankPage}
              limit={BANK_LIMIT}
              filters={bankFilters}
              onFilterChange={(patch) => {
                const next = { ...bankFilters, ...patch };
                setBankFilters(next);
                setViewLoading(true);
                loadBank(next, 1).catch((err) => addToast(err.message, "err")).finally(() => setViewLoading(false));
              }}
              onPageChange={(nextPage) => {
                setViewLoading(true);
                loadBank(bankFilters, nextPage).catch((err) => addToast(err.message, "err")).finally(() => { setViewLoading(false); window.scrollTo({ top: 0, behavior: "smooth" }); });
              }}
              onSearchInput={(val) => setBankFilters((prev) => ({ ...prev, search: val }))}
              onSearchSubmit={(val) => {
                const next = { ...bankFilters, search: val };
                setBankFilters(next);
                setViewLoading(true);
                loadBank(next, 1).catch((err) => addToast(err.message, "err")).finally(() => setViewLoading(false));
              }}
              onToggleBookmark={toggleBookmark}
              onOpenAddModal={openAddQuestionModal}
              onDeleteCustom={handleDeleteCustom}
            />
          ) : null}
        </main>

        {view !== "workspace" && (
          <footer className="app-footer">
            <span>© codingLAB · Learn. Practice. Compile. Master.</span>
            <span className="mono">
              {meta ? `${meta.total_questions} MCQs · ${meta.coding_problems_count || 0} Coding/SQL · ${meta.total_library_count || meta.total_questions}/${meta.target_library_count || 1645} library target` : "Offline"}
            </span>
          </footer>
        )}
      </div>

      <Modal modal={modal} onClose={() => setModal(null)} />
      <ToastContainer toasts={toasts} />
    </div>
  );
}
