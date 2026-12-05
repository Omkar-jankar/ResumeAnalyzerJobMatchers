import apiClient from './apiClient';

export async function listUsers({
  page = 1,
  perPage = 10,
  search = '',
  status = 'all',
  role = '',
} = {}) {
  const response = await apiClient.get('/admin/users', {
    params: {
      page,
      per_page: perPage,
      search,
      status,
      role,
    },
  });
  return response.data;
}

export async function getUserStatistics() {
  const response = await apiClient.get('/admin/users/stats');
  return response.data;
}

export async function getUserDetails(userId) {
  const response = await apiClient.get(`/admin/users/${userId}`);
  return response.data;
}

export async function activateUserAccount(userId) {
  const response = await apiClient.patch(`/admin/users/${userId}/activate`);
  return response.data;
}

export async function deactivateUserAccount(userId) {
  const response = await apiClient.patch(`/admin/users/${userId}/deactivate`);
  return response.data;
}
