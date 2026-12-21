const test = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter } = require('./rate-limiter');

function invokeRequest(middleware, request) {
  const result = { status: 200, headers: {}, body: null, continued: false };
  const res = {
    set(name, value) { result.headers[name] = value; return this; },
    status(code) { result.status = code; return this; },
    json(body) { result.body = body; return this; }
  };
  middleware(request, res, () => { result.continued = true; });
  return result;
}

function invoke(middleware, ip) {
  const result = { status: 200, headers: {}, body: null, continued: false };
  const res = {
    set(name, value) { result.headers[name] = value; return this; },
    status(code) { result.status = code; return this; },
    json(body) { result.body = body; return this; }
  };
  middleware({ ip }, res, () => { result.continued = true; });
  return result;
}

test('allows requests below the per-client limit', () => {
  let now = 1000;
  const limiter = createRateLimiter({ windowMs: 60_000, limit: 2, maxTrackedClients: 10, now: () => now });
  assert.equal(invoke(limiter, 'client-a').continued, true);
  now += 1;
  assert.equal(invoke(limiter, 'client-a').continued, true);
});

test('returns 429 and Retry-After after the client limit is reached', () => {
  let now = 1000;
  const limiter = createRateLimiter({ windowMs: 10_000, limit: 1, maxTrackedClients: 10, now: () => now });
  invoke(limiter, 'client-a');
  now += 1000;
  const result = invoke(limiter, 'client-a');
  assert.equal(result.status, 429);
  assert.equal(result.headers['Retry-After'], '9');
  assert.equal(result.continued, false);
});

test('expires a request exactly at the window boundary', () => {
  let now = 0;
  const limiter = createRateLimiter({ windowMs: 1000, limit: 1, maxTrackedClients: 2, now: () => now });
  assert.equal(invoke(limiter, 'client-a').continued, true);
  now = 1000;
  const boundaryRequest = invoke(limiter, 'client-a');
  assert.equal(boundaryRequest.status, 200);
  assert.equal(boundaryRequest.continued, true);
});

test('removes expired client entries when capacity is reached', () => {
  let now = 0;
  const limiter = createRateLimiter({ windowMs: 100, limit: 5, maxTrackedClients: 1, now: () => now });
  assert.equal(invoke(limiter, 'client-a').continued, true);
  now = 101;
  assert.equal(invoke(limiter, 'client-b').continued, true);
});

test('caps tracked clients and fails closed for new clients while allowing known clients', () => {
  let now = 0;
  const limiter = createRateLimiter({ windowMs: 1000, limit: 5, maxTrackedClients: 1, now: () => now });
  assert.equal(invoke(limiter, 'client-a').continued, true);
  const overflow = invoke(limiter, 'client-b');
  assert.equal(overflow.status, 503);
  assert.equal(overflow.continued, false);
  assert.equal(invoke(limiter, 'client-a').continued, true);
});

test('rejects invalid configuration', () => {
  assert.throws(() => createRateLimiter({ maxTrackedClients: 0 }), TypeError);
});

test('rejects non-positive, non-finite, and non-integer limiter settings', () => {
  const invalidConfigurations = [
    { windowMs: 0 },
    { windowMs: Infinity },
    { limit: 1.5 },
    { maxTrackedClients: 1.5 },
    { now: null }
  ];

  for (const configuration of invalidConfigurations) {
    assert.throws(() => createRateLimiter(configuration), TypeError);
  }
});

test('isolates request limits between different clients', () => {
  const limiter = createRateLimiter({ windowMs: 1000, limit: 1, maxTrackedClients: 3, now: () => 0 });
  assert.equal(invoke(limiter, 'client-a').continued, true);
  assert.equal(invoke(limiter, 'client-b').continued, true);
  assert.equal(invoke(limiter, 'client-a').status, 429);
});

test('rounds Retry-After up for partial seconds', () => {
  let now = 0;
  const limiter = createRateLimiter({ windowMs: 1500, limit: 1, maxTrackedClients: 2, now: () => now });
  assert.equal(invoke(limiter, 'client-a').continued, true);
  now = 1;
  assert.equal(invoke(limiter, 'client-a').headers['Retry-After'], '2');
  now = 1499;
  assert.equal(invoke(limiter, 'client-a').headers['Retry-After'], '1');
});

test('uses the socket address when the request IP is unavailable', () => {
  const limiter = createRateLimiter({ windowMs: 1000, limit: 1, maxTrackedClients: 2, now: () => 0 });
  assert.equal(invokeRequest(limiter, { socket: { remoteAddress: 'socket-client' } }).continued, true);
  assert.equal(invokeRequest(limiter, { socket: { remoteAddress: 'socket-client' } }).status, 429);
});

test('uses a stable fallback key when no client address is available', () => {
  const limiter = createRateLimiter({ windowMs: 1000, limit: 1, maxTrackedClients: 2, now: () => 0 });
  assert.equal(invokeRequest(limiter, {}).continued, true);
  assert.equal(invokeRequest(limiter, {}).status, 429);
});

test('does not count a request rejected at capacity against the client window', () => {
  let now = 0;
  const limiter = createRateLimiter({ windowMs: 1000, limit: 1, maxTrackedClients: 2, now: () => now });
  assert.equal(invoke(limiter, 'client-a').continued, true);
  assert.equal(invoke(limiter, 'client-b').continued, true);
  const rejected = invoke(limiter, 'client-c');
  assert.equal(rejected.status, 503);
  now = 1000;
  assert.equal(invoke(limiter, 'client-c').continued, true);
});

test('returns a generic busy response when client tracking is at capacity', () => {
  const limiter = createRateLimiter({ windowMs: 1000, limit: 5, maxTrackedClients: 1, now: () => 0 });
  assert.equal(invoke(limiter, 'client-a').continued, true);
  const overflow = invoke(limiter, 'client-b');
  assert.equal(overflow.status, 503);
  assert.deepEqual(overflow.body, {
    error: 'Submission service is temporarily busy. Please try again later.'
  });
  assert.equal(overflow.continued, false);
});
