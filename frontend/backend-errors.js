function mapBackendResponse(response) {
  const data = response && response.data;
  if (response && response.status === 200 && data && typeof data === 'object' && !Array.isArray(data)
      && typeof data.message === 'string' && data.data && typeof data.data === 'object'
      && !Array.isArray(data.data) && typeof data.data.name === 'string'
      && typeof data.data.department === 'string') {
    return { status: 200, body: { message: data.message, data: { name: data.data.name, department: data.data.department } } };
  }
  return { status: 502, body: { error: 'Backend returned an unexpected response.' } };
}
function mapBackendError(error) {
  if (error && error.response) {
    const data = error.response.data;
    if (error.response.status === 400 && data && typeof data === 'object' && !Array.isArray(data) && typeof data.error === 'string') {
      return { status: 400, body: { error: data.error } };
    }
    return { status: 502, body: { error: 'Backend unavailable' } };
  }
  if (error && (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')) {
    return { status: 504, body: { error: 'Backend request timed out' } };
  }
  return { status: 502, body: { error: 'Backend unavailable' } };
}
module.exports = { mapBackendResponse, mapBackendError };
