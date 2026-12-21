const test = require('node:test');
const assert = require('node:assert/strict');
const { mapRequestError } = require('./request-errors');

test('maps malformed JSON to a safe 400 response', () => {
  assert.deepEqual(mapRequestError({ type: 'entity.parse.failed', message: 'internal parser detail' }), {
    status: 400,
    body: { error: 'Request body contains invalid JSON.' }
  });
});

test('maps oversized request bodies to 413', () => {
  assert.deepEqual(mapRequestError({ type: 'entity.too.large' }), {
    status: 413,
    body: { error: 'Request body is too large. Maximum size is 16 KB.' }
  });
});

test('maps unexpected middleware failures to a sanitized 500 response', () => {
  const mapped = mapRequestError({ message: 'sensitive internal detail' });
  assert.equal(mapped.status, 500);
  assert.deepEqual(mapped.body, { error: 'Internal server error.' });
  assert.equal(JSON.stringify(mapped).includes('sensitive'), false);
});

test('handles a missing error object as an internal failure', () => {
  assert.deepEqual(mapRequestError(null), {
    status: 500,
    body: { error: 'Internal server error.' }
  });
});
