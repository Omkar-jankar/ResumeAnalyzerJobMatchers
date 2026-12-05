import apiClient from './apiClient';

export async function fetchHealthStatus() {
  const response = await apiClient.get('/health', {
    validateStatus: (status) => status === 200 || status === 503,
  });
  return {
    httpStatus: response.status,
    data: response.data,
  };
}
