import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import { listMyApplications, withdrawApplication } from '../../services/jobService';
import { parseApiError } from '../../utils/errorParser';
import { formatDateTime } from '../../utils/formatters';

const STATUS_BADGES = {
  Applied: 'text-bg-primary',
  'Under Review': 'text-bg-info',
  Shortlisted: 'text-bg-warning text-dark',
  Selected: 'text-bg-success',
  Rejected: 'text-bg-danger',
  Withdrawn: 'text-bg-secondary',
};

const WITHDRAWABLE = new Set(['Applied', 'Under Review', 'Shortlisted']);

function MyApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: 10,
    total_items: 0,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });
  const [withdrawModal, setWithdrawModal] = useState({
    isOpen: false,
    app: null,
    processing: false,
  });

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listMyApplications({
        page,
        perPage: 10,
        status: statusFilter,
      });
      setApplications(res?.data?.applications || []);
      if (res?.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load your job applications.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const handleConfirmWithdraw = async () => {
    if (!withdrawModal.app) return;
    setWithdrawModal((p) => ({ ...p, processing: true }));
    try {
      const res = await withdrawApplication(
        withdrawModal.app.application_id,
        'Withdrawn by job seeker.'
      );
      setAlertState({
        variant: 'success',
        message: res?.message || 'Application withdrawn.',
        errors: [],
      });
      setWithdrawModal({ isOpen: false, app: null, processing: false });
      await loadApplications();
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to withdraw application.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
      setWithdrawModal({ isOpen: false, app: null, processing: false });
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">My Job Applications</h1>
          <p className="text-muted mb-0">
            Track submitted applications, status progression, and match score at application time.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/jobs" className="btn btn-primary">
            <i className="bi bi-search me-1" aria-hidden="true" />
            Browse Jobs
          </Link>
          <Link to="/recommended-jobs" className="btn btn-outline-primary">
            Recommended Jobs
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

      <div className="ra-card p-3 p-md-4">
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-4">
            <label htmlFor="myAppStatusFilter" className="form-label small fw-semibold">
              Filter by Application Status
            </label>
            <select
              id="myAppStatusFilter"
              className="form-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="Applied">Applied</option>
              <option value="Under Review">Under Review</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="Selected">Selected</option>
              <option value="Rejected">Rejected</option>
              <option value="Withdrawn">Withdrawn</option>
            </select>
          </div>
          <div className="col-12 col-md-8 text-md-end small text-muted">
            Showing {applications.length} of {pagination.total_items} application(s)
          </div>
        </div>
      </div>

      <div className="ra-card p-3 p-md-4">
        {loading ? (
          <LoadingSpinner label="Loading your applications..." />
        ) : applications.length === 0 ? (
          <EmptyState
            icon="bi-send-check"
            title="No job applications found"
            description="Browse active openings or check recommended jobs to submit your first application."
            action={
              <Link to="/jobs" className="btn btn-primary">
                Browse Active Jobs
              </Link>
            }
          />
        ) : (
          <div className="d-flex flex-column gap-3">
            {applications.map((app) => {
              const badgeClass = STATUS_BADGES[app.status] || 'text-bg-secondary';
              const canWithdraw = WITHDRAWABLE.has(app.status);
              return (
                <div key={app.application_id} className="border rounded p-3">
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                        <h2 className="h6 fw-bold mb-0">
                          {app.job ? (
                            <Link
                              to={`/jobs/${app.job_id}`}
                              className="text-decoration-none"
                            >
                              {app.job.title}
                            </Link>
                          ) : (
                            `Job #${app.job_id}`
                          )}
                        </h2>
                        <span className={`badge ${badgeClass}`}>{app.status}</span>
                        {app.match_percent_at_apply != null && (
                          <span className="badge text-bg-light border text-dark">
                            Match at Apply: {Math.round(app.match_percent_at_apply)}%
                          </span>
                        )}
                      </div>
                      <div className="small text-muted mb-1">
                        {app.job ? `${app.job.company_name} • ${app.job.location}` : ''}
                      </div>
                      <div className="small text-muted">
                        Resume used: <strong>{app.resume_file_name}</strong> &bull; Applied:{' '}
                        {formatDateTime(app.applied_at)}
                      </div>
                      {app.cover_note && (
                        <div className="small text-muted mt-2 fst-italic">
                          &ldquo;{app.cover_note}&rdquo;
                        </div>
                      )}
                      {app.status_history && app.status_history.length > 0 && (
                        <div className="mt-2 small text-muted">
                          Latest update: {app.status_history[0].remarks} (
                          {formatDateTime(app.status_history[0].changed_at)})
                        </div>
                      )}
                    </div>

                    <div className="d-flex gap-2">
                      <Link
                        to={`/jobs/${app.job_id}`}
                        className="btn btn-sm btn-outline-primary"
                      >
                        View Job
                      </Link>
                      {canWithdraw && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() =>
                            setWithdrawModal({ isOpen: true, app, processing: false })
                          }
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {pagination.total_pages > 1 && (
              <div className="d-flex justify-content-between align-items-center pt-2">
                <div className="small text-muted">
                  Page <strong>{pagination.page}</strong> of{' '}
                  <strong>{pagination.total_pages}</strong>
                </div>
                <div className="btn-group">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={!pagination.has_prev}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={!pagination.has_next}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={withdrawModal.isOpen}
        title="Withdraw Application"
        message={
          withdrawModal.app?.job
            ? `Withdraw your application for "${withdrawModal.app.job.title}" at ${withdrawModal.app.job.company_name}?`
            : 'Withdraw this job application?'
        }
        confirmLabel="Withdraw Application"
        confirmVariant="danger"
        isProcessing={withdrawModal.processing}
        onConfirm={handleConfirmWithdraw}
        onCancel={() =>
          setWithdrawModal({ isOpen: false, app: null, processing: false })
        }
      />
    </div>
  );
}

export default MyApplicationsPage;
