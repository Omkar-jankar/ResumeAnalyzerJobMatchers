import React from 'react';
import { Route, Routes } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import PublicLayout from '../layouts/PublicLayout';
import AboutPage from '../pages/AboutPage';
import HomePage from '../pages/HomePage';
import NotFoundPage from '../pages/NotFoundPage';
import AdminApplicationsPage from '../pages/admin/AdminApplicationsPage';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminJobDetailsPage from '../pages/admin/AdminJobDetailsPage';
import AdminJobFormPage from '../pages/admin/AdminJobFormPage';
import AdminJobsListPage from '../pages/admin/AdminJobsListPage';
import AdminUsersPage from '../pages/admin/AdminUsersPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import AnalysisHistoryPage from '../pages/user/AnalysisHistoryPage';
import JobDetailsPage from '../pages/user/JobDetailsPage';
import JobMatchDetailsPage from '../pages/user/JobMatchDetailsPage';
import JobsSearchPage from '../pages/user/JobsSearchPage';
import MyApplicationsPage from '../pages/user/MyApplicationsPage';
import ProfilePage from '../pages/user/ProfilePage';
import RecommendedJobsPage from '../pages/user/RecommendedJobsPage';
import ResumeAnalysisPage from '../pages/user/ResumeAnalysisPage';
import ResumeDetailsPage from '../pages/user/ResumeDetailsPage';
import ResumeReviewEditPage from '../pages/user/ResumeReviewEditPage';
import ResumesListPage from '../pages/user/ResumesListPage';
import ResumeUploadPage from '../pages/user/ResumeUploadPage';
import SettingsPage from '../pages/user/SettingsPage';
import SkillGapPage from '../pages/user/SkillGapPage';
import UserDashboardPage from '../pages/user/UserDashboardPage';
import GuestRoute from './GuestRoute';
import ProtectedRoute from './ProtectedRoute';

function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
      </Route>

      {/* Job Seeker Protected Routes */}
      <Route element={<ProtectedRoute allowedRoles={['JobSeeker']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<UserDashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/resumes" element={<ResumesListPage />} />
          <Route path="/resumes/upload" element={<ResumeUploadPage />} />
          <Route path="/resumes/:resumeId" element={<ResumeDetailsPage />} />
          <Route path="/resumes/:resumeId/analysis" element={<ResumeAnalysisPage />} />
          <Route path="/resumes/:resumeId/review" element={<ResumeReviewEditPage />} />
          <Route path="/resume-analysis" element={<ResumeAnalysisPage />} />
          <Route path="/analysis-history" element={<AnalysisHistoryPage />} />
          <Route path="/jobs" element={<JobsSearchPage />} />
          <Route path="/jobs/:jobId" element={<JobDetailsPage />} />
          <Route path="/jobs/:jobId/match" element={<JobMatchDetailsPage />} />
          <Route path="/jobs/:jobId/skill-gap" element={<SkillGapPage />} />
          <Route path="/recommended-jobs" element={<RecommendedJobsPage />} />
          <Route path="/applications" element={<MyApplicationsPage />} />
        </Route>
      </Route>

      {/* Admin Protected Routes */}
      <Route element={<ProtectedRoute allowedRoles={['Admin']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/jobs" element={<AdminJobsListPage />} />
          <Route path="/admin/jobs/new" element={<AdminJobFormPage />} />
          <Route path="/admin/jobs/:jobId" element={<AdminJobDetailsPage />} />
          <Route path="/admin/jobs/:jobId/edit" element={<AdminJobFormPage />} />
          <Route path="/admin/applications" element={<AdminApplicationsPage />} />
          <Route path="/admin/profile" element={<ProfilePage />} />
          <Route path="/admin/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      {/* Fallback 404 */}
      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;
