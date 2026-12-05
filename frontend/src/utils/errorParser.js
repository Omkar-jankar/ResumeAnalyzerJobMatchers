export function parseApiError(error, fallbackMessage = 'Something went wrong.') {
  if (!error) {
    return { status: null, message: fallbackMessage, errors: [] };
  }

  if (!error.response) {
    return {
      status: null,
      message:
        'Network error: Unable to reach the Flask backend server. Verify the server is running and CORS is configured.',
      errors: [],
    };
  }

  const { status, data } = error.response;
  const serverMessage = data?.message;
  const serverErrors = Array.isArray(data?.errors) ? data.errors : [];

  if (status === 400) {
    return {
      status,
      message: serverMessage || 'Invalid request. Please check your input.',
      errors: serverErrors,
    };
  }
  if (status === 401) {
    return {
      status,
      message: serverMessage || 'Your session is invalid or has expired. Please log in again.',
      errors: serverErrors,
    };
  }
  if (status === 403) {
    return {
      status,
      message: serverMessage || 'Access denied. You do not have permission for this action.',
      errors: serverErrors,
    };
  }
  if (status === 404) {
    return {
      status,
      message: serverMessage || 'The requested resource was not found.',
      errors: serverErrors,
    };
  }
  if (status === 409) {
    return {
      status,
      message: serverMessage || 'A conflict occurred with an existing record.',
      errors: serverErrors,
    };
  }
  if (status === 413) {
    return {
      status,
      message: serverMessage || 'Uploaded file exceeds the maximum allowed size (5 MB).',
      errors: serverErrors,
    };
  }
  if (status >= 500) {
    return {
      status,
      message: serverMessage || 'A server error occurred. Please try again later.',
      errors: serverErrors,
    };
  }

  return {
    status,
    message: serverMessage || fallbackMessage,
    errors: serverErrors,
  };
}
