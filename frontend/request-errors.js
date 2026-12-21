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

  return {
    status: 400,
    body: { error: 'Invalid request.' }
  };
}

module.exports = { mapRequestError };
