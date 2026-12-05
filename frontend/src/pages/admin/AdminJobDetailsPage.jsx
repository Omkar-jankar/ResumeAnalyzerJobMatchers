import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import {
  adminActivateJob,
  adminDeactivateJob,
  adminDeleteJob,
  adminGetJobDetails,
} from '../../services/jobService';
import { parseApiError } from '../../utils/errorParser';
import { formatDate } from '../../utils/formatters';

function AdminJobDetailsPage() {
  const { jobId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [alertState, setAlertState] = useState(() =>
    location.state?.flashMessage
      ? { variant: 'success', message: location.state.flashMessage, errors: [] }
      : { variant: '', message: '', errors: [] }
  );

  const loadJob = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminGetJobDetails(jobId);
      setJob(res?.data?.job || null);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load job details.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const handleToggleActive = async () => {
    if (!job) return;
    setBusy(true);
    try {
      const res = job.is_active
        ? await adminDeactivateJob(job.job_id)
        : await adminActivateJob(job.job_id);
      setJob(res?.data?.job || job);
      setAlertState({
        variant: 'success',
        message: res?.message || 'Job status updated.',
        errors: [],
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to update job status.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await adminDeleteJob(jobId);
      navigate('/admin/jobs', { replace: true });
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to delete job.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
      setShowDelete(false);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading job details..." />;
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">{job?.title || 'Job Details'}</h1>
          <p className="text-muted mb-0">
            {job?.company_name} &bull; {job?.category_name}
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/admin/jobs" className="btn btn-outline-secondary">
            Back to Jobs
          </Link>
          {job && (
            <>
              <Link to={`/admin/jobs/${job.job_id}/edit`} className="btn btn-primary">
                Edit Job
              </Link>
              <Link
                to={`/admin/applications?job_id=${job.job_id}`}
                className="btn btn-outline-info"
              >
                Applications ({job.applications_count ?? 0})
              </Link>
            </>
          )}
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

      {job && (
        <>
          <div className="ra-card p-4">
            <div className="row g-3 small mb-3">
              <div className="col-6 col-md-3">
                <div className="text-muted">Status</div>
                <div className="d-flex align-items-center gap-2 mt-1">
                  <StatusBadge isActive={job.is_active} />
                  <span className="fw-semibold">{job.job_status}</span>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted">Location &amp; Mode</div>
                <div className="fw-semibold mt-1">
                  {job.location} ({job.work_mode})
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted">Experience Required</div>
                <div className="fw-semibold mt-1">
                  {job.min_experience_years}
                  {job.max_experience_years ? ` – ${job.max_experience_years}` : '+'} yrs
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted">Application Deadline</div>
                <div className="fw-semibold mt-1">
                  {job.application_deadline ? formatDate(job.application_deadline) : 'Open'}
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted">Employment Type</div>
                <div className="fw-semibold mt-1">{job.employment_type}</div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted">Salary</div>
                <div className="fw-semibold mt-1">
                  {job.salary_range || 'Not specified'}
                </div>
              </div>
              <div className="col-12 col-md-6">
                <div className="text-muted">Education Requirement</div>
                <div className="fw-semibold mt-1">
                  {job.required_education || 'Not specified'}
                </div>
              </div>
            </div>

            <hr />

            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className={`btn btn-sm ${
                  job.is_active ? 'btn-outline-warning' : 'btn-outline-success'
                }`}
                disabled={busy}
                onClick={handleToggleActive}
              >
                {job.is_active ? 'Deactivate Job' : 'Activate Job'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger ms-auto"
                disabled={busy}
                onClick={() => setShowDelete(true)}
              >
                Delete Job
              </button>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h5 fw-semibold mb-3">Required Skills</h2>
                <div className="d-flex flex-wrap gap-2">
                  {(job.required_skills || []).length === 0 ? (
                    <span className="small text-muted">None specified.</span>
                  ) : (
                    job.required_skills.map((s) => (
                      <span key={s.skill_id} className="badge text-bg-primary px-3 py-2">
                        {s.skill_name}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h5 fw-semibold mb-3">Preferred Skills</h2>
                <div className="d-flex flex-wrap gap-2">
                  {(job.preferred_skills || []).length === 0 ? (
                    <span className="small text-muted">None specified.</span>
                  ) : (
                    job.preferred_skills.map((s) => (
                      <span key={s.skill_id} className="badge text-bg-info px-3 py-2">
                        {s.skill_name}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-2">Job Description</h2>
            <p className="text-secondary mb-3" style={{ whiteSpace: 'pre-line' }}>
              {job.description}
            </p>
            {job.additional_qualifications && (
              <>
                <h3 className="h6 fw-semibold mb-1">Additional Qualifications</h3>
                <p className="text-muted small mb-0" style={{ whiteSpace: 'pre-line' }}>
                  {job.additional_qualifications}
                </p>
              </>
            )}
          </div>
        </>
      )}

      <ConfirmModal
        isOpen={showDelete}
        title="Delete Job Posting"
        message="Are you sure you want to permanently delete this job?"
        confirmLabel="Delete Job"
        confirmVariant="danger"
        isProcessing={busy}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </div>
  );
}

export default AdminJobDetailsPage;
