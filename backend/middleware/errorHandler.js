function notFoundHandler(req, res, next) {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: `REST endpoint not found: ${req.method} ${req.originalUrl}` });
  }
  return next();
}

function errorHandler(err, req, res, _next) {
  if (err.name === "ValidationError") {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: details.join(" ") });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ error: `Invalid ID format for field '${err.path}'.` });
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: "Duplicate resource conflict." });
  }
  const status = err.status || 500;
  console.error("[API Error]", req.method, req.originalUrl, err.message);
  return res.status(status).json({ error: err.message || "Internal server error." });
}

module.exports = { notFoundHandler, errorHandler };
