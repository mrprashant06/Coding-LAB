/* Sliding-window in-memory rate limiter for auth and code execution endpoints. */
function createRateLimiter({ windowMs = 60_000, max = 30, message = null, keyFn = null } = {}) {
  const hits = new Map();
  return function rateLimit(req, res, next) {
    // Allow disabling only strict rate-limiting inside automated unit tests via explicit header? No — tests use separate rate limiter or high test limit only when needed.
    const key = keyFn ? keyFn(req) : `${req.ip || "local"}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const list = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= max) {
      const oldest = list[0];
      const retrySec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      res.set("Retry-After", String(retrySec));
      return res.status(429).json({
        error: message || `Rate limit exceeded (${max} requests per ${Math.round(windowMs / 1000)}s). Please wait ${retrySec}s.`,
        retry_after_seconds: retrySec,
      });
    }
    list.push(now);
    hits.set(key, list);
    // Occasional pruning to avoid unbounded memory growth
    if (hits.size > 5000) {
      for (const [k, vals] of hits) {
        if (!vals.some((ts) => now - ts < windowMs)) hits.delete(k);
      }
    }
    return next();
  };
}

module.exports = { createRateLimiter };
