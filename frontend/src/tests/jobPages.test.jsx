import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../context/AuthContext';
import AdminJobFormPage from '../pages/admin/AdminJobFormPage';
import AdminJobsListPage from '../pages/admin/AdminJobsListPage';
import JobsSearchPage from '../pages/user/JobsSearchPage';
import MyApplicationsPage from '../pages/user/MyApplicationsPage';
import RecommendedJobsPage from '../pages/user/RecommendedJobsPage';
import SkillGapPage from '../pages/user/SkillGapPage';
import * as jobService from '../services/jobService';
import * as resumeService from '../services/resumeService';

vi.mock('../services/jobService', () => ({
  listCategories: vi.fn(),
  adminListCategories: vi.fn(),
  adminCreateCategory: vi.fn(),
  adminUpdateCategory: vi.fn(),
  adminListJobs: vi.fn(),
  adminGetJobDetails: vi.fn(),
  adminCreateJob: vi.fn(),
  adminUpdateJob: vi.fn(),
  adminDeleteJob: vi.fn(),
  adminActivateJob: vi.fn(),
  adminDeactivateJob: vi.fn(),
  adminListApplications: vi.fn(),
  adminGetApplicationDetails: vi.fn(),
  adminUpdateApplicationStatus: vi.fn(),
  searchJobs: vi.fn(),
  getPublicJobDetails: vi.fn(),
  calculateJobMatch: vi.fn(),
  getJobSkillGap: vi.fn(),
  getJobRecommendations: vi.fn(),
  applyForJob: vi.fn(),
  listMyApplications: vi.fn(),
  withdrawApplication: vi.fn(),
}));

vi.mock('../services/resumeService', () => ({
  listResumes: vi.fn(),
  getSkillsCatalog: vi.fn(),
}));

function renderWithAuth(ui, role = 'JobSeeker', initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthContext.Provider
        value={{
          user: {
            user_id: role === 'Admin' ? 1 : 2,
            full_name: role === 'Admin' ? 'System Admin' : 'Jane Doe',
            email: role === 'Admin' ? 'admin@example.com' : 'jane@example.com',
            role,
          },
          isAuthenticated: true,
          isLoading: false,
          sessionMessage: '',
          clearSessionMessage: vi.fn(),
          login: vi.fn(),
          logout: vi.fn(),
          refreshUser: vi.fn(),
          setUser: vi.fn(),
        }}
      >
        {ui}
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('Phase 6 Job Management, Matching & Application UI pages', () => {
  it('renders AdminJobsListPage with jobs table and category count', async () => {
    jobService.adminListJobs.mockResolvedValueOnce({
      success: true,
      data: {
        jobs: [
          {
            job_id: 11,
            title: 'Python Backend Engineer',
            company_name: 'CloudScale',
            category_name: 'Python Developer',
            location: 'Bengaluru',
            work_mode: 'Hybrid',
            employment_type: 'Full-Time',
            min_experience_years: 2,
            is_active: true,
            job_status: 'Published',
            applications_count: 3,
            created_at: '2026-07-01T10:00:00',
          },
        ],
        pagination: { page: 1, per_page: 10, total_items: 1, total_pages: 1, has_next: false, has_prev: false },
      },
    });
    jobService.adminListCategories.mockResolvedValueOnce({
      success: true,
      data: {
        categories: [{ category_id: 3, category_name: 'Python Developer', is_active: true }],
      },
    });

    renderWithAuth(<AdminJobsListPage />, 'Admin');

    expect(await screen.findByText('Python Backend Engineer')).toBeInTheDocument();
    expect(screen.getByText('CloudScale')).toBeInTheDocument();
    expect(screen.getByText(/Manage Categories \(1\)/i)).toBeInTheDocument();
  });

  it('validates and submits AdminJobFormPage creation', async () => {
    jobService.adminListCategories.mockResolvedValueOnce({
      success: true,
      data: {
        categories: [{ category_id: 1, category_name: 'Software Developer', is_active: true }],
      },
    });
    resumeService.getSkillsCatalog.mockResolvedValueOnce({
      success: true,
      data: { skills: [{ skill_id: 1, skill_name: 'Python' }] },
    });
    jobService.adminCreateJob.mockResolvedValueOnce({
      success: true,
      message: 'Job created successfully.',
      data: { job: { job_id: 21, title: 'Full Stack Engineer' } },
    });

    renderWithAuth(
      <Routes>
        <Route path="/admin/jobs/new" element={<AdminJobFormPage />} />
        <Route path="/admin/jobs/:jobId" element={<div>Job Created Detail</div>} />
      </Routes>,
      'Admin',
      '/admin/jobs/new'
    );

    const titleInput = await screen.findByLabelText(/Job Title/i);
    fireEvent.change(titleInput, { target: { value: 'Full Stack Engineer' } });
    fireEvent.change(screen.getByLabelText(/Company Name/i), { target: { value: 'Apex Tech' } });
    fireEvent.change(screen.getByLabelText(/Job Location/i), { target: { value: 'Pune' } });
    fireEvent.change(screen.getByLabelText(/Job Description/i), {
      target: { value: 'Build React and Flask REST APIs with SQL Server.' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Or type custom required skill/i), {
      target: { value: 'React.js' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /Add Custom/i })[0]);

    fireEvent.click(screen.getByRole('button', { name: /Publish Job/i }));

    await waitFor(() => {
      expect(jobService.adminCreateJob).toHaveBeenCalledTimes(1);
    });
  });

  it('renders published jobs and filter controls on JobsSearchPage', async () => {
    jobService.listCategories.mockResolvedValueOnce({
      success: true,
      data: { categories: [{ category_id: 1, category_name: 'Python Developer' }] },
    });
    jobService.searchJobs.mockResolvedValueOnce({
      success: true,
      data: {
        jobs: [
          {
            job_id: 5,
            title: 'Flask API Developer',
            company_name: 'FinData Systems',
            category_name: 'Python Developer',
            location: 'Remote',
            work_mode: 'Remote',
            employment_type: 'Full-Time',
            min_experience_years: 1,
            description: 'Build reliable backend microservices.',
            required_skills: [{ skill_id: 1, skill_name: 'Python' }],
          },
        ],
        pagination: { page: 1, per_page: 10, total_items: 1, total_pages: 1, has_next: false, has_prev: false },
      },
    });

    renderWithAuth(<JobsSearchPage />, 'JobSeeker');

    expect(await screen.findByText('Flask API Developer')).toBeInTheDocument();
    expect(screen.getByText('FinData Systems')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Check Match %/i })).toBeInTheDocument();
  });

  it('shows ranked recommendations and disclaimer on RecommendedJobsPage', async () => {
    jobService.getJobRecommendations.mockResolvedValueOnce({
      success: true,
      data: {
        has_resume: true,
        resumes: [
          { resume_id: 9, original_file_name: 'jane_cv.pdf', is_primary: true, analysis_summary: { skills_count: 5 } },
        ],
        selected_resume: { resume_id: 9, original_file_name: 'jane_cv.pdf' },
        matching_disclaimer: 'This matching percentage measures alignment only and does not guarantee hiring.',
        recommendations: [
          {
            job: {
              job_id: 5,
              title: 'Backend Python Developer',
              company_name: 'Acme Cloud',
              location: 'Hyderabad',
              category_name: 'Python Developer',
              work_mode: 'Hybrid',
              min_experience_years: 2,
            },
            match: {
              overall_match_percent: 88,
              matched_skills: [{ skill_id: 1, skill_name: 'Python' }],
              skill_gap: {
                missing_required_skills: [{ skill_id: 2, skill_name: 'Docker' }],
              },
            },
          },
        ],
        pagination: { page: 1, per_page: 10, total_items: 1, total_pages: 1 },
      },
    });

    renderWithAuth(<RecommendedJobsPage />, 'JobSeeker');

    expect(await screen.findByText('88% Match')).toBeInTheDocument();
    expect(screen.getByText('Backend Python Developer')).toBeInTheDocument();
    expect(screen.getByText(/does not guarantee hiring/i)).toBeInTheDocument();
  });

  it('displays matched/missing skills and gaps on SkillGapPage', async () => {
    resumeService.listResumes.mockResolvedValueOnce({
      success: true,
      data: {
        resumes: [{ resume_id: 9, original_file_name: 'jane_cv.pdf', is_primary: true, analysis_summary: { resume_score: 80 } }],
      },
    });
    jobService.getJobSkillGap.mockResolvedValueOnce({
      success: true,
      data: {
        job: { job_id: 5, title: 'Backend Python Developer' },
        resume: { resume_id: 9, original_file_name: 'jane_cv.pdf' },
        overall_match_percent: 72,
        skill_gap: {
          matched_skills: [{ skill_id: 1, skill_name: 'Python', requirement_type: 'Required' }],
          missing_required_skills: [{ skill_id: 3, skill_name: 'Docker' }],
          missing_preferred_skills: [{ skill_id: 4, skill_name: 'Redis' }],
          additional_resume_skills: [{ skill_id: 5, skill_name: 'Git' }],
          experience_gap: 'Requires 3.0 yrs experience; resume shows 2.0 yrs.',
          education_gap: null,
          learning_suggestions: ['Learn Docker containerization basics.'],
        },
      },
    });

    renderWithAuth(
      <Routes>
        <Route path="/jobs/:jobId/skill-gap" element={<SkillGapPage />} />
      </Routes>,
      'JobSeeker',
      '/jobs/5/skill-gap?resume_id=9'
    );

    expect(await screen.findByText('72%')).toBeInTheDocument();
    expect(screen.getByText('Docker')).toBeInTheDocument();
    expect(screen.getByText('Redis')).toBeInTheDocument();
    expect(screen.getByText('Git')).toBeInTheDocument();
    expect(screen.getByText(/Learn Docker containerization basics/i)).toBeInTheDocument();
  });

  it('lists applications and allows withdrawing on MyApplicationsPage', async () => {
    jobService.listMyApplications.mockResolvedValue({
      success: true,
      data: {
        applications: [
          {
            application_id: 31,
            job_id: 5,
            status: 'Applied',
            match_percent_at_apply: 84,
            resume_file_name: 'jane_cv.pdf',
            applied_at: '2026-07-02T12:00:00',
            job: { job_id: 5, title: 'Flask Developer', company_name: 'FinTech Hub', location: 'Remote' },
            status_history: [],
          },
        ],
        pagination: { page: 1, per_page: 10, total_items: 1, total_pages: 1, has_next: false, has_prev: false },
      },
    });
    jobService.withdrawApplication.mockResolvedValueOnce({
      success: true,
      message: 'Application withdrawn.',
    });

    renderWithAuth(<MyApplicationsPage />, 'JobSeeker');

    expect(await screen.findByText('Flask Developer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    fireEvent.click(await screen.findByRole('button', { name: /Withdraw Application/i }));

    await waitFor(() => {
      expect(jobService.withdrawApplication).toHaveBeenCalledWith(31, 'Withdrawn by job seeker.');
    });
  });
});
