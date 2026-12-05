import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../context/AuthContext';
import AnalysisHistoryPage from '../pages/user/AnalysisHistoryPage';
import ResumeAnalysisPage from '../pages/user/ResumeAnalysisPage';
import ResumeReviewEditPage from '../pages/user/ResumeReviewEditPage';
import ResumesListPage from '../pages/user/ResumesListPage';
import ResumeUploadPage from '../pages/user/ResumeUploadPage';
import * as resumeService from '../services/resumeService';

vi.mock('../services/resumeService', () => ({
  uploadResume: vi.fn(),
  listResumes: vi.fn(),
  getResumeDetails: vi.fn(),
  downloadResumeFile: vi.fn(),
  deleteResume: vi.fn(),
  setPrimaryResume: vi.fn(),
  reprocessResume: vi.fn(),
  getResumeAnalysis: vi.fn(),
  saveResumeAnalysis: vi.fn(),
  getAnalysisHistory: vi.fn(),
  getSkillsCatalog: vi.fn(),
}));

const AUTH_MOCK = {
  user: { user_id: 2, full_name: 'Jane Doe', email: 'jane@example.com', role: 'JobSeeker' },
  isAuthenticated: true,
  isLoading: false,
  sessionMessage: '',
  clearSessionMessage: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  refreshUser: vi.fn(),
  setUser: vi.fn(),
};

function renderPage(ui, initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthContext.Provider value={AUTH_MOCK}>{ui}</AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('Phase 5 Resume UI pages', () => {
  it('validates unsupported file extension on ResumeUploadPage', async () => {
    renderPage(<ResumeUploadPage />);
    const input = screen.getByLabelText(/Resume file input/i);
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });

    fireEvent.change(input, { target: { files: [badFile] } });

    expect(
      await screen.findByText(/Unsupported file type\. Please choose a \.pdf or \.docx/i)
    ).toBeInTheDocument();
  });

  it('renders empty state on ResumesListPage when no resumes exist', async () => {
    resumeService.listResumes.mockResolvedValueOnce({
      success: true,
      data: { resumes: [], pagination: { page: 1, per_page: 10, total_items: 0, total_pages: 0 } },
    });

    renderPage(<ResumesListPage />);
    expect(await screen.findByText(/No resumes uploaded yet/i)).toBeInTheDocument();
  });

  it('displays score breakdown, skills, and suggestions on ResumeAnalysisPage', async () => {
    resumeService.listResumes.mockResolvedValueOnce({
      success: true,
      data: {
        resumes: [{ resume_id: 7, original_file_name: 'jane_cv.pdf', is_primary: true }],
        pagination: { page: 1, per_page: 25, total_items: 1, total_pages: 1 },
      },
    });
    resumeService.getResumeAnalysis.mockResolvedValueOnce({
      success: true,
      data: {
        resume: { resume_id: 7, original_file_name: 'jane_cv.pdf', is_primary: true },
        analysis: {
          analysis_id: 1,
          resume_id: 7,
          resume_score: 78,
          is_manually_edited: false,
          extraction_status: 'Completed',
          total_experience_years: 2.5,
          uncertain_fields: [],
          suggestions: ['Add relevant technical certifications if available.'],
          score_breakdown: {
            personal_info: { earned: 20, max: 20 },
            education: { earned: 15, max: 15 },
            skills: { earned: 20, max: 25 },
            experience: { earned: 15, max: 20 },
            projects: { earned: 8, max: 12 },
            certifications: { earned: 0, max: 8 },
            scoring_note:
              'This score measures resume section completeness only and does not predict employability or hiring probability.',
          },
          personal_info: {
            full_name: 'Jane Doe',
            email: 'jane@example.com',
            mobile_number: '+15551234567',
            location: 'Seattle, WA',
          },
          skills: [
            { skill_id: 1, skill_name: 'Python', skill_category: 'Programming Language' },
            { skill_id: 2, skill_name: 'React.js', skill_category: 'Framework' },
          ],
          education: [{ education_id: 1, degree: 'B.Sc Computer Science', institution: 'UW' }],
          experience: [{ experience_id: 1, job_title: 'Developer', company_name: 'Acme' }],
          projects: [],
          certifications: [],
        },
      },
    });

    renderPage(
      <Routes>
        <Route path="/resumes/:resumeId/analysis" element={<ResumeAnalysisPage />} />
      </Routes>,
      '/resumes/7/analysis'
    );

    expect(await screen.findByText('78')).toBeInTheDocument();
    expect(screen.getByText('Python')).toBeInTheDocument();
    expect(screen.getByText('React.js')).toBeInTheDocument();
    expect(
      screen.getByText(/This score measures resume section completeness only/i)
    ).toBeInTheDocument();
  });

  it('submits manual review corrections on ResumeReviewEditPage', async () => {
    resumeService.getResumeAnalysis.mockResolvedValueOnce({
      success: true,
      data: {
        resume: { resume_id: 7, original_file_name: 'jane_cv.pdf' },
        analysis: {
          resume_score: 65,
          is_manually_edited: false,
          total_experience_years: 1,
          original_extracted: {
            personal_info: { full_name: 'Jane D.' },
            resume_score: 65,
            skills: [],
          },
          personal_info: { full_name: 'Jane D.', email: 'jane@example.com' },
          skills: [{ skill_id: 1, skill_name: 'Python', skill_category: 'Programming Language' }],
          education: [],
          experience: [],
          projects: [],
          certifications: [],
        },
      },
    });
    resumeService.getSkillsCatalog.mockResolvedValueOnce({
      success: true,
      data: { skills: [{ skill_id: 1, skill_name: 'Python', skill_category: 'Programming Language' }] },
    });
    resumeService.saveResumeAnalysis.mockResolvedValueOnce({
      success: true,
      message: 'Corrected resume analysis saved successfully.',
      data: {
        resume: { resume_id: 7, original_file_name: 'jane_cv.pdf' },
        analysis: {
          resume_score: 70,
          is_manually_edited: true,
          total_experience_years: 1,
          original_extracted: { personal_info: { full_name: 'Jane D.' }, resume_score: 65, skills: [] },
          personal_info: { full_name: 'Jane Doe', email: 'jane@example.com' },
          skills: [{ skill_id: 1, skill_name: 'Python', skill_category: 'Programming Language' }],
          education: [],
          experience: [],
          projects: [],
          certifications: [],
        },
      },
    });

    renderPage(
      <Routes>
        <Route path="/resumes/:resumeId/review" element={<ResumeReviewEditPage />} />
      </Routes>,
      '/resumes/7/review'
    );

    const nameInput = await screen.findByLabelText(/Full Name/i);
    fireEvent.change(nameInput, { target: { value: 'Jane Doe' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Corrected Resume Data/i }));

    await waitFor(() => {
      expect(resumeService.saveResumeAnalysis).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText(/Corrected resume analysis saved successfully/i)
    ).toBeInTheDocument();
  });

  it('renders analysis history rows on AnalysisHistoryPage', async () => {
    resumeService.getAnalysisHistory.mockResolvedValueOnce({
      success: true,
      data: {
        history: [
          {
            history_id: 11,
            resume_id: 7,
            resume_file_name: 'jane_cv.pdf',
            resume_score: 82,
            skills_count: 6,
            experience_years: 3,
            snapshot: { is_manually_edited: true },
            recorded_at: '2026-06-01T10:00:00',
          },
        ],
        pagination: { page: 1, per_page: 10, total_items: 1, total_pages: 1 },
      },
    });

    renderPage(<AnalysisHistoryPage />);
    expect(await screen.findByText('jane_cv.pdf')).toBeInTheDocument();
    expect(screen.getByText('82 / 100')).toBeInTheDocument();
    expect(screen.getByText('Manual Review')).toBeInTheDocument();
  });
});
