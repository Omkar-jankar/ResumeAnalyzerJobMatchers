import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  deleteResume,
  downloadResumeFile,
  listResumes,
  reprocessResume,
  setPrimaryResume,
} from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';
import { formatDateTime, formatFileSize } from '../../utils/formatters';

function ResumesListPage() {
  const [resumes, setResumes] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: 10,
    total_items: 0,
    total_pages: 1,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyResumeId, setBusyResumeId] = useState(null);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });
  const [confirmDelete, setConfirmDelete] = useState({
    isOpen: false,
    resume: null,
    processing: false,
  });

  const loadResumes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listResumes({ page, perPage: 10 });
      setResumes(res?.data?.resumes || []);
      if (res?.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load uploaded resumes.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  const handleDownload = async (resume) => {
    setBusyResumeId(resume.resume_id);
    try {
      await downloadResumeFile(resume.resume_id, resume.original_file_name);
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to download resume.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setBusyResumeId(null);
    }
  };

  const handleSetPrimary = async (resumeId) => {
    setBusyResumeId(resumeId);
    try {
      const res = await setPrimaryResume(resumeId);
      setAlertState({
        variant: 'success',
        message: res?.message || 'Primary resume updated.',
        errors: [],
      });
      await loadResumes();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to update primary resume.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setBusyResumeId(null);
    }
  };

  const handleReprocess = async (resumeId) => {
    setBusyResumeId(resumeId);
    try {
      const res = await reprocessResume(resumeId);
      setAlertState({
        variant: 'success',
        message: res?.message || 'Resume reprocessed successfully.',
        errors: [],
      });
      await loadResumes();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to reprocess resume.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setBusyResumeId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete.resume) return;
    setConfirmDelete((prev) => ({ ...prev, processing: true }));
    try {
      const res = await deleteResume(confirmDelete.resume.resume_id);
      setAlertState({
        variant: 'success',
        message: res?.message || 'Resume deleted successfully.',
        errors: [],
      });
      setConfirmDelete({ isOpen: false, resume: null, processing: false });
      await loadResumes();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to delete resume.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
      setConfirmDelete({ isOpen: false, resume: null, processing: false });
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">My Resumes</h1>
          <p className="text-muted mb-0">
            Upload PDF or DOCX resumes, inspect extraction results, download files, or review and edit parsed details.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/analysis-history" className="btn btn-outline-secondary">
            <i className="bi bi-clock-history me-1" aria-hidden="true" />
            Analysis History
          </Link>
          <Link to="/resumes/upload" className="btn btn-primary">
            <i className="bi bi-cloud-arrow-up me-1" aria-hidden="true" />
            Upload Resume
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
        {loading ? (
          <LoadingSpinner label="Loading your uploaded resumes..." />
        ) : resumes.length === 0 ? (
          <EmptyState
            icon="bi-file-earmark-arrow-up"
            title="No resumes uploaded yet"
            description="Upload a PDF or DOCX resume to extract your skills, inspect completeness scores, and prepare your candidate profile."
            action={
              <Link to="/resumes/upload" className="btn btn-primary">
                <i className="bi bi-cloud-arrow-up me-2" aria-hidden="true" />
                Upload Your First Resume
              </Link>
            }
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle ra-table">
                <thead>
                  <tr>
                    <th>Resume File</th>
                    <th>Format &amp; Size</th>
                    <th>Completeness Score</th>
                    <th>Skills</th>
                    <th>Uploaded At</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {resumes.map((resume) => {
                    const summary = resume.analysis_summary;
                    const isBusy = busyResumeId === resume.resume_id;
                    return (
                      <tr key={resume.resume_id}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <i
                              className={`bi ${
                                resume.file_type === 'PDF'
                                  ? 'bi-file-earmark-pdf text-danger'
                                  : 'bi-file-earmark-word text-primary'
                              } fs-5`}
                              aria-hidden="true"
                            />
                            <div>
                              <Link
                                to={`/resumes/${resume.resume_id}`}
                                className="fw-semibold text-decoration-none"
                              >
                                {resume.original_file_name}
                              </Link>
                              <div className="d-flex flex-wrap gap-1 mt-1">
                                {resume.is_primary && (
                                  <span className="badge text-bg-primary">Primary</span>
                                )}
                                {summary?.is_manually_edited && (
                                  <span className="badge text-bg-info">Manually Reviewed</span>
                                )}
                                {summary?.extraction_status === 'Unavailable' && (
                                  <span className="badge text-bg-warning">Scanned PDF</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="badge text-bg-light border text-dark me-2">
                            {resume.file_type}
                          </span>
                          <span className="small text-muted">
                            {formatFileSize(resume.file_size_bytes)}
                          </span>
                        </td>
                        <td>
                          {summary ? (
                            <span className="fw-semibold text-primary">
                              {Math.round(summary.resume_score)} / 100
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>{summary ? summary.skills_count : 0}</td>
                        <td className="small text-muted">
                          {formatDateTime(resume.uploaded_at)}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                            <Link
                              to={`/resumes/${resume.resume_id}/analysis`}
                              className="btn btn-sm btn-primary"
                            >
                              Analysis
                            </Link>
                            <Link
                              to={`/resumes/${resume.resume_id}/review`}
                              className="btn btn-sm btn-outline-primary"
                            >
                              Review/Edit
                            </Link>
                            {!resume.is_primary && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                disabled={isBusy}
                                onClick={() => handleSetPrimary(resume.resume_id)}
                              >
                                Set Primary
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              disabled={isBusy}
                              onClick={() => handleReprocess(resume.resume_id)}
                              title="Reprocess original uploaded file"
                            >
                              Reprocess
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              disabled={isBusy}
                              onClick={() => handleDownload(resume)}
                              aria-label={`Download ${resume.original_file_name}`}
                            >
                              <i className="bi bi-download" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmDelete({
                                  isOpen: true,
                                  resume,
                                  processing: false,
                                })
                              }
                              aria-label={`Delete ${resume.original_file_name}`}
                            >
                              <i className="bi bi-trash" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2">
              <div className="small text-muted">
                Page <strong>{pagination.page}</strong> of{' '}
                <strong>{Math.max(pagination.total_pages, 1)}</strong> (
                {pagination.total_items} resume{pagination.total_items === 1 ? '' : 's'})
              </div>
              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  disabled={pagination.page >= pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        title="Delete Resume"
        message={
          confirmDelete.resume
            ? `Delete "${confirmDelete.resume.original_file_name}" and its analysis records permanently?`
            : ''
        }
        confirmLabel="Delete Resume"
        confirmVariant="danger"
        isProcessing={confirmDelete.processing}
        onConfirm={handleConfirmDelete}
        onCancel={() =>
          setConfirmDelete({ isOpen: false, resume: null, processing: false })
        }
      />
    </div>
  );
}

export default ResumesListPage;
