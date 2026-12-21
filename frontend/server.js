const express = require('express');
const axios = require('axios');
const path = require('path');
const { mapBackendResponse, mapBackendError } = require('./backend-errors');
const { mapRequestError } = require('./request-errors');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const FLASK_URL = process.env.FLASK_URL || 'http://127.0.0.1:5000';

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Container liveness endpoint; intentionally does not depend on the backend.
app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'starter-frontend' });
});

// Basic single-process abuse guard. Use a shared store (for example Redis)
// before running multiple frontend replicas or relying on this as a security boundary.
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 10;
const submitRequests = new Map();

function limitSubmissions(req, res, next) {
  const now = Date.now();
  const key = req.ip;
  const recent = (submitRequests.get(key) || []).filter((timestamp) => now - timestamp < RATE_WINDOW_MS);

  if (recent.length >= RATE_LIMIT) {
    res.set('Retry-After', String(Math.ceil((RATE_WINDOW_MS - (now - recent[0])) / 1000)));
    return res.status(429).json({ error: 'Too many submissions. Please try again later.' });
  }

  recent.push(now);
  submitRequests.set(key, recent);

  // Opportunistically remove expired entries to keep the map bounded over time.
  for (const [ip, timestamps] of submitRequests) {
    if (timestamps.every((timestamp) => now - timestamp >= RATE_WINDOW_MS)) {
      submitRequests.delete(ip);
    }
  }

  return next();
}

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

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Frontend server listening on port ${PORT}`);
});
