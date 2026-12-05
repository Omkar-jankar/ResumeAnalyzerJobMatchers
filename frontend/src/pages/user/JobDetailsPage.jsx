import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  applyForJob,
  calculateJobMatch,
  getPublicJobDetails,
} from '../../services/jobService';
import { listResumes } from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';
import { formatDate, formatDateTime } from '../../utils/formatters';

function formatSalaryLabel(job) {
  if (!job) return 'Not disclosed';
  if (job.salary_range) return job.salary_range;
  if (job.min_salary != null || job.max_salary != null) {
    const min = job.min_salary != null ? Number(job.min_salary).toLocaleString() : '0';
    const max = job.max_salary != null ? Number(job.max_salary).toLocaleString() : 'Open';
    return `${min} – ${max}`;
  }
  return 'Not disclosed';
}

function JobDetailsPage() {
  const { jobId } = useParams();

  const [jobData, setJobData] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [matchData, setMatchData] = useState(null);
  const [coverNote, setCoverNote] = useState('');

  const [loading, setLoading] = useState(true);
  const [calculatingMatch, setCalculatingMatch] = useState(false);
  const [applying, setApplying] = useState(false);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [jobRes, resumesRes] = await Promise.all([
        getPublicJobDetails(jobId),
        listResumes({ page: 1, perPage: 20 }),
      ]);
      setJobData(jobRes?.data || null);

      const allResumes = resumesRes?.data?.resumes || [];
      const analyzedResumes = allResumes.filter((r) => Boolean(r.analysis_summary));
      setResumes(analyzedResumes);

      if (analyzedResumes.length > 0) {
        const primary =
          analyzedResumes.find((r) => r.is_primary) || analyzedResumes[0];
        setSelectedResumeId(String(primary.resume_id));
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load job details.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCalculateMatch = async () => {
    setCalculatingMatch(true);
    setAlertState({ variant: '', message: '', errors: [] });
    try {
      const res = await calculateJobMatch(
        jobId,
        selectedResumeId ? Number(selectedResumeId) : null
      );
      setMatchData(res?.data?.match || null);
    } catch (err) {
      const parsed = parseApiError(err, 'Could not calculate match percentage.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setCalculatingMatch(false);
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (!selectedResumeId) {
      setAlertState({
        variant: 'warning',
        message: 'Please upload and analyze a resume before applying.',
        errors: [],
      });
      return;
    }
    setApplying(true);
    setAlertState({ variant: '', message: '', errors: [] });
    try {
      const res = await applyForJob(jobId, {
        resumeId: Number(selectedResumeId),
        coverNote: coverNote.trim(),
      });
      setAlertState({
        variant: 'success',
        message: res?.message || 'Application submitted successfully.',
        errors: [],
      });
      await loadData();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to submit application.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading job details..." />;
  }

  const job = jobData?.job;
  if (!job) {
    return (
      <div className="ra-card p-4">
        <AlertBanner
          variant="danger"
          message={alertState.message || 'Published job not found.'}
        />
        <Link to="/jobs" className="btn btn-primary btn-sm">
          Back to Browse Jobs
        </Link>
      </div>
    );
  }

  const myApp = jobData?.my_application;
  const hasActiveApplication = Boolean(myApp && myApp.status !== 'Withdrawn');
  const isDeadlinePassed = Boolean(jobData?.is_deadline_passed);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
        <div>
          <Link to="/jobs" className="small text-decoration-none d-inline-block mb-2">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Back to Browse Jobs
          </Link>
          <h1 className="h3 fw-bold mb-1">{job.title}</h1>
          <div className="text-muted">
            <strong className="text-dark">{job.company_name}</strong> &bull; {job.location}{' '}
            &bull; {job.work_mode} &bull; {job.employment_type}
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link
            to={`/jobs/${job.job_id}/match${
              selectedResumeId ? `?resume_id=${selectedResumeId}` : ''
            }`}
            className="btn btn-outline-primary"
          >
            <i className="bi bi-bar-chart-line me-1" aria-hidden="true" />
            Full Match Breakdown
          </Link>
          <Link
            to={`/jobs/${job.job_id}/skill-gap${
              selectedResumeId ? `?resume_id=${selectedResumeId}` : ''
            }`}
            className="btn btn-outline-secondary"
          >
            <i className="bi bi-diagram-3 me-1" aria-hidden="true" />
            Skill Gap Analysis
          </Link>
        </div>
      </div>

      {alertState.message && (
        <AlertBanner
          variant={alertState.variant}
          message={alertState.message}
          errors={alertState.errors}
          onDismiss={() => setAlertState({ variant: '', message: '', errors: [] })}
        />
      )}

      <div className="row g-4">
        <div className="col-12 col-lg-8 d-flex flex-column gap-4">
          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Job Overview</h2>
            <div className="row g-3 small mb-4">
              <div className="col-6 col-md-4">
                <div className="text-muted">Category</div>
                <div className="fw-semibold">{job.category_name}</div>
              </div>
              <div className="col-6 col-md-4">
                <div className="text-muted">Experience Required</div>
                <div className="fw-semibold">
                  {job.min_experience_years}
                  {job.max_experience_years != null
                    ? ` – ${job.max_experience_years}`
                    : '+'}{' '}
                  years
                </div>
              </div>
              <div className="col-6 col-md-4">
                <div className="text-muted">Salary</div>
                <div className="fw-semibold">{formatSalaryLabel(job)}</div>
              </div>
              <div className="col-6 col-md-4">
                <div className="text-muted">Education</div>
                <div className="fw-semibold">
                  {job.required_education || 'Not strictly specified'}
                </div>
              </div>
              <div className="col-6 col-md-4">
                <div className="text-muted">Application Deadline</div>
                <div className="fw-semibold">
                  {job.application_deadline
                    ? formatDate(job.application_deadline)
                    : 'Open'}
                  {isDeadlinePassed && (
                    <span className="badge text-bg-danger ms-2">Closed</span>
                  )}
                </div>
              </div>
              <div className="col-6 col-md-4">
                <div className="text-muted">Posted On</div>
                <div className="fw-semibold">{formatDate(job.created_at)}</div>
              </div>
            </div>

            <h3 className="h6 fw-semibold mb-2">Job Description</h3>
            <p className="text-body mb-4" style={{ whiteSpace: 'pre-line' }}>
              {job.description}
            </p>

            {job.additional_qualifications && (
              <div className="mb-4">
                <h3 className="h6 fw-semibold mb-2">Additional Qualifications</h3>
                <p className="text-muted small mb-0" style={{ whiteSpace: 'pre-line' }}>
                  {job.additional_qualifications}
                </p>
              </div>
            )}

            <div className="row g-3">
              <div className="col-12 col-md-6">
                <h3 className="h6 fw-semibold mb-2">Required Skills</h3>
                {(job.required_skills || []).length === 0 ? (
                  <p className="text-muted small mb-0">No mandatory skills listed.</p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {job.required_skills.map((s) => (
                      <span key={s.skill_id} className="badge text-bg-primary">
                        {s.skill_name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="col-12 col-md-6">
                <h3 className="h6 fw-semibold mb-2">Preferred Skills</h3>
                {(job.preferred_skills || []).length === 0 ? (
                  <p className="text-muted small mb-0">No preferred skills listed.</p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {job.preferred_skills.map((s) => (
                      <span
                        key={s.skill_id}
                        className="badge text-bg-light border text-dark"
                      >
                        {s.skill_name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Quick Match & Application */}
        <div className="col-12 col-lg-4 d-flex flex-column gap-4">
          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Match With Your Resume</h2>
            {resumes.length === 0 ? (
              <div className="alert alert-warning small mb-0">
                <div className="fw-semibold mb-1">No analyzed resume found</div>
                <p className="mb-2">
                  Upload and analyze a PDF or DOCX resume to calculate your match score and apply.
                </p>
                <Link to="/resumes/upload" className="btn btn-sm btn-primary">
                  Upload Resume
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-3">
                  <label htmlFor="detailResumeSelect" className="form-label small fw-semibold">
                    Select Resume
                  </label>
                  <select
                    id="detailResumeSelect"
                    className="form-select"
                    value={selectedResumeId}
                    onChange={(e) => {
                      setSelectedResumeId(e.target.value);
                      setMatchData(null);
                    }}
                  >
                    {resumes.map((r) => (
                      <option key={r.resume_id} value={r.resume_id}>
                        {r.original_file_name} {r.is_primary ? '(Primary)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btn-outline-primary w-100 mb-3"
                  disabled={calculatingMatch}
                  onClick={handleCalculateMatch}
                >
                  {calculatingMatch ? 'Calculating...' : 'Calculate Match %'}
                </button>

                {matchData && (
                  <div className="p-3 bg-light rounded border small">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="fw-semibold">Overall Match</span>
                      <span className="badge text-bg-success fs-6">
                        {Math.round(matchData.overall_match_percent)}%
                      </span>
                    </div>
                    <div className="d-flex justify-content-between text-muted">
                      <span>Required Skills:</span>
                      <span>{Math.round(matchData.required_skill_match_percent)}%</span>
                    </div>
                    <div className="d-flex justify-content-between text-muted">
                      <span>Preferred Skills:</span>
                      <span>{Math.round(matchData.preferred_skill_match_percent)}%</span>
                    </div>
                    <div className="d-flex justify-content-between text-muted">
                      <span>Experience:</span>
                      <span>{Math.round(matchData.experience_match_percent)}%</span>
                    </div>
                    <div className="d-flex justify-content-between text-muted mb-2">
                      <span>Education:</span>
                      <span>{Math.round(matchData.education_match_percent)}%</span>
                    </div>
                    <Link
                      to={`/jobs/${job.job_id}/skill-gap?resume_id=${selectedResumeId}`}
                      className="btn btn-sm btn-link px-0"
                    >
                      Inspect Missing Skills &rarr;
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Job Application</h2>
            {hasActiveApplication ? (
              <div className="alert alert-info small mb-0">
                <div className="fw-semibold mb-1">
                  Already Applied ({myApp.status})
                </div>
                <p className="mb-2">
                  Submitted on {formatDateTime(myApp.applied_at)} using{' '}
                  <strong>{myApp.resume_file_name}</strong>.
                </p>
                <Link to="/applications" className="btn btn-sm btn-outline-primary">
                  Manage in My Applications
                </Link>
              </div>
            ) : isDeadlinePassed ? (
              <div className="alert alert-danger small mb-0">
                The application deadline for this job has passed.
              </div>
            ) : resumes.length === 0 ? (
              <p className="text-muted small mb-0">
                Please upload and analyze a resume above before submitting an application.
              </p>
            ) : (
              <form onSubmit={handleApply} className="d-flex flex-column gap-3">
                {myApp?.status === 'Withdrawn' && (
                  <div className="alert alert-secondary small py-2 mb-0">
                    Your earlier application was withdrawn. You may reapply below.
                  </div>
                )}
                <div>
                  <label htmlFor="coverNoteInput" className="form-label small fw-semibold">
                    Cover Note (Optional)
                  </label>
                  <textarea
                    id="coverNoteInput"
                    rows={4}
                    maxLength={1000}
                    className="form-control"
                    placeholder="Briefly highlight relevant projects or motivation..."
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary w-100"
                  disabled={applying}
                >
                  {applying ? 'Submitting Application...' : 'Apply Now'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default JobDetailsPage;
