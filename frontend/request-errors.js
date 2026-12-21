function mapRequestError(error) {
  if (error && error.type === 'entity.too.large') {
    return {
      status: 413,
      body: { error: 'Request body is too large. Maximum size is 16 KB.' }
    };
  }

  if (error && error.type === 'entity.parse.failed') {
    return {
      status: 400,
      body: { error: 'Request body contains invalid JSON.' }
    };
  }

  // Unknown middleware failures are server errors, not client input errors.
  // Keep the response generic so internal details are never exposed.
  return {
    status: 500,
    body: { error: 'Internal server error.' }
  };
}

module.exports = { mapRequestError };
