import React, { useEffect, useState } from "react";
import { apiFetch } from "../../api/client";
import { AuthShell, OtpDigitInput, PasswordField, SmtpNotice } from "./AuthHelpers";
import { IconAlertCircle, IconLock, IconMail } from "../Icons";

export default function LoginView({
  theme,
  onToggleTheme,
  smtpConfigured,
  prefillEmail = "",
  onBackExplore,
  onGoRegister,
  onGoForgot,
  onGoVerifyEmail,
  onAuthSuccess,
}) {
  const [method, setMethod] = useState("password"); // "password" | "otp"
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [expirySec, setExpirySec] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (expirySec <= 0 && cooldownSec <= 0) return undefined;
    const id = setInterval(() => {
      setExpirySec((s) => Math.max(0, s - 1));
      setCooldownSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [expirySec > 0, cooldownSec > 0]);

  const fmtTimer = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, rememberMe }),
      });
      onAuthSuccess(res);
    } catch (err) {
      if (err.code === "EMAIL_UNVERIFIED") {
        setError("Your email is not verified yet. Redirecting to verification…");
        setTimeout(() => onGoVerifyEmail(err.data?.email || email), 700);
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/request-login-otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setOtpSent(true);
      setOtp("");
      setExpirySec((res.otp_expiry_minutes || 5) * 60);
      setCooldownSec(res.cooldown_seconds || 60);
      setInfo(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError("Enter the complete 6-digit code.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/verify-login-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp, rememberMe }),
      });
      onAuthSuccess(res);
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
      title="Sign in to codingLAB"
      subtitle="Access your progress, bookmarks, CBT history, and coding submissions."
      onBackExplore={onBackExplore}
      footer={
        <>
          New to codingLAB?{" "}
          <button type="button" className="link-btn" onClick={onGoRegister}>
            Create an account
          </button>
        </>
      }
    >
      <div className="auth-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={method === "password"}
          className={`auth-tab ${method === "password" ? "active" : ""}`}
          onClick={() => { setMethod("password"); setError(""); setInfo(""); }}
        >
          <IconLock size={13} /> Password
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={method === "otp"}
          className={`auth-tab ${method === "otp" ? "active" : ""}`}
          onClick={() => { setMethod("otp"); setError(""); setInfo(""); }}
        >
          <IconMail size={13} /> Email OTP
        </button>
      </div>

      {method === "otp" && <SmtpNotice smtpConfigured={smtpConfigured} />}

      {error && (
        <div className="auth-banner err" role="alert">
          <IconAlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}
      {info && <div className="auth-banner ok">{info}</div>}

      {method === "password" ? (
        <form onSubmit={handlePasswordSubmit} className="auth-form">
          <label className="field" htmlFor="login-email">
            Email Address
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <PasswordField
            id="login-password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            show={showPw}
            onToggleShow={() => setShowPw((s) => !s)}
          />
          <div className="auth-row-between">
            <label className="check-label">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              Remember me (30 days)
            </label>
            <button type="button" className="link-btn" onClick={() => onGoForgot(email)}>
              Forgot password?
            </button>
          </div>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: "100%" }}>
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>
      ) : !otpSent ? (
        <form onSubmit={handleRequestOtp} className="auth-form">
          <label className="field" htmlFor="otp-email">
            Registered Email Address
            <input
              id="otp-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="check-label">
            <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
            Keep me signed in (30 days)
          </label>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: "100%" }}>
            {loading ? "Sending code…" : "Send OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="auth-form">
          <div style={{ fontSize: 12.6, color: "var(--text-secondary)" }}>
            Enter the 6-digit code sent to <strong>{email}</strong>.
          </div>
          <OtpDigitInput value={otp} onChange={setOtp} disabled={loading} />
          <div className="auth-row-between" style={{ fontSize: 12 }}>
            <span className="mono" style={{ color: expirySec > 0 ? "var(--text-secondary)" : "var(--fg-red)" }}>
              {expirySec > 0 ? `Expires in ${fmtTimer(expirySec)}` : "Code expired"}
            </span>
            <button
              type="button"
              className="link-btn"
              disabled={cooldownSec > 0 || loading}
              onClick={handleRequestOtp}
            >
              {cooldownSec > 0 ? `Resend in ${cooldownSec}s` : "Resend OTP"}
            </button>
          </div>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading || otp.length !== 6} style={{ width: "100%" }}>
            {loading ? "Verifying…" : "Verify & Sign In"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOtpSent(false)}>
            Change Email
          </button>
        </form>
      )}
    </AuthShell>
  );
}
