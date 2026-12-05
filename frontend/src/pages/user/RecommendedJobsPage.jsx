import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getJobRecommendations } from '../../services/jobService';
import { parseApiError } from '../../utils/errorParser';

function getScoreBadgeClass(score) {
  if (score >= 75) return 'text-bg-success';
  if (score >= 50) return 'text-bg-primary';
  if (score >= 30) return 'text-bg-warning text-dark';
  return 'text-bg-secondary';
}

function RecommendedJobsPage() {
  const [data, setData] = useState(null);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [displayResumeId, setDisplayResumeId] = useState('');
  const [minScore, setMinScore] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await getJobRecommendations({
        resumeId: selectedResumeId || null,
        page,
        perPage: 10,
        minScore,
      });
      const payload = res?.data || null;
      setData(payload);
      if (payload?.selected_resume?.resume_id) {
        setDisplayResumeId(String(payload.selected_resume.resume_id));
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load job recommendations.');
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [selectedResumeId, page, minScore]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  if (loading) {
    return <LoadingSpinner label="Computing personalized job recommendations..." />;
  }

  const resumes = data?.resumes || [];
  const recommendations = data?.recommendations || [];
  const pagination = data?.pagination || { page: 1, total_pages: 0, total_items: 0 };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Recommended Jobs</h1>
          <p className="text-muted mb-0">
            Active published roles ranked from highest to lowest compatibility with your analyzed resume.
          </p>
        </div>
        <Link to="/jobs" className="btn btn-outline-primary">
          <i className="bi bi-search me-1" aria-hidden="true" />
          Browse All Jobs
        </Link>
      </div>

      <AlertBanner
        variant="danger"
        message={errorMsg}
        onDismiss={() => setErrorMsg('')}
      />

      {data && !data.has_resume ? (
        <div className="ra-card p-4">
          <EmptyState
            icon="bi-file-earmark-arrow-up"
            title="Upload & Analyze a Resume First"
            description={
              data.message ||
              'You need at least one analyzed resume before we can compute explainable job recommendations.'
            }
            action={
              <Link to="/resumes/upload" className="btn btn-primary">
                Upload Resume Now
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="ra-card p-3 p-md-4">
            <div className="row g-3 align-items-end">
              <div className="col-12 col-md-5">
                <label htmlFor="recResumeSelect" className="form-label small fw-semibold">
                  Match Against Resume
                </label>
                <select
                  id="recResumeSelect"
                  className="form-select"
                  value={displayResumeId}
                  onChange={(e) => {
                    setDisplayResumeId(e.target.value);
                    setSelectedResumeId(e.target.value);
                    setPage(1);
                  }}
                >
                  {resumes.map((r) => (
                    <option key={r.resume_id} value={r.resume_id}>
                      {r.original_file_name} {r.is_primary ? '(Primary)' : ''} —{' '}
                      {r.analysis_summary?.skills_count || 0} skills
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-3">
                <label htmlFor="recMinScore" className="form-label small fw-semibold">
                  Minimum Match %
                </label>
                <select
                  id="recMinScore"
                  className="form-select"
                  value={minScore}
                  onChange={(e) => {
                    setMinScore(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Scores</option>
                  <option value="25">25% and above</option>
                  <option value="50">50% and above</option>
                  <option value="70">70% and above</option>
                  <option value="85">85% and above</option>
                </select>
              </div>
              <div className="col-6 col-md-4 small text-muted">
                <div className="p-2 bg-light rounded border">
                  <i className="bi bi-info-circle text-primary me-1" aria-hidden="true" />
                  {data?.matching_disclaimer ||
                    'Scores reflect deterministic skills, experience & education alignment only.'}
                </div>
              </div>
            </div>
          </div>

          {recommendations.length === 0 ? (
            <div className="ra-card p-4">
              <EmptyState
                icon="bi-briefcase"
                title="No matching jobs found"
                description="No active published jobs matched your current threshold or none have been published yet."
                action={
                  minScore ? (
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      onClick={() => setMinScore('')}
                    >
                      Show All Scores
                    </button>
                  ) : (
                    <Link to="/jobs" className="btn btn-primary">
                      Browse Jobs
                    </Link>
                  )
                }
              />
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {recommendations.map(({ job, match }) => {
                const overall = Math.round(match.overall_match_percent);
                const missingReq = match.skill_gap?.missing_required_skills || [];
                const matched = match.matched_skills || [];
                return (
                  <div key={job.job_id} className="ra-card p-3 p-md-4">
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                      <div className="flex-grow-1">
                        <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                          <span className={`badge fs-6 ${getScoreBadgeClass(overall)}`}>
                            {overall}% Match
                          </span>
                          <h2 className="h5 fw-bold mb-0">
                            <Link
                              to={`/jobs/${job.job_id}`}
                              className="text-decoration-none text-dark"
                            >
                              {job.title}
                            </Link>
                          </h2>
                          <span className="badge text-bg-light border text-dark">
                            {job.work_mode}
                          </span>
                        </div>

                        <div className="small text-muted mb-2">
                          <strong className="text-dark">{job.company_name}</strong> &bull;{' '}
                          {job.location} &bull; {job.category_name} &bull; Required Exp:{' '}
                          {job.min_experience_years}+ yrs
                        </div>

                        <div className="d-flex flex-wrap gap-2 small mb-2">
                          <span className="text-success">
                            <i className="bi bi-check-circle me-1" aria-hidden="true" />
                            Matched ({matched.length}):{' '}
                            {matched
                              .slice(0, 4)
                              .map((s) => s.skill_name)
                              .join(', ') || 'None'}
                          </span>
                          {missingReq.length > 0 && (
                            <span className="text-danger">
                              <i className="bi bi-exclamation-circle me-1" aria-hidden="true" />
                              Missing Required ({missingReq.length}):{' '}
                              {missingReq
                                .slice(0, 4)
                                .map((s) => s.skill_name)
                                .join(', ')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="d-flex flex-wrap flex-md-column gap-2">
                        <Link to={`/jobs/${job.job_id}`} className="btn btn-primary btn-sm">
                          View &amp; Apply
                        </Link>
                        <Link
                          to={`/jobs/${job.job_id}/match?resume_id=${displayResumeId}`}
                          className="btn btn-outline-primary btn-sm"
                        >
                          Match Breakdown
                        </Link>
                        <Link
                          to={`/jobs/${job.job_id}/skill-gap?resume_id=${displayResumeId}`}
                          className="btn btn-outline-secondary btn-sm"
                        >
                          Skill Gap
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}

              {pagination.total_pages > 1 && (
                <div className="ra-card p-3 d-flex justify-content-between align-items-center">
                  <div className="small text-muted">
                    Page <strong>{pagination.page}</strong> of{' '}
                    <strong>{pagination.total_pages}</strong> ({pagination.total_items} jobs)
                  </div>
                  <div className="btn-group">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      disabled={page >= pagination.total_pages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default RecommendedJobsPage;
