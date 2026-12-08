// Small in-memory limiter for login and register. It counts only FAILED attempts
// (wrong password, duplicate email, bad input), so normal use is never blocked.
// With countAll every request counts. One server instance only (see README).
function rateLimit({ windowMs = 15 * 60000, maxFailures = 15, keyOf = (req) => req.ip, countAll = false } = {}) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    const key = keyOf(req);
    const now = Date.now();
    let h = hits.get(key);
    if (!h || h.reset < now) {
      h = { count: 0, reset: now + windowMs };
      hits.set(key, h);
    }
    if (h.count >= maxFailures) {
      res.set('Retry-After', String(Math.ceil((h.reset - now) / 1000)));
      return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    }
    if (countAll) h.count++;
    else
      res.on('finish', () => {
        if (res.statusCode >= 400 && res.statusCode !== 429) h.count++;
      });
    next();
  };
}

module.exports = { rateLimit };
