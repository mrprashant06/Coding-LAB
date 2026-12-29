import React, { useState } from "react";
import { apiFetch } from "../../api/client";
import { AuthShell, PasswordField, PasswordStrengthMeter, SmtpNotice, checkPasswordRules } from "./AuthHelpers";
import { IconAlertCircle } from "../Icons";

export default function RegisterView({
  theme,
  onToggleTheme,
  smtpConfigured,
  onBackExplore,
  onGoLogin,
  onRegistered,
}) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    preferredLanguage: "Java",
    learningGoal: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const pwRules = checkPasswordRules(form.password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.name.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!pwRules.valid) {
      setError("Please satisfy all password strength requirements.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(form),
      });
      onRegistered({
        email: res.email || form.email.trim().toLowerCase(),
        expiryMinutes: res.otp_expiry_minutes || 5,
        cooldownSeconds: res.cooldown_seconds || 60,
        message: res.message,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      theme={theme}
      onToggleTheme={onToggleTheme}
      title="Create your codingLAB account"
      subtitle="Verify your email to save progress, code submissions, bookmarks, and mock exam history."
      onBackExplore={onBackExplore}
      footer={
        <>
          Already have an account?{" "}
          <button type="button" className="link-btn" onClick={onGoLogin}>
            Sign in
          </button>
        </>
      }
    >
      <SmtpNotice smtpConfigured={smtpConfigured} />

      {error && (
        <div className="auth-banner err" role="alert">
          <IconAlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="auth-form">
        <label className="field" htmlFor="reg-name">
          Full Name *
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </label>

        <label className="field" htmlFor="reg-email">
          Email Address *
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
        </label>

        <PasswordField
          id="reg-password"
          label="Password *"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          show={showPw}
          onToggleShow={() => setShowPw((s) => !s)}
          autoComplete="new-password"
          placeholder="Strong password"
        />
        <PasswordStrengthMeter password={form.password} />

        <PasswordField
          id="reg-confirm"
          label="Confirm Password *"
          value={form.confirmPassword}
          onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
          show={showPw}
          onToggleShow={() => setShowPw((s) => !s)}
          autoComplete="new-password"
          placeholder="Re-enter password"
        />

        <div className="form-grid">
          <label className="field" htmlFor="reg-phone">
            Phone (optional)
            <input
              id="reg-phone"
              type="text"
              placeholder="+91 98765 43210"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="field" htmlFor="reg-lang">
            Preferred Language
            <select
              id="reg-lang"
              value={form.preferredLanguage}
              onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
            >
              {["Java", "JavaScript", "TypeScript", "SQL", "Mixed"].map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="field" htmlFor="reg-goal">
          Learning Goal (optional)
          <input
            id="reg-goal"
            type="text"
            placeholder="e.g. Crack Infosys DSE & master SQL CTEs"
            value={form.learningGoal}
            onChange={(e) => setForm({ ...form, learningGoal: e.target.value })}
          />
        </label>

        <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: "100%" }}>
          {loading ? "Creating account…" : "Create Account & Send OTP"}
        </button>
      </form>
    </AuthShell>
  );
}
