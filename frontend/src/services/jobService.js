import apiClient from './apiClient';

// Shared Categories
export async function listCategories({ activeOnly = true } = {}) {
  const response = await apiClient.get('/categories', {
    params: { active_only: activeOnly ? 'true' : 'false' },
  });
  return response.data;
}

// Admin Categories
export async function adminListCategories() {
  const response = await apiClient.get('/admin/categories');
  return response.data;
}

export async function adminCreateCategory(payload) {
  const response = await apiClient.post('/admin/categories', payload);
  return response.data;
}

export async function adminUpdateCategory(categoryId, payload) {
  const response = await apiClient.put(`/admin/categories/${categoryId}`, payload);
  return response.data;
}

// Admin Jobs
export async function adminListJobs({
  page = 1,
  perPage = 10,
  search = '',
  categoryId = '',
  status = 'all',
  jobStatus = '',
  workMode = '',
  employmentType = '',
} = {}) {
  const params = { page, per_page: perPage, status };
  if (search) params.search = search;
  if (categoryId) params.category_id = categoryId;
  if (jobStatus) params.job_status = jobStatus;
  if (workMode) params.work_mode = workMode;
  if (employmentType) params.employment_type = employmentType;
  const response = await apiClient.get('/admin/jobs', { params });
  return response.data;
}

export async function adminGetJobDetails(jobId) {
  const response = await apiClient.get(`/admin/jobs/${jobId}`);
  return response.data;
}

export async function adminCreateJob(payload) {
  const response = await apiClient.post('/admin/jobs', payload);
  return response.data;
}

export async function adminUpdateJob(jobId, payload) {
  const response = await apiClient.put(`/admin/jobs/${jobId}`, payload);
  return response.data;
}

export async function adminDeleteJob(jobId) {
  const response = await apiClient.delete(`/admin/jobs/${jobId}`);
  return response.data;
}

export async function adminActivateJob(jobId) {
  const response = await apiClient.patch(`/admin/jobs/${jobId}/activate`);
  return response.data;
}

export async function adminDeactivateJob(jobId) {
  const response = await apiClient.patch(`/admin/jobs/${jobId}/deactivate`);
  return response.data;
}

// Admin Applications
export async function adminListApplications({
  page = 1,
  perPage = 10,
  search = '',
  status = '',
  jobId = '',
} = {}) {
  const params = { page, per_page: perPage };
  if (search) params.search = search;
  if (status) params.status = status;
  if (jobId) params.job_id = jobId;
  const response = await apiClient.get('/admin/applications', { params });
  return response.data;
}

export async function adminGetApplicationDetails(applicationId) {
  const response = await apiClient.get(`/admin/applications/${applicationId}`);
  return response.data;
}

export async function adminUpdateApplicationStatus(applicationId, payload) {
  const response = await apiClient.patch(
    `/admin/applications/${applicationId}/status`,
    payload
  );
  return response.data;
}

// Job Seeker Search, Match, Skill Gap, Recommendations & Applications
export async function searchJobs({
  page = 1,
  perPage = 10,
  search = '',
  categoryId = '',
  location = '',
  experience = '',
  employmentType = '',
  workMode = '',
  minSalary = '',
  maxSalary = '',
} = {}) {
  const params = { page, per_page: perPage };
  if (search) params.search = search;
  if (categoryId) params.category_id = categoryId;
  if (location) params.location = location;
  if (experience !== '' && experience !== null) params.experience = experience;
  if (employmentType) params.employment_type = employmentType;
  if (workMode) params.work_mode = workMode;
  if (minSalary !== '' && minSalary !== null) params.min_salary = minSalary;
  if (maxSalary !== '' && maxSalary !== null) params.max_salary = maxSalary;

  const response = await apiClient.get('/jobs', { params });
  return response.data;
}

export async function getPublicJobDetails(jobId) {
  const response = await apiClient.get(`/jobs/${jobId}`);
  return response.data;
}

export async function calculateJobMatch(jobId, resumeId = null) {
  const payload = resumeId ? { resume_id: Number(resumeId) } : {};
  const response = await apiClient.post(`/jobs/${jobId}/match`, payload);
  return response.data;
}

export async function getJobSkillGap(jobId, resumeId = null) {
  const params = resumeId ? { resume_id: resumeId } : {};
  const response = await apiClient.get(`/jobs/${jobId}/skill-gap`, { params });
  return response.data;
}

export async function getJobRecommendations({
  resumeId = null,
  page = 1,
  perPage = 10,
  minScore = '',
} = {}) {
  const params = { page, per_page: perPage };
  if (resumeId) params.resume_id = resumeId;
  if (minScore !== '' && minScore !== null) params.min_score = minScore;
  const response = await apiClient.get('/jobs/recommendations', { params });
  return response.data;
}

export async function applyForJob(jobId, { resumeId = null, coverNote = '' } = {}) {
  const payload = { cover_note: coverNote };
  if (resumeId) payload.resume_id = Number(resumeId);
  const response = await apiClient.post(`/jobs/${jobId}/apply`, payload);
  return response.data;
}

export async function listMyApplications({ page = 1, perPage = 10, status = '' } = {}) {
  const params = { page, per_page: perPage };
  if (status) params.status = status;
  const response = await apiClient.get('/applications', { params });
  return response.data;
}

export async function withdrawApplication(applicationId, remarks = '') {
  const response = await apiClient.patch(
    `/applications/${applicationId}/withdraw`,
    { remarks }
  );
  return response.data;
}
