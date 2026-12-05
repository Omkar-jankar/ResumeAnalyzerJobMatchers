import apiClient from './apiClient';

export async function uploadResume(file, isPrimary = true, onUploadProgress) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('is_primary', isPrimary ? 'true' : 'false');

  const response = await apiClient.post('/resumes/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
    onUploadProgress,
  });
  return response.data;
}

export async function listResumes({ page = 1, perPage = 10 } = {}) {
  const response = await apiClient.get('/resumes', {
    params: { page, per_page: perPage },
  });
  return response.data;
}

export async function getResumeDetails(resumeId) {
  const response = await apiClient.get(`/resumes/${resumeId}`);
  return response.data;
}

export async function downloadResumeFile(resumeId, fallbackFileName = 'resume') {
  const response = await apiClient.get(`/resumes/${resumeId}/download`, {
    responseType: 'blob',
  });
  const blobUrl = window.URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fallbackFileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export async function deleteResume(resumeId) {
  const response = await apiClient.delete(`/resumes/${resumeId}`);
  return response.data;
}

export async function setPrimaryResume(resumeId) {
  const response = await apiClient.patch(`/resumes/${resumeId}/primary`);
  return response.data;
}

export async function reprocessResume(resumeId) {
  const response = await apiClient.post(`/resumes/${resumeId}/reprocess`, null, {
    timeout: 60000,
  });
  return response.data;
}

export async function getResumeAnalysis(resumeId) {
  const response = await apiClient.get(`/resumes/${resumeId}/analysis`);
  return response.data;
}

export async function saveResumeAnalysis(resumeId, payload) {
  const response = await apiClient.put(`/resumes/${resumeId}/analysis`, payload);
  return response.data;
}

export async function getAnalysisHistory({ page = 1, perPage = 10, resumeId = null } = {}) {
  const params = { page, per_page: perPage };
  if (resumeId) params.resume_id = resumeId;
  const response = await apiClient.get('/analysis/history', { params });
  return response.data;
}

export async function getSkillsCatalog({ category = '', search = '' } = {}) {
  const params = {};
  if (category) params.category = category;
  if (search) params.search = search;
  const response = await apiClient.get('/skills', { params });
  return response.data;
}
