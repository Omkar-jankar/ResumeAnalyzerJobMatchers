import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../context/AuthContext';
import AppRoutes from '../routes/AppRoutes';

vi.mock('../services/healthService', () => ({
  fetchHealthStatus: vi.fn().mockResolvedValue({
    httpStatus: 200,
    data: {
      success: true,
      api: 'up',
      database: { connected: true, database: 'ResumeAnalyzerDB', table_count: 17 },
    },
  }),
}));

vi.mock('../services/profileService', () => ({
  getOwnProfile: vi.fn().mockResolvedValue({
    success: true,
    data: {
      user_id: 2,
      full_name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'JobSeeker',
      is_active: true,
      profile: { mobile_number: '+919876543210' },
    },
  }),
  getAccountDetails: vi.fn().mockResolvedValue({
    success: true,
    data: {
      user_id: 2,
      full_name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'JobSeeker',
      is_active: true,
    },
  }),
}));

vi.mock('../services/adminService', () => ({
  getUserStatistics: vi.fn().mockResolvedValue({
    success: true,
    data: { total_users: 5, active_users: 4, inactive_users: 1, roles: { Admin: 1, JobSeeker: 4 } },
  }),
  listUsers: vi.fn().mockResolvedValue({
    success: true,
    data: { users: [], pagination: { page: 1, per_page: 10, total_items: 0, total_pages: 1 } },
  }),
}));

vi.mock('../services/resumeService', () => ({
  listResumes: vi.fn().mockResolvedValue({
    success: true,
    data: { resumes: [], pagination: { page: 1, per_page: 5, total_items: 0, total_pages: 0 } },
  }),
  getAnalysisHistory: vi.fn().mockResolvedValue({
    success: true,
    data: { history: [], pagination: { page: 1, per_page: 3, total_items: 0, total_pages: 0 } },
  }),
}));

vi.mock('../services/jobService', () => ({
  getJobRecommendations: vi.fn().mockResolvedValue({
    success: true,
    data: {
      has_resume: false,
      recommendations: [],
      pagination: { page: 1, per_page: 3, total_items: 0, total_pages: 0 },
    },
  }),
  listMyApplications: vi.fn().mockResolvedValue({
    success: true,
    data: { applications: [], pagination: { page: 1, per_page: 3, total_items: 0, total_pages: 0 } },
  }),
  adminListJobs: vi.fn().mockResolvedValue({
    success: true,
    data: { jobs: [], pagination: { page: 1, per_page: 1, total_items: 0, total_pages: 0 } },
  }),
  adminListApplications: vi.fn().mockResolvedValue({
    success: true,
    data: { applications: [], pagination: { page: 1, per_page: 1, total_items: 0, total_pages: 0 } },
  }),
}));

function renderWithAuth(initialRoute, authValue) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthContext.Provider
        value={{
          user: null,
          isAuthenticated: false,
          isLoading: false,
          sessionMessage: '',
          clearSessionMessage: vi.fn(),
          login: vi.fn(),
          logout: vi.fn(),
          refreshUser: vi.fn(),
          setUser: vi.fn(),
          ...authValue,
        }}
      >
        <AppRoutes />
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('Role-based routing and authentication guards', () => {
  it('redirects unauthenticated users from protected dashboard to login', async () => {
    renderWithAuth('/dashboard', { isAuthenticated: false, user: null });
    expect(await screen.findByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
  });

  it('prevents JobSeeker from accessing Admin dashboard and redirects to /dashboard', async () => {
    renderWithAuth('/admin/dashboard', {
      isAuthenticated: true,
      user: { user_id: 2, full_name: 'Jane Doe', email: 'jane@example.com', role: 'JobSeeker' },
    });
    expect(await screen.findByText(/Welcome back, Jane Doe/i)).toBeInTheDocument();
  });

  it('allows Admin to access Admin dashboard with live stats', async () => {
    renderWithAuth('/admin/dashboard', {
      isAuthenticated: true,
      user: { user_id: 1, full_name: 'System Admin', email: 'admin@example.com', role: 'Admin' },
    });
    expect(await screen.findByRole('heading', { name: /Admin Dashboard/i })).toBeInTheDocument();
    expect(await screen.findByText(/Total Users/i)).toBeInTheDocument();
  });

  it('displays honest unavailable notice on Forgot Password page', async () => {
    renderWithAuth('/forgot-password', { isAuthenticated: false, user: null });
    expect(
      await screen.findByText(/Password reset via email is not yet available/i)
    ).toBeInTheDocument();
  });
});
