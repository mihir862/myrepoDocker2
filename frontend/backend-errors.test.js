const test = require('node:test');
const assert = require('node:assert/strict');
const { mapBackendResponse, mapBackendError } = require('./backend-errors');

test('allows only documented success fields from the backend', () => {
  const result = mapBackendResponse({ status: 200, data: { message: 'Form submitted successfully', data: { name: 'Test User', department: 'engineering', email: 'private@example.com', extra: 'hidden' }, debug: 'hidden' } });
  assert.deepEqual(result, { status: 200, body: { message: 'Form submitted successfully', data: { name: 'Test User', department: 'engineering' } } });
});
test('rejects unexpected success response shapes without exposing them', () => {
  assert.deepEqual(mapBackendResponse({ status: 200, data: { debug: 'internal detail' } }), { status: 502, body: { error: 'Backend returned an unexpected response.' } });
});
test('maps an allowlisted backend validation error safely', () => {
  assert.deepEqual(mapBackendError({ response: { status: 400, data: { error: 'name is required', debug: 'hidden' } } }), { status: 400, body: { error: 'name is required' } });
});
test('does not forward arbitrary upstream validation text', () => {
  assert.deepEqual(mapBackendError({ response: { status: 400, data: { error: 'secret stack trace' } } }), { status: 502, body: { error: 'Backend unavailable' } });
});
test('does not forward unexpected upstream error bodies or statuses', () => {
  assert.deepEqual(mapBackendError({ response: { status: 500, data: { error: 'secret stack trace' } } }), { status: 502, body: { error: 'Backend unavailable' } });
});
test('maps an upstream timeout to 504 Gateway Timeout', () => {
  assert.deepEqual(mapBackendError({ code: 'ECONNABORTED' }), { status: 504, body: { error: 'Backend request timed out' } });
});
test('maps a network connection failure to 502 Bad Gateway', () => {
  assert.deepEqual(mapBackendError({ code: 'ECONNREFUSED' }), { status: 502, body: { error: 'Backend unavailable' } });
});
test('maps a timeout reported as ETIMEDOUT to 504', () => {
  assert.equal(mapBackendError({ code: 'ETIMEDOUT' }).status, 504);
});

test('rejects non-200 success responses and malformed response containers', () => {
  const unexpectedResponses = [
    { status: 201, data: { message: 'Form submitted successfully', data: { name: 'Test', department: 'engineering' } } },
    { status: 204, data: null },
    null,
    { status: 200, data: null },
    { status: 200, data: ['unexpected', 'array'] },
  ];

  for (const response of unexpectedResponses) {
    assert.deepEqual(mapBackendResponse(response), {
      status: 502,
      body: { error: 'Backend returned an unexpected response.' }
    });
  }
});

test('does not trust malformed validation error containers', () => {
  const malformedErrors = [
    { response: { status: 400, data: null } },
    { response: { status: 400, data: ['name is required'] } },
    { response: { status: 400, data: { error: ['name is required'] } } },
    { response: { status: 401, data: { error: 'name is required' } } },
  ];

  for (const error of malformedErrors) {
    assert.deepEqual(mapBackendError(error), {
      status: 502,
      body: { error: 'Backend unavailable' }
    });
  }
});
