import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  adminGetApplicationDetails,
  adminListApplications,
  adminUpdateApplicationStatus,
} from '../../services/jobService';
import { parseApiError } from '../../utils/errorParser';
import { formatDateTime } from '../../utils/formatters';

const APP_STATUSES = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Rejected',
  'Selected',
  'Withdrawn',
];

function getStatusBadgeClass(status) {
  switch (status) {
    case 'Selected':
      return 'text-bg-success';
    case 'Shortlisted':
      return 'text-bg-primary';
    case 'Under Review':
      return 'text-bg-info';
    case 'Rejected':
      return 'text-bg-danger';
    case 'Withdrawn':
      return 'text-bg-secondary';
    default:
      return 'text-bg-light border text-dark';
  }
}

function AdminApplicationsPage() {
  const [searchParams] = useSearchParams();
  const initialJobId = searchParams.get('job_id') || '';

  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: 10,
    total_items: 0,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [jobIdFilter, setJobIdFilter] = useState(initialJobId);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const [detailModal, setDetailModal] = useState({
    isOpen: false,
    loading: false,
    application: null,
  });

  const [statusModal, setStatusModal] = useState({
    isOpen: false,
    application: null,
    newStatus: 'Under Review',
    remarks: '',
    saving: false,
  });

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminListApplications({
        page,
        perPage: 10,
        search: searchQuery,
        status: statusFilter,
        jobId: jobIdFilter,
      });
      setApplications(res?.data?.applications || []);
      if (res?.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load job applications.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter, jobIdFilter]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const handleViewApplicant = async (applicationId) => {
    setDetailModal({ isOpen: true, loading: true, application: null });
    try {
      const res = await adminGetApplicationDetails(applicationId);
      setDetailModal({
        isOpen: true,
        loading: false,
        application: res?.data?.application || null,
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load applicant details.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
      setDetailModal({ isOpen: false, loading: false, application: null });
    }
  };

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    if (!statusModal.application) return;
    setStatusModal((p) => ({ ...p, saving: true }));
    try {
      const res = await adminUpdateApplicationStatus(
        statusModal.application.application_id,
        {
          status: statusModal.newStatus,
          remarks: statusModal.remarks.trim(),
        }
      );
      setAlertState({
        variant: 'success',
        message: res?.message || 'Application status updated.',
        errors: [],
      });
      setStatusModal({
        isOpen: false,
        application: null,
        newStatus: 'Under Review',
        remarks: '',
        saving: false,
      });
      await loadApplications();
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to update application status.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
      setStatusModal((p) => ({ ...p, saving: false }));
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h1 className="h3 fw-bold mb-1">Applications Management</h1>
        <p className="text-muted mb-0">
          Review job seeker applications, inspect match percentages, and update hiring pipeline statuses.
        </p>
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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearchQuery(searchInput.trim());
          }}
          className="row g-3 align-items-end"
        >
          <div className="col-md-5">
            <label htmlFor="adminAppSearch" className="form-label small fw-semibold">
              Search Applicant, Email or Job Title
            </label>
            <input
              id="adminAppSearch"
              type="text"
              className="form-control"
              placeholder="Search name, email, job, company..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="col-md-3">
            <label htmlFor="adminAppStatusFilter" className="form-label small fw-semibold">
              Status Filter
            </label>
            <select
              id="adminAppStatusFilter"
              className="form-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              {APP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-4 d-flex gap-2">
            <button type="submit" className="btn btn-primary flex-grow-1">
              Search
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => {
                setSearchInput('');
                setSearchQuery('');
                setStatusFilter('');
                setJobIdFilter('');
                setPage(1);
              }}
            >
              Reset
            </button>
          </div>
        </form>
      </div>

      <div className="ra-card p-3 p-md-4">
        {loading ? (
          <LoadingSpinner label="Loading job applications..." />
        ) : applications.length === 0 ? (
          <EmptyState
            icon="bi-inbox"
            title="No applications found"
            description="No submitted job applications match your current filter."
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle ra-table">
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Job &amp; Company</th>
                    <th>Resume</th>
                    <th>Match %</th>
                    <th>Status</th>
                    <th>Applied At</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((app) => (
                    <tr key={app.application_id}>
                      <td>
                        <div className="fw-semibold">{app.applicant?.full_name}</div>
                        <div className="small text-muted">{app.applicant?.email}</div>
                      </td>
                      <td>
                        <div className="fw-semibold">{app.job?.title}</div>
                        <div className="small text-muted">{app.job?.company_name}</div>
                      </td>
                      <td className="small">{app.resume_file_name}</td>
                      <td>
                        {app.match_percent_at_apply !== null ? (
                          <span className="fw-semibold text-primary">
                            {Math.round(app.match_percent_at_apply)}%
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <span className={`badge ${getStatusBadgeClass(app.status)}`}>
                          {app.status}
                        </span>
                      </td>
                      <td className="small text-muted">{formatDateTime(app.applied_at)}</td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleViewApplicant(app.application_id)}
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() =>
                              setStatusModal({
                                isOpen: true,
                                application: app,
                                newStatus: app.status,
                                remarks: '',
                                saving: false,
                              })
                            }
                          >
                            Update Status
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2">
              <div className="small text-muted">
                Page <strong>{pagination.page}</strong> of{' '}
                <strong>{Math.max(pagination.total_pages, 1)}</strong> (
                {pagination.total_items} applications)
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
          </>
        )}
      </div>

      {/* Applicant Detail Modal */}
      {detailModal.isOpen && (
        <>
          <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true">
            <div className="modal-dialog modal-lg modal-dialog-scrollable">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">Applicant &amp; Match Details</h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    onClick={() =>
                      setDetailModal({ isOpen: false, loading: false, application: null })
                    }
                  />
                </div>
                <div className="modal-body">
                  {detailModal.loading ? (
                    <LoadingSpinner label="Loading applicant profile..." />
                  ) : (
                    detailModal.application && (
                      <div className="d-flex flex-column gap-3 small">
                        <div className="row g-2">
                          <div className="col-md-6">
                            <strong>Applicant:</strong> {detailModal.application.applicant?.full_name}
                          </div>
                          <div className="col-md-6">
                            <strong>Email:</strong> {detailModal.application.applicant?.email}
                          </div>
                          <div className="col-md-6">
                            <strong>Applied For:</strong> {detailModal.application.job?.title}
                          </div>
                          <div className="col-md-6">
                            <strong>Match % at Apply:</strong>{' '}
                            {detailModal.application.match_percent_at_apply ?? '—'}%
                          </div>
                        </div>

                        {detailModal.application.cover_note && (
                          <div className="bg-light p-3 rounded">
                            <strong>Cover Note:</strong>
                            <div className="mt-1">{detailModal.application.cover_note}</div>
                          </div>
                        )}

                        {detailModal.application.resume_analysis && (
                          <div className="border rounded p-3">
                            <strong>Resume Skills:</strong>
                            <div className="d-flex flex-wrap gap-1 mt-2">
                              {(detailModal.application.resume_analysis.skills || []).map((s) => (
                                <span key={s.skill_id} className="badge text-bg-light border text-dark">
                                  {s.skill_name}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {Array.isArray(detailModal.application.status_history) && (
                          <div>
                            <strong>Status History:</strong>
                            <ul className="list-group list-group-flush mt-2">
                              {detailModal.application.status_history.map((h) => (
                                <li key={h.history_id} className="list-group-item px-0">
                                  <span className="fw-semibold">{h.new_status}</span>
                                  {h.previous_status ? ` (from ${h.previous_status})` : ''} &bull;{' '}
                                  {formatDateTime(h.changed_at)}
                                  {h.remarks ? ` — ${h.remarks}` : ''}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
                <div className="modal-footer bg-light">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      setDetailModal({ isOpen: false, loading: false, application: null })
                    }
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show" />
        </>
      )}

      {/* Update Status Modal */}
      {statusModal.isOpen && statusModal.application && (
        <>
          <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true">
            <div className="modal-dialog modal-dialog-centered">
              <form onSubmit={handleSaveStatus} className="modal-content border-0 shadow">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">Update Application Status</h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    disabled={statusModal.saving}
                    onClick={() =>
                      setStatusModal({
                        isOpen: false,
                        application: null,
                        newStatus: 'Under Review',
                        remarks: '',
                        saving: false,
                      })
                    }
                  />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div className="small text-muted">
                    Applicant: <strong>{statusModal.application.applicant?.full_name}</strong> for{' '}
                    <strong>{statusModal.application.job?.title}</strong>
                  </div>
                  <div>
                    <label htmlFor="modalNewStatus" className="form-label small fw-semibold">
                      New Status
                    </label>
                    <select
                      id="modalNewStatus"
                      className="form-select"
                      value={statusModal.newStatus}
                      onChange={(e) =>
                        setStatusModal((p) => ({ ...p, newStatus: e.target.value }))
                      }
                    >
                      {APP_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="modalStatusRemarks" className="form-label small fw-semibold">
                      Remarks (Optional)
                    </label>
                    <textarea
                      id="modalStatusRemarks"
                      rows="3"
                      className="form-control"
                      placeholder="Add interview feedback or status notes..."
                      value={statusModal.remarks}
                      onChange={(e) =>
                        setStatusModal((p) => ({ ...p, remarks: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div className="modal-footer bg-light">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={statusModal.saving}
                    onClick={() =>
                      setStatusModal({
                        isOpen: false,
                        application: null,
                        newStatus: 'Under Review',
                        remarks: '',
                        saving: false,
                      })
                    }
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={statusModal.saving}>
                    {statusModal.saving ? 'Updating...' : 'Save Status'}
                  </button>
                </div>
              </form>
            </div>
          </div>
          <div className="modal-backdrop fade show" />
        </>
      )}
    </div>
  );
}

export default AdminApplicationsPage;
