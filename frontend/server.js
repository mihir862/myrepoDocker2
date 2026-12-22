const express = require('express');
const axios = require('axios');
const path = require('path');
const { mapBackendResponse, mapBackendError } = require('./backend-errors');
const { mapRequestError } = require('./request-errors');
const { createRateLimiter } = require('./rate-limiter');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const FLASK_URL = process.env.FLASK_URL || 'http://127.0.0.1:5000';

app.disable('x-powered-by');

// Baseline policy for the current same-origin frontend. Revisit deliberately
// if future features require external scripts, styles, fonts, frames or APIs.
app.use((_req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Container liveness endpoint; intentionally does not depend on the backend.
app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'starter-frontend' });
});

// Process-local guard with a hard cap on tracked client keys. Multi-replica
// deployments still require a shared limiter or trusted gateway enforcement.
const limitSubmissions = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 10,
  maxTrackedClients: 10000
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/api/submit', limitSubmissions, async (req, res) => {
  try {
    const response = await axios.post(`${FLASK_URL}/submit`, req.body, { timeout: 5000 });
    const mapped = mapBackendResponse(response);
    res.status(mapped.status).json(mapped.body);
  } catch (error) {
    const mapped = mapBackendError(error);
    res.status(mapped.status).json(mapped.body);
  }
});

// Keep parser failures predictable and avoid exposing framework error details.
app.use((error, _req, res, _next) => {
  const mapped = mapRequestError(error);
  res.status(mapped.status).json(mapped.body);
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Frontend server listening on port ${PORT}`);
  });
}

module.exports = app;
