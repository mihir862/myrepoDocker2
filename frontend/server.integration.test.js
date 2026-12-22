const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve(server.address().port);
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    // All requests have completed before cleanup; close lingering keep-alive sockets.
    server.closeAllConnections?.();
  });
}

test('Express HTTP integration: health, validation, proxy allowlist and safe errors', { timeout: 30_000 }, async (t) => {
  const backend = http.createServer((req, res) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      const payload = JSON.parse(body || '{}');
      if (payload.name === 'validation-case') {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'name is required', debug: 'must-not-leak' }));
        return;
      }
      if (payload.name === 'unexpected-case') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ debug: 'must-not-leak' }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        message: 'Form submitted successfully',
        data: { name: payload.name, department: payload.department, email: payload.email, extra: 'must-not-leak' },
        debug: 'must-not-leak'
      }));
    });
  });

  const backendPort = await listen(backend);
  process.env.FLASK_URL = `http://127.0.0.1:${backendPort}`;
  const app = require('./server');
  // Test the default Express proxy-trust boundary without changing production settings.
  app.get('/__test/client-ip', (req, res) => res.json({ ip: req.ip }));
  const frontend = http.createServer(app);
  const frontendPort = await listen(frontend);
  const baseUrl = `http://127.0.0.1:${frontendPort}`;

  function assertSecurityHeaders(response) {
    assert.equal(
      response.headers.get('content-security-policy'),
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"
    );
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
  }

  t.after(async () => {
    try {
      await Promise.all([close(frontend), close(backend)]);
    } finally {
      delete process.env.FLASK_URL;
    }
  });

  await t.test('serves frontend liveness independently', async () => {
    const response = await fetch(`${baseUrl}/healthz`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', service: 'starter-frontend' });
  });

  await t.test('serves form controls with explicit accessible labels', async () => {
    const response = await fetch(baseUrl + '/');
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes('<label class="field-label" for="name">Full Name'));
    assert.ok(html.includes('<input id="name" type="text"'));
    assert.ok(html.includes('<label class="field-label" for="email">Email'));
    assert.ok(html.includes('<input id="email" type="email"'));
    assert.ok(html.includes('<label class="field-label" for="department">Department'));
    assert.ok(html.includes('<select id="department"'));
  });

  await t.test('sets baseline browser security headers on HTTP responses', async () => {
    const response = await fetch(`${baseUrl}/`);
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get('content-security-policy'),
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"
    );
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
  });

  await t.test('applies security headers to static assets and omits Express fingerprint', async () => {
    const response = await fetch(`${baseUrl}/style.css`);
    assert.equal(response.status, 200);
    assertSecurityHeaders(response);
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.match(response.headers.get('content-type') || '', /text\\/css/);
  });

  await t.test('does not trust a spoofed X-Forwarded-For header by default', async () => {
    const response = await fetch(`${baseUrl}/__test/client-ip`, {
      headers: { 'x-forwarded-for': '203.0.113.99' }
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ip: '127.0.0.1' });
  });

  await t.test('proxies submissions and allowlists response fields', async () => {
    const response = await fetch(`${baseUrl}/api/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Integration User', email: 'private@example.com', department: 'qa' })
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      message: 'Form submitted successfully',
      data: { name: 'Integration User', department: 'qa' }
    });
  });

  await t.test('maps allowlisted backend validation errors', async () => {
    const response = await fetch(`${baseUrl}/api/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'validation-case', email: 'private@example.com', department: 'qa' })
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'name is required' });
  });

  await t.test('sanitizes unexpected backend success bodies', async () => {
    const response = await fetch(`${baseUrl}/api/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'unexpected-case', email: 'private@example.com', department: 'qa' })
    });
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'Backend returned an unexpected response.' });
  });

  await t.test('maps malformed JSON to a safe 400 response', async () => {
    const response = await fetch(`${baseUrl}/api/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{invalid-json'
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Request body contains invalid JSON.' });
    // Security headers must also survive parser-error responses, not just the
    // successful document response checked above.
    assert.equal(
      response.headers.get('content-security-policy'),
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"
    );
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
  });

  await t.test('maps oversized JSON to a safe 413 response', async () => {
    const response = await fetch(`${baseUrl}/api/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ padding: 'x'.repeat(17_000) })
    });
    assert.equal(response.status, 413);
    assertSecurityHeaders(response);
    assert.deepEqual(await response.json(), { error: 'Request body is too large. Maximum size is 16 KB.' });
  });
  await t.test('enforces the per-client submission limit over HTTP', async () => {
    // Three earlier API submission subtests use this same loopback client.
    // Seven more successful requests reach the configured limit of 10.
    for (let index = 0; index < 7; index += 1) {
      const response = await fetch(`${baseUrl}/api/submit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: `Rate Limit User ${index}`,
          email: 'rate-limit@example.com',
          department: 'qa'
        })
      });
      assert.equal(response.status, 200);
    }

    const limited = await fetch(`${baseUrl}/api/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Rate Limit User Overflow',
        email: 'rate-limit@example.com',
        department: 'qa'
      })
    });
    assert.equal(limited.status, 429);
    assertSecurityHeaders(limited);
    assert.notEqual(limited.headers.get('retry-after'), null);
    assert.deepEqual(await limited.json(), {
      error: 'Too many submissions. Please try again later.'
    });
  });

});
