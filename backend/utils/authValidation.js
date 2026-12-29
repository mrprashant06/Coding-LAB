const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s\-()]{6,22}$/;
const ALLOWED_LANGUAGES = ["Java", "JavaScript", "TypeScript", "SQL", "Mixed"];

function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return email.length >= 5 && email.length <= 254 && EMAIL_RE.test(email);
}

function validatePasswordStrength(password) {
  const pw = String(password || "");
  const errors = [];
  if (pw.length < 8) errors.push("at least 8 characters");
  if (pw.length > 128) errors.push("no more than 128 characters");
  if (!/[a-z]/.test(pw)) errors.push("one lowercase letter");
  if (!/[A-Z]/.test(pw)) errors.push("one uppercase letter");
  if (!/\d/.test(pw)) errors.push("one number");
  if (!/[^A-Za-z0-9]/.test(pw)) errors.push("one special character");

  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  return {
    valid: errors.length === 0,
    score: Math.min(4, score),
    errors,
    message: errors.length ? `Password must contain ${errors.join(", ")}.` : "",
  };
}

function sanitizeText(raw, maxLen = 200) {
  return String(raw || "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, maxLen);
}

function validatePhone(raw) {
  const phone = sanitizeText(raw, 24);
  if (!phone) return { valid: true, value: "" };
  return { valid: PHONE_RE.test(phone), value: phone };
}

function isValidOtpFormat(raw) {
  return /^\d{6}$/.test(String(raw || "").trim());
}

module.exports = {
  ALLOWED_LANGUAGES,
  normalizeEmail,
  isValidEmail,
  validatePasswordStrength,
  sanitizeText,
  validatePhone,
  isValidOtpFormat,
};
