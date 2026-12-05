import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { getJobRecommendations, listMyApplications } from '../../services/jobService';
import { getAccountDetails, getOwnProfile } from '../../services/profileService';
import { getAnalysisHistory, listResumes } from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';
import { calculateProfileCompletion, formatDateTime } from '../../utils/formatters';

function UserDashboardPage() {
  const { user, setUser } = useAuth();
  const [account, setAccount] = useState(null);
  const [resumesSummary, setResumesSummary] = useState({
    totalResumes: 0,
    primaryResume: null,
    latestHistory: [],
  });
  const [jobSummary, setJobSummary] = useState({
    topRecommendations: [],
    totalMatches: 0,
    hasResumeForMatch: false,
    totalApplications: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function loadDashboardData() {
      setLoading(true);
      setErrorMsg('');
      try {
        const [profileRes, accountRes, resumesRes, historyRes, recRes, appRes] =
          await Promise.all([
            getOwnProfile(),
            getAccountDetails(),
            listResumes({ page: 1, perPage: 5 }),
            getAnalysisHistory({ page: 1, perPage: 3 }),
            getJobRecommendations({ page: 1, perPage: 3 }).catch(() => null),
            listMyApplications({ page: 1, perPage: 3 }).catch(() => null),
          ]);
        if (!active) return;
        if (profileRes?.data) setUser(profileRes.data);
        if (accountRes?.data) setAccount(accountRes.data);
        const resumesList = resumesRes?.data?.resumes || [];
        const totalResumes = resumesRes?.data?.pagination?.total_items ?? resumesList.length;
        const primary = resumesList.find((r) => r.is_primary) || resumesList[0] || null;
        setResumesSummary({
          totalResumes,
          primaryResume: primary,
          latestHistory: historyRes?.data?.history || [],
        });

        const recData = recRes?.data || {};
        const appData = appRes?.data || {};
        setJobSummary({
          topRecommendations: recData.recommendations || [],
          totalMatches: recData.pagination?.total_items ?? (recData.recommendations || []).length,
          hasResumeForMatch: Boolean(recData.has_resume),
          totalApplications: appData.pagination?.total_items ?? (appData.applications || []).length,
        });
      } catch (err) {
        if (!active) return;
        const parsed = parseApiError(err, 'Failed to load dashboard details.');
        setErrorMsg(parsed.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboardData();
    return () => {
      active = false;
    };
  }, [setUser]);

  if (loading) {
    return <LoadingSpinner label="Loading your dashboard..." />;
  }

  const completion = calculateProfileCompletion(user);
  const primary = resumesSummary.primaryResume;
  const primaryScore = primary?.analysis_summary?.resume_score;

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">
            Welcome back, {user?.full_name || 'Job Seeker'}
          </h1>
          <p className="text-muted mb-0">
            Manage your profile, upload resumes for skills analysis, and track completeness scores.
          </p>
        </div>
        {account && <StatusBadge isActive={account.is_active} />}
      </div>

      <AlertBanner
        variant="danger"
        message={errorMsg}
        onDismiss={() => setErrorMsg('')}
      />

      {/* KPI Row */}
      <div className="row g-3">
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Profile Completion"
            value={`${completion.percent}%`}
            subtitle={
              completion.missingFields.length === 0
                ? 'All profile fields completed'
                : `${completion.missingFields.length} field(s) remaining`
            }
            icon="bi-person-check"
            variant="primary"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Resumes Uploaded"
            value={resumesSummary.totalResumes}
            subtitle={
              primary
                ? `Primary: ${primary.original_file_name}`
                : 'Upload a PDF or DOCX resume'
            }
            icon="bi-file-earmark-arrow-up"
            variant="secondary"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Resume Score"
            value={primaryScore !== undefined ? `${Math.round(primaryScore)} / 100` : '—'}
            subtitle={
              primary?.analysis_summary
                ? `${primary.analysis_summary.skills_count} skill(s) detected`
                : 'No analyzed resume yet'
            }
            icon="bi-clipboard2-pulse"
            variant="info"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Job Matches"
            value={
              jobSummary.topRecommendations[0]
                ? `${Math.round(
                    jobSummary.topRecommendations[0].match.overall_match_percent
                  )}% Top`
                : jobSummary.totalMatches
            }
            subtitle={`${jobSummary.totalApplications} active application(s)`}
            icon="bi-briefcase"
            variant="success"
          />
        </div>
      </div>

      {/* Profile Completion + Recent Activity */}
      <div className="row g-4">
        <div className="col-12 col-lg-7">
          <div className="ra-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h5 fw-semibold mb-0">Profile Completion</h2>
              <span className="fw-bold text-primary">{completion.percent}%</span>
            </div>
            <div className="progress mb-3" style={{ height: '10px' }}>
              <div
                className="progress-bar"
                role="progressbar"
                style={{ width: `${completion.percent}%` }}
                aria-valuenow={completion.percent}
                aria-valuemin="0"
                aria-valuemax="100"
              />
            </div>
            {completion.missingFields.length > 0 ? (
              <p className="text-muted small mb-3">
                Complete these fields to keep your candidate profile ready:{' '}
                <strong>{completion.missingFields.join(', ')}</strong>.
              </p>
            ) : (
              <p className="text-success small mb-3">
                <i className="bi bi-check-circle me-1" aria-hidden="true" />
                Your profile details are complete.
              </p>
            )}
            <Link to="/profile" className="btn btn-primary btn-sm">
              <i className="bi bi-pencil-square me-1" aria-hidden="true" />
              Update My Profile
            </Link>
          </div>
        </div>

        <div className="col-12 col-lg-5">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">Recent Account Activity</h2>
            <ul className="list-group list-group-flush small">
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span className="text-muted">Account Created</span>
                <span className="fw-medium">{formatDateTime(account?.created_at)}</span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span className="text-muted">Last Sign-In</span>
                <span className="fw-medium">{formatDateTime(account?.last_login_at)}</span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span className="text-muted">Profile Last Updated</span>
                <span className="fw-medium">
                  {formatDateTime(user?.profile?.updated_at)}
                </span>
              </li>
              {resumesSummary.latestHistory[0] && (
                <li className="list-group-item px-0 d-flex justify-content-between">
                  <span className="text-muted">Latest Resume Analysis</span>
                  <span className="fw-medium">
                    {formatDateTime(resumesSummary.latestHistory[0].recorded_at)}
                  </span>
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>

      {/* Resume Analysis & Job Matching Summary */}
      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <div className="ra-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h5 fw-semibold mb-0">Resume Analysis Summary</h2>
              {primary && (
                <span className="badge text-bg-primary">
                  Score: {Math.round(primaryScore || 0)}/100
                </span>
              )}
            </div>
            {primary ? (
              <>
                <p className="text-muted small mb-3">
                  Primary resume <strong>{primary.original_file_name}</strong> has{' '}
                  <strong>{primary.analysis_summary?.skills_count || 0}</strong> extracted
                  skills. Review extracted details or upload an updated version anytime.
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <Link
                    to={`/resumes/${primary.resume_id}/analysis`}
                    className="btn btn-primary btn-sm"
                  >
                    View Analysis
                  </Link>
                  <Link
                    to={`/resumes/${primary.resume_id}/review`}
                    className="btn btn-outline-primary btn-sm"
                  >
                    Review &amp; Edit
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="text-muted small mb-3">
                  Upload a PDF or DOCX resume to extract skills, education, work
                  experience, projects, and receive completeness suggestions.
                </p>
                <Link to="/resumes/upload" className="btn btn-primary btn-sm">
                  Upload Your Resume
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="ra-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h5 fw-semibold mb-0">Job Matching Summary</h2>
              <span className="badge text-bg-success">
                {jobSummary.totalMatches} Role(s) Scored
              </span>
            </div>
            {jobSummary.topRecommendations.length > 0 ? (
              <>
                <p className="text-muted small mb-2">
                  Top matched opening:{' '}
                  <strong className="text-dark">
                    {jobSummary.topRecommendations[0].job.title}
                  </strong>{' '}
                  at {jobSummary.topRecommendations[0].job.company_name} (
                  <strong>
                    {Math.round(
                      jobSummary.topRecommendations[0].match.overall_match_percent
                    )}
                    %
                  </strong>{' '}
                  match).
                </p>
                <div className="d-flex flex-wrap gap-2 mt-3">
                  <Link to="/recommended-jobs" className="btn btn-primary btn-sm">
                    View Recommendations
                  </Link>
                  <Link to="/jobs" className="btn btn-outline-primary btn-sm">
                    Browse All Jobs
                  </Link>
                  <Link to="/applications" className="btn btn-outline-secondary btn-sm">
                    My Applications ({jobSummary.totalApplications})
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="text-muted small mb-3">
                  {jobSummary.hasResumeForMatch
                    ? 'No active published jobs matched yet. Browse available openings.'
                    : 'Upload and analyze a resume to unlock personalized job compatibility scores and skill gap reports.'}
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <Link to="/jobs" className="btn btn-primary btn-sm">
                    Browse Active Jobs
                  </Link>
                  <Link to="/recommended-jobs" className="btn btn-outline-primary btn-sm">
                    Recommended Jobs
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="ra-card p-4">
        <h2 className="h5 fw-semibold mb-3">Quick Actions</h2>
        <div className="row g-3">
          <div className="col-12 col-md-4">
            <Link
              to="/resumes/upload"
              className="btn btn-outline-secondary w-100 text-start p-3 h-100"
            >
              <div className="fw-semibold text-dark">
                <i className="bi bi-cloud-arrow-up text-primary me-2" aria-hidden="true" />
                Upload Resume
              </div>
              <div className="small text-muted mt-1">
                Upload PDF or DOCX for automated parsing and skills analysis
              </div>
            </Link>
          </div>
          <div className="col-12 col-md-4">
            <Link
              to="/profile"
              className="btn btn-outline-secondary w-100 text-start p-3 h-100"
            >
              <div className="fw-semibold text-dark">
                <i className="bi bi-person-lines-fill text-primary me-2" aria-hidden="true" />
                Edit Profile
              </div>
              <div className="small text-muted mt-1">
                Update headline, location, experience, and contact info
              </div>
            </Link>
          </div>
          <div className="col-12 col-md-4">
            <Link
              to="/settings"
              className="btn btn-outline-secondary w-100 text-start p-3 h-100"
            >
              <div className="fw-semibold text-dark">
                <i className="bi bi-key text-primary me-2" aria-hidden="true" />
                Change Password
              </div>
              <div className="small text-muted mt-1">
                Update your account password and mobile number
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserDashboardPage;
