import React, { useEffect, useState } from "react";
import { apiFetch } from "../../api/client";
import { AuthShell, OtpDigitInput, PasswordField, PasswordStrengthMeter, SmtpNotice, checkPasswordRules } from "./AuthHelpers";
import { IconAlertCircle, IconCheckCircle } from "../Icons";

export function ForgotPasswordView({
  theme,
  onToggleTheme,
  smtpConfigured,
  prefillEmail = "",
  onBackExplore,
  onGoLogin,
  onResetTokenReady,
}) {
  const [step, setStep] = useState("request"); // "request" | "verify"
  const [email, setEmail] = useState(prefillEmail);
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

  const handleRequest = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setStep("verify");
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
      setError("Enter the 6-digit recovery code.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/verify-reset-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      });
      onResetTokenReady({ email, resetToken: res.reset_token });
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
      title={step === "request" ? "Forgot password?" : "Enter recovery code"}
      subtitle={
        step === "request"
          ? "Enter your account email and we will send a 6-digit recovery code if an account exists."
          : `Enter the 6-digit code sent to ${email} to proceed to password reset.`
      }
      onBackExplore={onBackExplore}
      footer={
        <>
          Remembered your password?{" "}
          <button type="button" className="link-btn" onClick={onGoLogin}>
            Sign In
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
      {info && <div className="auth-banner ok">{info}</div>}

      {step === "request" ? (
        <form onSubmit={handleRequest} className="auth-form">
          <label className="field" htmlFor="forgot-email">
            Account Email Address
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: "100%" }}>
            {loading ? "Sending code…" : "Send Recovery OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="auth-form">
          <OtpDigitInput value={otp} onChange={setOtp} disabled={loading} />
          <div className="auth-row-between" style={{ fontSize: 12 }}>
            <span className="mono" style={{ color: expirySec > 0 ? "var(--text-secondary)" : "var(--fg-red)" }}>
              {expirySec > 0 ? `Expires in ${fmtTimer(expirySec)}` : "Code expired"}
            </span>
            <button type="button" className="link-btn" disabled={cooldownSec > 0 || loading} onClick={handleRequest}>
              {cooldownSec > 0 ? `Resend in ${cooldownSec}s` : "Resend OTP"}
            </button>
          </div>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading || otp.length !== 6} style={{ width: "100%" }}>
            {loading ? "Verifying…" : "Verify Code"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep("request")}>
            Use a different email
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordView({
  theme,
  onToggleTheme,
  email,
  resetToken,
  onBackExplore,
  onGoLogin,
  onGoForgot,
  onResetComplete,
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const rules = checkPasswordRules(newPassword);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!resetToken) {
      setError("Recovery session expired. Please request a new reset code.");
      return;
    }
    if (!rules.valid) {
      setError("Please satisfy all password strength requirements.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ resetToken, newPassword, confirmPassword }),
      });
      setDone(true);
      onResetComplete();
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
      title={done ? "Password reset successful" : "Create a new password"}
      subtitle={done ? "All previous sessions were signed out for your protection." : `Updating password for ${email || "your account"}.`}
      onBackExplore={onBackExplore}
      footer={
        <button type="button" className="link-btn" onClick={onGoLogin}>
          Return to Sign In
        </button>
      }
    >
      {done ? (
        <div className="auth-form" style={{ alignItems: "center", textAlign: "center" }}>
          <IconCheckCircle size={36} style={{ color: "var(--success)" }} />
          <p style={{ margin: 0, fontSize: 13.2, color: "var(--text-secondary)" }}>
            Your password has been updated. Sign in now with your new password.
          </p>
          <button className="btn btn-primary btn-lg" type="button" style={{ width: "100%" }} onClick={onGoLogin}>
            Sign In
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="auth-form">
          {error && (
            <div className="auth-banner err" role="alert">
              <IconAlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}
          <PasswordField
            id="reset-new-pw"
            label="New Password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            show={showPw}
            onToggleShow={() => setShowPw((s) => !s)}
            autoComplete="new-password"
            placeholder="New strong password"
          />
          <PasswordStrengthMeter password={newPassword} />
          <PasswordField
            id="reset-confirm-pw"
            label="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            show={showPw}
            onToggleShow={() => setShowPw((s) => !s)}
            autoComplete="new-password"
            placeholder="Re-enter new password"
          />
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: "100%" }}>
            {loading ? "Updating password…" : "Update Password"}
          </button>
          {!resetToken && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onGoForgot(email)}>
              Request a New Reset Code
            </button>
          )}
        </form>
      )}
    </AuthShell>
  );
}
