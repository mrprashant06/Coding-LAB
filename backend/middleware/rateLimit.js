/* Simple sliding-window in-memory rate limiter for code execution endpoints. */
function createRateLimiter({ windowMs = 60_000, max = 30 } = {}) {
  const hits = new Map();
  return function rateLimit(req, res, next) {
    const key = req.ip || "local";
    const now = Date.now();
    const list = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= max) {
      return res.status(429).json({
        error: `Rate limit exceeded (${max} executions per minute). Please wait a few seconds.`,
      });
    }
    list.push(now);
    hits.set(key, list);
    return next();
  };
}

module.exports = { createRateLimiter };
