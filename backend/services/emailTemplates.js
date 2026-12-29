const SUPPORT_EMAIL = () => process.env.SUPPORT_EMAIL || "support@codinglab.local";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapLayout({ preheader, heading, bodyHtml, warningText }) {
  const support = escapeHtml(SUPPORT_EMAIL());
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#F4F6F8;font-family:'Segoe UI',Inter,system-ui,Arial,sans-serif;color:#1F2937;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="540" cellspacing="0" cellpadding="0" style="max-width:540px;width:100%;background:#FFFFFF;border:1px solid #D8DEE6;border-top:4px solid #315FCB;border-radius:8px;overflow:hidden;">
          <tr>
            <td style="padding:20px 26px 14px;border-bottom:1px solid #E7ECF2;">
              <span style="display:inline-block;padding:4px 8px;border:1px solid #D8DEE6;border-radius:6px;background:#F4F6F8;font-family:Consolas,monospace;font-size:13px;font-weight:800;color:#315FCB;margin-right:8px;vertical-align:middle;">&lt;/&gt;</span>
              <span style="font-size:18px;font-weight:500;color:#1F2937;vertical-align:middle;letter-spacing:-0.4px;">coding<strong style="font-weight:800;color:#315FCB;">LAB</strong></span>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 26px 18px;">
              <h1 style="margin:0 0 10px;font-size:18px;font-weight:700;color:#111827;">${escapeHtml(heading)}</h1>
              ${bodyHtml}
              ${
                warningText
                  ? `<div style="margin-top:18px;padding:10px 12px;border-left:3px solid #B45309;background:#FFFBEB;border-radius:4px;font-size:12.5px;color:#78350F;line-height:1.5;"><strong>Security notice:</strong> ${escapeHtml(warningText)}</div>`
                  : ""
              }
            </td>
          </tr>
          <tr>
            <td style="padding:14px 26px;background:#F8FAFC;border-top:1px solid #E7ECF2;font-size:11.5px;color:#64748B;line-height:1.5;">
              © codingLAB — Learn. Practice. Compile. Master.<br/>
              Need help? Contact <a href="mailto:${support}" style="color:#315FCB;text-decoration:none;">${support}</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function otpBox(code, expiryMinutes) {
  return `<div style="margin:18px 0;padding:16px;background:#F4F6F8;border:1px solid #D8DEE6;border-radius:6px;text-align:center;">
    <div style="font-family:Consolas,'Cascadia Code',monospace;font-size:28px;font-weight:800;letter-spacing:8px;color:#111827;">${escapeHtml(code)}</div>
    <div style="margin-top:6px;font-size:12px;color:#64748B;">This one-time code expires in <strong>${expiryMinutes} minutes</strong>.</div>
  </div>`;
}

function accountVerificationEmail({ name, code, expiryMinutes }) {
  const safeName = escapeHtml(name || "Developer");
  return {
    subject: "Verify your codingLAB email address",
    text: `Hi ${name || "Developer"},\n\nYour codingLAB email verification code is: ${code}\nIt expires in ${expiryMinutes} minutes.\n\nIf you did not create an account, ignore this email.\nSupport: ${SUPPORT_EMAIL()}`,
    html: wrapLayout({
      preheader: `Your codingLAB verification code expires in ${expiryMinutes} minutes.`,
      heading: "Verify your email address",
      bodyHtml: `<p style="margin:0;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:8px 0 0;font-size:14px;color:#334155;line-height:1.6;">Welcome to codingLAB. Enter the 6-digit code below to activate your account and unlock coding submissions, CBT mock exams, bookmarks, and progress tracking.</p>
        ${otpBox(code, expiryMinutes)}`,
      warningText: "Never share this verification code with anyone. codingLAB will never ask for your password or OTP by chat or phone.",
    }),
  };
}

function loginOtpEmail({ name, code, expiryMinutes, ip }) {
  const safeName = escapeHtml(name || "Developer");
  return {
    subject: "Your codingLAB sign-in code",
    text: `Hi ${name || "Developer"},\n\nYour one-time codingLAB sign-in code is: ${code}\nExpires in ${expiryMinutes} minutes.\nRequest IP: ${ip || "unknown"}\n\nIf you did not request this, change your password or contact ${SUPPORT_EMAIL()}.`,
    html: wrapLayout({
      preheader: `One-time sign-in code for codingLAB (valid ${expiryMinutes} min).`,
      heading: "Sign in with Email OTP",
      bodyHtml: `<p style="margin:0;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:8px 0 0;font-size:14px;color:#334155;line-height:1.6;">Use this one-time code to sign in to your codingLAB workspace${ip ? ` (requested from <code>${escapeHtml(ip)}</code>)` : ""}.</p>
        ${otpBox(code, expiryMinutes)}`,
      warningText: "If you did not attempt to sign in, ignore this email and review your active sessions in Security Settings.",
    }),
  };
}

function passwordResetOtpEmail({ name, code, expiryMinutes }) {
  const safeName = escapeHtml(name || "Developer");
  return {
    subject: "Reset your codingLAB password",
    text: `Hi ${name || "Developer"},\n\nWe received a password reset request. Your 6-digit reset OTP is: ${code}\nExpires in ${expiryMinutes} minutes.\n\nIf you didn't request this, you can safely ignore this email.`,
    html: wrapLayout({
      preheader: `Password reset OTP for codingLAB (valid ${expiryMinutes} min).`,
      heading: "Password reset request",
      bodyHtml: `<p style="margin:0;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:8px 0 0;font-size:14px;color:#334155;line-height:1.6;">Enter this 6-digit verification code on the Forgot Password page to create a new password for your codingLAB account.</p>
        ${otpBox(code, expiryMinutes)}`,
      warningText: "If you did not request a password reset, ignore this email — your password has not changed.",
    }),
  };
}

function passwordResetConfirmationEmail({ name, timestamp }) {
  const safeName = escapeHtml(name || "Developer");
  return {
    subject: "Your codingLAB password was changed",
    text: `Hi ${name || "Developer"},\n\nYour codingLAB password was successfully changed on ${timestamp}. All previous sessions have been revoked.\n\nIf this wasn't you, contact ${SUPPORT_EMAIL()} immediately.`,
    html: wrapLayout({
      preheader: "Confirmation that your codingLAB password was updated.",
      heading: "Password updated successfully",
      bodyHtml: `<p style="margin:0;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:8px 0 0;font-size:14px;color:#334155;line-height:1.6;">Your codingLAB account password was updated on <strong>${escapeHtml(timestamp)}</strong>. For your protection, all other active sessions have been signed out.</p>`,
      warningText: `If you did not make this change, contact ${SUPPORT_EMAIL()} immediately.`,
    }),
  };
}

function newLoginAlertEmail({ name, method, ip, userAgent, timestamp }) {
  const safeName = escapeHtml(name || "Developer");
  return {
    subject: "New sign-in to your codingLAB account",
    text: `Hi ${name || "Developer"},\n\nNew sign-in detected:\nMethod: ${method}\nTime: ${timestamp}\nIP: ${ip || "unknown"}\nDevice: ${userAgent || "unknown"}\n\nIf this wasn't you, open Security Settings and revoke sessions immediately.`,
    html: wrapLayout({
      preheader: `New sign-in via ${method}`,
      heading: "New sign-in detected",
      bodyHtml: `<p style="margin:0;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:8px 0 12px;font-size:14px;color:#334155;line-height:1.6;">Your codingLAB account was just signed in:</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="6" style="background:#F8FAFC;border:1px solid #D8DEE6;border-radius:6px;font-size:12.5px;">
          <tr><td style="color:#64748B;width:90px;">Method</td><td><strong>${escapeHtml(method)}</strong></td></tr>
          <tr><td style="color:#64748B;">Time</td><td>${escapeHtml(timestamp)}</td></tr>
          <tr><td style="color:#64748B;">IP</td><td><code>${escapeHtml(ip || "unknown")}</code></td></tr>
          <tr><td style="color:#64748B;">Device</td><td>${escapeHtml(userAgent || "unknown")}</td></tr>
        </table>`,
      warningText: "If this wasn't you, reset your password and revoke active sessions from Security Settings.",
    }),
  };
}

function securityNotificationEmail({ name, title, detail, code, expiryMinutes }) {
  const safeName = escapeHtml(name || "Developer");
  return {
    subject: `codingLAB Security: ${title}`,
    text: `Hi ${name || "Developer"},\n\n${detail}${code ? `\nVerification code: ${code} (expires in ${expiryMinutes} minutes).` : ""}\n\nContact ${SUPPORT_EMAIL()} if you did not initiate this action.`,
    html: wrapLayout({
      preheader: title,
      heading: title,
      bodyHtml: `<p style="margin:0;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:8px 0 0;font-size:14px;color:#334155;line-height:1.6;">${escapeHtml(detail)}</p>
        ${code ? otpBox(code, expiryMinutes) : ""}`,
      warningText: `If you did not perform this action, contact ${SUPPORT_EMAIL()} immediately.`,
    }),
  };
}

module.exports = {
  accountVerificationEmail,
  loginOtpEmail,
  passwordResetOtpEmail,
  passwordResetConfirmationEmail,
  newLoginAlertEmail,
  securityNotificationEmail,
};
