const test = require('node:test');
const assert = require('node:assert/strict');
const { mapBackendError } = require('./backend-errors');

test('preserves a backend HTTP status and response body', () => {
  const result = mapBackendError({
    response: { status: 422, data: { error: 'Invalid input' } },
  });
  assert.deepEqual(result, {
    status: 422,
    body: { error: 'Invalid input' },
  });
});

test('maps an upstream timeout to 504 Gateway Timeout', () => {
  const result = mapBackendError({ code: 'ECONNABORTED' });
  assert.deepEqual(result, {
    status: 504,
    body: { error: 'Backend request timed out' },
  });
});

test('maps a network connection failure to 502 Bad Gateway', () => {
  const result = mapBackendError({ code: 'ECONNREFUSED' });
  assert.deepEqual(result, {
    status: 502,
    body: { error: 'Backend unavailable' },
  });
});

test('maps a timeout reported as ETIMEDOUT to 504', () => {
  assert.equal(mapBackendError({ code: 'ETIMEDOUT' }).status, 504);
});
