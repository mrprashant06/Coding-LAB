import React, { useEffect, useRef } from "react";
import { IconAlertCircle, IconArrowLeft, IconCheckCircle, IconEye, IconEyeOff, IconMoon, IconSun } from "../Icons";

export function checkPasswordRules(password) {
  const pw = String(password || "");
  const rules = [
    { key: "len", label: "At least 8 characters", ok: pw.length >= 8 },
    { key: "lower", label: "One lowercase letter", ok: /[a-z]/.test(pw) },
    { key: "upper", label: "One uppercase letter", ok: /[A-Z]/.test(pw) },
    { key: "num", label: "One number", ok: /\d/.test(pw) },
    { key: "spec", label: "One special character", ok: /[^A-Za-z0-9]/.test(pw) },
  ];
  const passed = rules.filter((r) => r.ok).length;
  const label = passed <= 2 ? "Weak" : passed === 3 ? "Fair" : passed === 4 ? "Good" : "Strong";
  const color = passed <= 2 ? "var(--error)" : passed <= 3 ? "var(--warning)" : "var(--success)";
  return { rules, passed, valid: passed === rules.length, label, color };
}

export function PasswordField({ id, label, value, onChange, show, onToggleShow, placeholder = "Enter password", autoComplete = "current-password", required = true }) {
  return (
    <label className="field" htmlFor={id}>
      {label}
      <div className="pw-input-wrap">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
        />
        <button
          type="button"
          className="pw-toggle"
          onClick={onToggleShow}
          aria-label={show ? "Hide password" : "Show password"}
          title={show ? "Hide password" : "Show password"}
        >
          {show ? <IconEyeOff size={15} /> : <IconEye size={15} />}
        </button>
      </div>
    </label>
  );
}

export function PasswordStrengthMeter({ password }) {
  if (!password) return null;
  const { rules, passed, label, color } = checkPasswordRules(password);
  return (
    <div className="pw-strength">
      <div className="pw-strength-head">
        <span>Strength</span>
        <strong style={{ color }}>{label}</strong>
      </div>
      <div className="pw-bars">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="pw-bar" style={{ background: n <= passed ? color : "var(--border)" }} />
        ))}
      </div>
      <ul className="pw-rules">
        {rules.map((r) => (
          <li key={r.key} className={r.ok ? "ok" : ""}>
            {r.ok ? <IconCheckCircle size={12} /> : <IconAlertCircle size={12} />}
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OtpDigitInput({ value, onChange, disabled = false }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const setDigitAt = (idx, char) => {
    const clean = char.replace(/\D/g, "");
    const next = [...digits];
    if (!clean) {
      next[idx] = "";
      onChange(next.join(""));
      return;
    }
    for (let k = 0; k < clean.length && idx + k < 6; k++) {
      next[idx + k] = clean[k];
    }
    onChange(next.join(""));
    const focusIdx = Math.min(5, idx + clean.length);
    refs.current[focusIdx]?.focus();
  };

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  return (
    <div className="otp-grid" role="group" aria-label="6-digit verification code">
      {digits.map((d, idx) => (
        <input
          key={idx}
          ref={(el) => { refs.current[idx] = el; }}
          className="otp-box"
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          maxLength={6}
          value={d}
          disabled={disabled}
          aria-label={`Digit ${idx + 1}`}
          onChange={(e) => setDigitAt(idx, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[idx] && idx > 0) {
              refs.current[idx - 1]?.focus();
            } else if (e.key === "ArrowLeft" && idx > 0) {
              refs.current[idx - 1]?.focus();
            } else if (e.key === "ArrowRight" && idx < 5) {
              refs.current[idx + 1]?.focus();
            }
          }}
        />
      ))}
    </div>
  );
}

export function SmtpNotice({ smtpConfigured }) {
  if (smtpConfigured !== false) return null;
  return (
    <div className="auth-banner warn">
      <IconAlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
      <div>
        <strong>Email (SMTP) not configured yet.</strong> Set <code>SMTP_HOST</code>, <code>SMTP_USER</code>, and{" "}
        <code>SMTP_PASS</code> in <code>backend/.env</code> (e.g. Mailtrap sandbox) to send OTP &amp; password reset emails.
      </div>
    </div>
  );
}

export function AuthShell({ theme, onToggleTheme, title, subtitle, onBackExplore, footer, children }) {
  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <button className="btn btn-ghost btn-sm" type="button" onClick={onBackExplore}>
          <IconArrowLeft size={13} /> Back to codingLAB
        </button>
        <button
          className="icon-btn"
          type="button"
          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          onClick={onToggleTheme}
        >
          {theme === "dark" ? <IconSun size={15} /> : <IconMoon size={15} />}
        </button>
      </div>

      <div className="auth-card">
        <div className="auth-brand">
          <img
            src={theme === "dark" ? "/logo-dark.svg" : "/logo-light.svg"}
            alt="codingLAB"
            style={{ height: 32, width: "auto" }}
          />
        </div>
        <h1 className="auth-title">{title}</h1>
        {subtitle && <p className="auth-sub">{subtitle}</p>}
        {children}
        {footer && <div className="auth-footer">{footer}</div>}
      </div>

      <div className="auth-copy">© codingLAB · Learn. Practice. Compile. Master.</div>
    </div>
  );
}
