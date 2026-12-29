import React, { useEffect, useState } from "react";
import { apiFetch } from "../../api/client";
import { OtpDigitInput, PasswordField, PasswordStrengthMeter, checkPasswordRules } from "./AuthHelpers";
import {
  IconCheckCircle,
  IconKey,
  IconLogOut,
  IconMail,
  IconShield,
  IconTrash,
  IconUser,
} from "../Icons";
import { fmtDurationWords } from "../../utils/format";

export default function ProfileView({
  initialTab = "profile", // "profile" | "security"
  user,
  dash,
  analytics,
  paths,
  smtpConfigured,
  onUserUpdated,
  onLogout,
  onLogoutAll,
  onAccountDeleted,
  onToast,
}) {
  const [tab, setTab] = useState(initialTab);
  useEffect(() => setTab(initialTab), [initialTab]);

  // Edit profile state
  const [profile, setProfile] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    preferredLanguage: user?.preferred_language || "Java",
    learningGoal: user?.learning_goal || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Email change state
  const [newEmail, setNewEmail] = useState("");
  const [emailPw, setEmailPw] = useState("");
  const [emailStep, setEmailStep] = useState("idle"); // idle | otp
  const [emailOtp, setEmailOtp] = useState("");
  const [busyEmail, setBusyEmail] = useState(false);

  // Change password state
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busyPw, setBusyPw] = useState(false);

  // Active sessions
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  // Delete account
  const [delPw, setDelPw] = useState("");
  const [delConfirm, setDelConfirm] = useState("");
  const [busyDel, setBusyDel] = useState(false);

  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const data = await apiFetch("/api/auth/sessions");
      setSessions(data.sessions || []);
    } catch (err) {
      onToast(err.message, "err");
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    if (tab === "security") loadSessions();
  }, [tab]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch("/api/users/profile", {
        method: "PUT",
        body: JSON.stringify(profile),
      });
      onUserUpdated(res.user);
      onToast("Profile updated.");
    } catch (err) {
      onToast(err.message, "err");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRequestEmailChange = async (e) => {
    e.preventDefault();
    setBusyEmail(true);
    try {
      const res = await apiFetch("/api/users/request-email-change", {
        method: "POST",
        body: JSON.stringify({ newEmail, currentPassword: emailPw }),
      });
      setEmailStep("otp");
      setEmailOtp("");
      onToast(res.message);
    } catch (err) {
      onToast(err.message, "err");
    } finally {
      setBusyEmail(false);
    }
  };

  const handleVerifyEmailChange = async (e) => {
    e.preventDefault();
    setBusyEmail(true);
    try {
      const res = await apiFetch("/api/users/verify-email-change", {
        method: "POST",
        body: JSON.stringify({ newEmail, otp: emailOtp }),
      });
      onUserUpdated(res.user);
      setEmailStep("idle");
      setNewEmail("");
      setEmailPw("");
      setEmailOtp("");
      onToast("Email updated and verified.");
    } catch (err) {
      onToast(err.message, "err");
    } finally {
      setBusyEmail(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!checkPasswordRules(newPw).valid) {
      onToast("New password does not meet strength requirements.", "err");
      return;
    }
    if (newPw !== confirmPw) {
      onToast("New passwords do not match.", "err");
      return;
    }
    setBusyPw(true);
    try {
      const res = await apiFetch("/api/users/change-password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword: curPw, newPassword: newPw, confirmPassword: confirmPw }),
      });
      setCurPw("");
      setNewPw("");
      setConfirmPw("");
      onToast(res.message);
      loadSessions();
    } catch (err) {
      onToast(err.message, "err");
    } finally {
      setBusyPw(false);
    }
  };

  const handleRevokeSession = async (id) => {
    try {
      await apiFetch(`/api/auth/sessions/${id}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== id));
      onToast("Session revoked.");
    } catch (err) {
      onToast(err.message, "err");
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setBusyDel(true);
    try {
      await apiFetch("/api/users/account", {
        method: "DELETE",
        body: JSON.stringify({ password: delPw, confirmText: delConfirm }),
      });
      onToast("Account permanently deleted.");
      onAccountDeleted();
    } catch (err) {
      onToast(err.message, "err");
    } finally {
      setBusyDel(false);
    }
  };

  const sum = analytics?.summary || {};
  const completedLessons = (paths || []).reduce((s, p) => s + (p.completed_modules || 0), 0);
  const totalLessons = (paths || []).reduce((s, p) => s + (p.total_modules || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div className="avatar-lg">{user?.initials || "CL"}</div>
          <div>
            <h1 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {user?.name}
              {user?.email_verified && (
                <span className="pill pill-green">
                  <IconCheckCircle size={11} /> Verified
                </span>
              )}
            </h1>
            <p className="mono" style={{ fontSize: 12 }}>
              {user?.email} · Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn btn-sm ${tab === "profile" ? "btn-primary" : "btn-ghost"}`}
            type="button"
            onClick={() => setTab("profile")}
          >
            <IconUser size={13} /> Profile
          </button>
          <button
            className={`btn btn-sm ${tab === "security" ? "btn-primary" : "btn-ghost"}`}
            type="button"
            onClick={() => setTab("security")}
          >
            <IconShield size={13} /> Security Settings
          </button>
          <button className="btn btn-sm btn-ghost" type="button" onClick={onLogout}>
            <IconLogOut size={13} /> Logout
          </button>
        </div>
      </div>

      {tab === "profile" ? (
        <>
          <section className="metrics-strip" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
            <div className="metric-cell">
              <span className="metric-lbl">Problems Solved</span>
              <span className="metric-val">{dash?.problems_solved || 0}</span>
              <span className="metric-sub">{`${dash?.coding_streak || 0}d streak`}</span>
            </div>
            <div className="metric-cell">
              <span className="metric-lbl">Exams Completed</span>
              <span className="metric-val">{sum.total_attempts || 0}</span>
              <span className="metric-sub">{`Accuracy: ${sum.overall_accuracy || 0}%`}</span>
            </div>
            <div className="metric-cell">
              <span className="metric-lbl">Roadmap Progress</span>
              <span className="metric-val">{`${completedLessons}/${totalLessons}`}</span>
              <span className="metric-sub">modules completed</span>
            </div>
            <div className="metric-cell">
              <span className="metric-lbl">Practice Time</span>
              <span className="metric-val">{fmtDurationWords(sum.total_time_seconds || 0)}</span>
              <span className="metric-sub">{`${dash?.tests_passed || 0} code tests passed`}</span>
            </div>
          </section>

          <div className="dash-grid">
            <section className="panel">
              <div className="panel-head">
                <h3><IconUser size={14} /> Edit Profile &amp; Preferences</h3>
              </div>
              <form className="panel-body auth-form" onSubmit={handleSaveProfile}>
                <div className="form-grid">
                  <label className="field">
                    Display Name
                    <input
                      type="text"
                      value={profile.name}
                      onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                      required
                    />
                  </label>
                  <label className="field">
                    Phone Number
                    <input
                      type="text"
                      value={profile.phone}
                      placeholder="Optional"
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    Preferred Programming Language
                    <select
                      value={profile.preferredLanguage}
                      onChange={(e) => setProfile({ ...profile, preferredLanguage: e.target.value })}
                    >
                      {["Java", "JavaScript", "TypeScript", "SQL", "Mixed"].map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Learning Goal
                    <input
                      type="text"
                      value={profile.learningGoal}
                      placeholder="e.g. Placement Prep 2027"
                      onChange={(e) => setProfile({ ...profile, learningGoal: e.target.value })}
                    />
                  </label>
                </div>
                <div>
                  <button className="btn btn-primary" type="submit" disabled={savingProfile}>
                    {savingProfile ? "Saving…" : "Save Changes"}
                  </button>
                </div>
              </form>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h3><IconMail size={14} /> Change Email Address</h3>
                {!smtpConfigured && <span className="pill pill-amber">SMTP needed</span>}
              </div>
              <div className="panel-body">
                {emailStep === "idle" ? (
                  <form className="auth-form" onSubmit={handleRequestEmailChange}>
                    <div style={{ fontSize: 12.2, color: "var(--text-secondary)" }}>
                      Current email: <strong className="mono">{user?.email}</strong>. Changing your email requires OTP verification of the new address.
                    </div>
                    <label className="field">
                      New Email Address
                      <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
                    </label>
                    <label className="field">
                      Confirm Current Password
                      <input type="password" value={emailPw} onChange={(e) => setEmailPw(e.target.value)} required />
                    </label>
                    <button className="btn" type="submit" disabled={busyEmail}>
                      {busyEmail ? "Sending OTP…" : "Send Verification OTP"}
                    </button>
                  </form>
                ) : (
                  <form className="auth-form" onSubmit={handleVerifyEmailChange}>
                    <div style={{ fontSize: 12.4, color: "var(--text-secondary)" }}>
                      Enter the 6-digit code sent to <strong>{newEmail}</strong>.
                    </div>
                    <OtpDigitInput value={emailOtp} onChange={setEmailOtp} disabled={busyEmail} />
                    <div style={{ display: "flex", gap: 6 }}>
                      <button className="btn btn-primary" type="submit" disabled={busyEmail || emailOtp.length !== 6}>
                        Verify &amp; Update Email
                      </button>
                      <button className="btn btn-ghost" type="button" onClick={() => setEmailStep("idle")}>
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </div>
        </>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-grid">
            <section className="panel">
              <div className="panel-head">
                <h3><IconKey size={14} /> Change Password</h3>
              </div>
              <form className="panel-body auth-form" onSubmit={handleChangePassword}>
                <PasswordField
                  id="sec-cur-pw"
                  label="Current Password"
                  value={curPw}
                  onChange={(e) => setCurPw(e.target.value)}
                  show={showPw}
                  onToggleShow={() => setShowPw((s) => !s)}
                />
                <PasswordField
                  id="sec-new-pw"
                  label="New Password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  show={showPw}
                  onToggleShow={() => setShowPw((s) => !s)}
                  autoComplete="new-password"
                />
                <PasswordStrengthMeter password={newPw} />
                <PasswordField
                  id="sec-confirm-pw"
                  label="Confirm New Password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  show={showPw}
                  onToggleShow={() => setShowPw((s) => !s)}
                  autoComplete="new-password"
                />
                <div>
                  <button className="btn btn-primary" type="submit" disabled={busyPw}>
                    {busyPw ? "Updating…" : "Update Password"}
                  </button>
                </div>
              </form>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h3><IconShield size={14} /> Active Sessions ({sessions.length})</h3>
                <button className="btn btn-sm btn-ghost" type="button" onClick={onLogoutAll}>
                  Sign Out All
                </button>
              </div>
              <div className="row-list">
                {loadingSessions ? (
                  <div style={{ padding: 14, color: "var(--text-muted)", fontSize: 12.6 }}>Loading sessions…</div>
                ) : sessions.length ? (
                  sessions.map((s) => (
                    <div key={s.id} className="row-item">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <strong style={{ fontSize: 12.5 }}>{s.user_agent.slice(0, 48)}</strong>
                          {s.current && <span className="pill pill-green">Current</span>}
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          IP: {s.ip || "local"} · {s.remember_me ? "30d" : "24h"} · Last used{" "}
                          {s.last_used_at ? new Date(s.last_used_at).toLocaleString() : "—"}
                        </div>
                      </div>
                      {!s.current && (
                        <button className="btn btn-sm btn-ghost" type="button" onClick={() => handleRevokeSession(s.id)}>
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <div style={{ padding: 14, color: "var(--text-muted)", fontSize: 12.6 }}>No active sessions.</div>
                )}
              </div>
            </section>
          </div>

          <section className="panel" style={{ borderColor: "var(--error-border)" }}>
            <div className="panel-head">
              <h3 style={{ color: "var(--fg-red)" }}><IconTrash size={14} /> Delete Account</h3>
            </div>
            <form className="panel-body auth-form" onSubmit={handleDeleteAccount} style={{ maxWidth: 480 }}>
              <p style={{ margin: 0, fontSize: 12.6, color: "var(--text-secondary)" }}>
                Permanently removes your account, sessions, exam attempts, bookmarks, coding submissions, roadmap progress, and streaks. This action cannot be undone.
              </p>
              <div className="form-grid">
                <label className="field">
                  Current Password
                  <input type="password" value={delPw} onChange={(e) => setDelPw(e.target.value)} required />
                </label>
                <label className="field">
                  Type DELETE to confirm
                  <input type="text" placeholder="DELETE" value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} required />
                </label>
              </div>
              <div>
                <button className="btn btn-danger btn-sm" type="submit" disabled={busyDel || delConfirm !== "DELETE"}>
                  {busyDel ? "Deleting…" : "Permanently Delete Account"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
