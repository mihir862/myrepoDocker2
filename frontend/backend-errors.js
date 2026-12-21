const VALIDATION_ERRORS = new Set([
  'A JSON object is required',
  'name is required',
  'name must be 100 characters or fewer',
  'email is required',
  'email must be 254 characters or fewer',
  'department is required',
  'department must be 80 characters or fewer',
  'A valid email address is required',
]);

function mapBackendResponse(response) {
  const data = response && response.data;
  if (response && response.status === 200 && data && typeof data === 'object' && !Array.isArray(data)
      && data.message === 'Form submitted successfully' && data.data && typeof data.data === 'object'
      && !Array.isArray(data.data) && typeof data.data.name === 'string'
      && typeof data.data.department === 'string') {
    return { status: 200, body: { message: 'Form submitted successfully', data: { name: data.data.name, department: data.data.department } } };
  }
  return { status: 502, body: { error: 'Backend returned an unexpected response.' } };
}

function mapBackendError(error) {
  if (error && error.response) {
    const data = error.response.data;
    if (error.response.status === 400 && data && typeof data === 'object'
        && !Array.isArray(data) && typeof data.error === 'string' && VALIDATION_ERRORS.has(data.error)) {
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
