import apiClient from './apiClient';

export async function getOwnProfile() {
  const response = await apiClient.get('/profile');
  return response.data;
}

export async function updateOwnProfile(payload) {
  const response = await apiClient.put('/profile', payload);
  return response.data;
}

export async function getAccountDetails() {
  const response = await apiClient.get('/profile/account');
  return response.data;
}

export async function updateMobileNumber(mobileNumber) {
  const response = await apiClient.patch('/profile/mobile', {
    mobile_number: mobileNumber,
  });
  return response.data;
}

export async function changeOwnPassword(payload) {
  const response = await apiClient.put('/profile/password', payload);
  return response.data;
}
