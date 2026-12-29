import React, { useEffect, useState } from "react";
import { apiFetch } from "../../api/client";
import { AuthShell, OtpDigitInput, SmtpNotice } from "./AuthHelpers";
import { IconAlertCircle, IconMail } from "../Icons";

export default function VerifyOtpView({
  theme,
  onToggleTheme,
  smtpConfigured,
  email,
  initialExpiryMinutes = 5,
  initialCooldownSeconds = 60,
  initialMessage = "",
  onBackExplore,
  onGoLogin,
  onVerified,
}) {
  const [otp, setOtp] = useState("");
  const [expirySec, setExpirySec] = useState(initialExpiryMinutes * 60);
  const [cooldownSec, setCooldownSec] = useState(initialCooldownSeconds);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(initialMessage);

  useEffect(() => {
    if (expirySec <= 0 && cooldownSec <= 0) return undefined;
    const id = setInterval(() => {
      setExpirySec((s) => Math.max(0, s - 1));
      setCooldownSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [expirySec > 0, cooldownSec > 0]);

  const fmtTimer = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const handleVerify = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError("Please enter all 6 digits.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      });
      onVerified(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email, purpose: "verify_email" }),
      });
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

  return (
    <AuthShell
      theme={theme}
      onToggleTheme={onToggleTheme}
      title="Verify your email"
      subtitle={`We sent a 6-digit verification code to ${email || "your email address"}.`}
      onBackExplore={onBackExplore}
      footer={
        <>
          Back to{" "}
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

      <form onSubmit={handleVerify} className="auth-form">
        <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.6, color: "var(--text-secondary)" }}>
          <IconMail size={15} />
          <span>Enter the 6-digit OTP to activate your account</span>
        </div>
        <OtpDigitInput value={otp} onChange={setOtp} disabled={loading} />
        <div className="auth-row-between" style={{ fontSize: 12 }}>
          <span className="mono" style={{ color: expirySec > 0 ? "var(--text-secondary)" : "var(--fg-red)" }}>
            {expirySec > 0 ? `Expires in ${fmtTimer(expirySec)}` : "Code expired"}
          </span>
          <button type="button" className="link-btn" disabled={cooldownSec > 0 || loading} onClick={handleResend}>
            {cooldownSec > 0 ? `Resend in ${cooldownSec}s` : "Resend OTP"}
          </button>
        </div>
        <button className="btn btn-primary btn-lg" type="submit" disabled={loading || otp.length !== 6} style={{ width: "100%" }}>
          {loading ? "Verifying…" : "Verify & Activate Account"}
        </button>
      </form>
    </AuthShell>
  );
}
