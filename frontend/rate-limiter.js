function createRateLimiter({ windowMs = 60_000, limit = 10, maxTrackedClients = 10_000, now = () => Date.now() } = {}) {
  if (!Number.isFinite(windowMs) || windowMs <= 0 ||
      !Number.isInteger(limit) || limit <= 0 ||
      !Number.isInteger(maxTrackedClients) || maxTrackedClients <= 0 ||
      typeof now !== 'function') {
    throw new TypeError('Invalid rate limiter configuration');
  }

  const requestsByClient = new Map();

  function removeExpiredClients(currentTime) {
    for (const [clientKey, timestamps] of requestsByClient) {
      const active = timestamps.filter((timestamp) => currentTime - timestamp < windowMs);
      if (active.length === 0) {
        requestsByClient.delete(clientKey);
      } else if (active.length !== timestamps.length) {
        requestsByClient.set(clientKey, active);
      }
    }
  }

  return function rateLimitMiddleware(req, res, next) {
    const currentTime = now();
    const clientKey = req.ip || req.socket?.remoteAddress || 'unknown';
    const existing = requestsByClient.get(clientKey);
    const recent = (existing || []).filter((timestamp) => currentTime - timestamp < windowMs);

    if (recent.length >= limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((windowMs - (currentTime - recent[0])) / 1000))));
      return res.status(429).json({ error: 'Too many submissions. Please try again later.' });
    }

    if (!existing && requestsByClient.size >= maxTrackedClients) {
      removeExpiredClients(currentTime);
      if (requestsByClient.size >= maxTrackedClients) {
        return res.status(503).json({ error: 'Submission service is temporarily busy. Please try again later.' });
      }
    }

    recent.push(currentTime);
    requestsByClient.set(clientKey, recent);
    return next();
  };
}

module.exports = { createRateLimiter };
