const nodemailer = require("nodemailer");

let customTransport = null; // used strictly for automated test injection
let cachedTransporter = null;

function isSmtpConfigured() {
  if (customTransport) return true;
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function setEmailTransport(transport) {
  customTransport = transport;
}

function getTransporter() {
  if (customTransport) return customTransport;
  if (!isSmtpConfigured()) {
    const err = new Error(
      "Email service is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM_EMAIL in backend/.env (e.g. Mailtrap sandbox for local development)."
    );
    err.status = 503;
    throw err;
  }
  if (!cachedTransporter) {
    const port = parseInt(process.env.SMTP_PORT || "587", 10) || 587;
    const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return cachedTransporter;
}

function buildFromHeader() {
  const name = process.env.SMTP_FROM_NAME || "codingLAB";
  const email = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || "no-reply@codinglab.local";
  return `"${name.replace(/"/g, "")}" <${email}>`;
}

/**
 * Sends email via configured SMTP provider.
 * Never logs OTPs, reset tokens, passwords, or credentials.
 */
async function sendEmail({ to, subject, text, html }) {
  const transporter = getTransporter();
  try {
    return await transporter.sendMail({
      from: buildFromHeader(),
      to,
      subject,
      text,
      html,
    });
  } catch (err) {
    console.error("[Email Service] Failed to send email:", err.message);
    const wrapped = new Error("Unable to send email right now. Please verify SMTP settings and try again.");
    wrapped.status = 502;
    throw wrapped;
  }
}

module.exports = { isSmtpConfigured, setEmailTransport, sendEmail };
