function mapBackendError(error) {
  if (error && error.response) {
    return {
      status: error.response.status || 502,
      body: error.response.data || { error: 'Backend unavailable' },
    };
  }

  if (error && (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')) {
    return {
      status: 504,
      body: { error: 'Backend request timed out' },
    };
  }

  return {
    status: 502,
    body: { error: 'Backend unavailable' },
  };
}

module.exports = { mapBackendError };
