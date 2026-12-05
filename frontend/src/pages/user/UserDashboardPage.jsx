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

function getScoreColorClass(score) {
  if (score >= 75) return 'bg-success';
  if (score >= 50) return 'bg-primary';
  return 'bg-warning';
}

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
            getAnalysisHistory({ page: 1, perPage: 5 }),
            getJobRecommendations({ page: 1, perPage: 5 }).catch(() => null),
            listMyApplications({ page: 1, perPage: 5 }).catch(() => null),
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
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (completion.percent / 100) * ringCircumference;

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">
            Welcome back, {user?.full_name || 'Job Seeker'}
          </h1>
          <p className="text-muted mb-0">
            Manage your profile, analyze resume completeness, inspect job compatibility scores, and track applications.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          {account && <StatusBadge isActive={account.is_active} />}
          <Link to="/resumes/upload" className="btn btn-primary btn-sm">
            <i className="bi bi-cloud-arrow-up me-1" aria-hidden="true" />
            Upload Resume
          </Link>
        </div>
      </div>

      <AlertBanner
        variant="danger"
        message={errorMsg}
        onDismiss={() => setErrorMsg('')}
      />

      {/* Horizontal KPI Cards Row (4 columns on desktop) */}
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

      {/* Main Desktop Multi-Column Workspace */}
      <div className="row g-4">
        {/* Left 8-Column Analytics & Job Recommendations Table */}
        <div className="col-12 col-xl-8 d-flex flex-column gap-4">
          <div className="ra-card p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h2 className="h5 fw-semibold mb-0">Top Job Match Compatibility</h2>
                <p className="text-muted small mb-0">
                  Ranked compatibility against active jobs ({jobSummary.totalMatches} scored)
                </p>
              </div>
              <div className="d-flex gap-2">
                <Link to="/recommended-jobs" className="btn btn-primary btn-sm">
                  View All Recommendations
                </Link>
                <Link to="/jobs" className="btn btn-outline-secondary btn-sm">
                  Browse Jobs
                </Link>
              </div>
            </div>

            {jobSummary.topRecommendations.length > 0 ? (
              <div className="table-responsive">
                <table className="table table-hover align-middle ra-table mb-0">
                  <thead>
                    <tr>
                      <th>Role &amp; Company</th>
                      <th>Work Mode</th>
                      <th style={{ minWidth: '180px' }}>Match Score</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobSummary.topRecommendations.map((rec) => {
                      const pct = Math.round(rec.match?.overall_match_percent || 0);
                      return (
                        <tr key={rec.job.job_id}>
                          <td>
                            <div className="fw-semibold text-dark">{rec.job.title}</div>
                            <div className="small text-muted">
                              {rec.job.company_name} &middot; {rec.job.location}
                            </div>
                          </td>
                          <td>
                            <span className="badge text-bg-light border text-dark">
                              {rec.job.work_mode || 'On-site'}
                            </span>
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <div className="ra-chart-track flex-grow-1">
                                <div
                                  className={`ra-chart-fill ${getScoreColorClass(pct)}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="fw-bold small ra-tabular-nums">{pct}%</span>
                            </div>
                          </td>
                          <td className="text-end">
                            <div className="btn-group btn-group-sm">
                              <Link
                                to={`/jobs/${rec.job.job_id}/match`}
                                className="btn btn-outline-primary"
                              >
                                Match
                              </Link>
                              <Link
                                to={`/jobs/${rec.job.job_id}/skill-gap`}
                                className="btn btn-outline-secondary"
                              >
                                Skill Gap
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 bg-light rounded-3 border text-center">
                <p className="text-muted small mb-3">
                  {jobSummary.hasResumeForMatch
                    ? 'No active published jobs matched yet. Browse available openings to calculate scores.'
                    : 'Upload and analyze a resume to unlock personalized job compatibility scores and skill gap reports.'}
                </p>
                <div className="d-flex flex-wrap justify-content-center gap-2">
                  {!primary && (
                    <Link to="/resumes/upload" className="btn btn-primary btn-sm">
                      Upload Your Resume
                    </Link>
                  )}
                  <Link to="/jobs" className="btn btn-outline-primary btn-sm">
                    Browse Active Jobs
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Resume Score History Chart Card */}
          <div className="ra-card p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h2 className="h5 fw-semibold mb-0">Resume Analysis &amp; Score Trend</h2>
                <p className="text-muted small mb-0">
                  {primary
                    ? `Primary resume: ${primary.original_file_name}`
                    : 'Upload a PDF or DOCX resume to track score improvements'}
                </p>
              </div>
              {primary && (
                <div className="d-flex gap-2">
                  <Link
                    to={`/resumes/${primary.resume_id}/analysis`}
                    className="btn btn-outline-primary btn-sm"
                  >
                    Full Analysis
                  </Link>
                  <Link
                    to={`/resumes/${primary.resume_id}/review`}
                    className="btn btn-outline-secondary btn-sm"
                  >
                    Review &amp; Edit
                  </Link>
                </div>
              )}
            </div>

            {resumesSummary.latestHistory.length > 0 ? (
              <div className="d-flex flex-column gap-3">
                {resumesSummary.latestHistory.map((item) => {
                  const score = Math.round(item.resume_score || 0);
                  return (
                    <div key={item.history_id}>
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="fw-medium text-truncate me-2">
                          {item.resume_file_name || `Resume #${item.resume_id}`}
                          <span className="text-muted fw-normal ms-2">
                            ({item.skills_count} skills &middot; {formatDateTime(item.recorded_at)})
                          </span>
                        </span>
                        <span className="fw-bold ra-tabular-nums">{score}/100</span>
                      </div>
                      <div className="ra-chart-track">
                        <div
                          className={`ra-chart-fill ${getScoreColorClass(score)}`}
                          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-muted small mb-0">
                No resume analysis history recorded yet. Upload a resume to generate your first score breakdown.
              </p>
            )}
          </div>
        </div>

        {/* Right 4-Column Profile & Activity Sidebar */}
        <div className="col-12 col-xl-4 d-flex flex-column gap-4">
          <div className="ra-card p-4">
            <div className="d-flex align-items-center gap-3 mb-3">
              <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
                <circle
                  cx="42"
                  cy="42"
                  r={ringRadius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="8"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={ringRadius}
                  fill="none"
                  stroke="#0d6efd"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 42 42)"
                />
                <text
                  x="42"
                  y="46"
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="700"
                  fill="#0f172a"
                >
                  {completion.percent}%
                </text>
              </svg>
              <div>
                <h2 className="h5 fw-semibold mb-1">Profile Completion</h2>
                <div className="small text-muted">
                  {completion.missingFields.length === 0
                    ? 'Profile complete and ready'
                    : `${completion.missingFields.length} field(s) remaining`}
                </div>
              </div>
            </div>

            {completion.missingFields.length > 0 ? (
              <p className="text-muted small mb-3">
                Missing: <strong>{completion.missingFields.join(', ')}</strong>
              </p>
            ) : (
              <p className="text-success small mb-3">
                <i className="bi bi-check-circle me-1" aria-hidden="true" />
                Your profile details are complete.
              </p>
            )}
            <Link to="/profile" className="btn btn-primary btn-sm w-100">
              <i className="bi bi-pencil-square me-1" aria-hidden="true" />
              Update My Profile
            </Link>
          </div>

          <div className="ra-card p-4">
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
                <span className="text-muted">Profile Updated</span>
                <span className="fw-medium">
                  {formatDateTime(user?.profile?.updated_at)}
                </span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span className="text-muted">My Applications</span>
                <Link to="/applications" className="fw-semibold text-decoration-none">
                  {jobSummary.totalApplications} tracked
                </Link>
              </li>
            </ul>
          </div>

          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Quick Actions</h2>
            <div className="d-grid gap-2">
              <Link to="/resumes/upload" className="btn btn-outline-primary text-start">
                <i className="bi bi-cloud-arrow-up me-2" aria-hidden="true" />
                Upload PDF / DOCX Resume
              </Link>
              <Link to="/recommended-jobs" className="btn btn-outline-secondary text-start">
                <i className="bi bi-stars me-2" aria-hidden="true" />
                Explore Matched Jobs
              </Link>
              <Link to="/settings" className="btn btn-outline-secondary text-start">
                <i className="bi bi-key me-2" aria-hidden="true" />
                Account &amp; Password Settings
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserDashboardPage;
