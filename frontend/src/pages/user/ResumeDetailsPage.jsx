import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  deleteResume,
  downloadResumeFile,
  getResumeDetails,
  reprocessResume,
} from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';
import { formatDateTime, formatFileSize } from '../../utils/formatters';

function ResumeDetailsPage() {
  const { resumeId } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getResumeDetails(resumeId);
      setDetail(res?.data || null);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load resume details.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [resumeId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleDownload = async () => {
    if (!detail?.resume) return;
    setBusy(true);
    try {
      await downloadResumeFile(resumeId, detail.resume.original_file_name);
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to download resume file.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setBusy(false);
    }
  };

  const handleReprocess = async () => {
    setBusy(true);
    try {
      const res = await reprocessResume(resumeId);
      setDetail(res?.data || null);
      setAlertState({
        variant: 'success',
        message: res?.message || 'Resume text and analysis reprocessed.',
        errors: [],
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to reprocess resume.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteResume(resumeId);
      navigate('/resumes', { replace: true });
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to delete resume.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
      setShowDeleteModal(false);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading resume document details..." />;
  }

  const resume = detail?.resume;
  const analysis = detail?.analysis;

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">
            {resume?.original_file_name || 'Resume Details'}
          </h1>
          <p className="text-muted mb-0">
            Inspect file metadata and raw extracted document text.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/resumes" className="btn btn-outline-secondary">
            Back to Resumes
          </Link>
          {resume && (
            <>
              <Link
                to={`/resumes/${resume.resume_id}/analysis`}
                className="btn btn-primary"
              >
                View Analysis
              </Link>
              <Link
                to={`/resumes/${resume.resume_id}/review`}
                className="btn btn-outline-primary"
              >
                Review &amp; Edit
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

      {resume && (
        <>
          {analysis?.extraction_status === 'Unavailable' && (
            <AlertBanner
              variant="warning"
              message="Text extraction unavailable for this PDF"
              errors={[
                analysis.extraction_message ||
                  'This PDF appears to be scanned or image-only. Enter your details manually in Review & Edit.',
              ]}
            />
          )}

          <div className="ra-card p-4">
            <div className="row g-3 align-items-center">
              <div className="col-12 col-md-3">
                <div className="small text-muted">Format</div>
                <div className="fw-semibold">{resume.file_type}</div>
              </div>
              <div className="col-12 col-md-3">
                <div className="small text-muted">File Size</div>
                <div className="fw-semibold">{formatFileSize(resume.file_size_bytes)}</div>
              </div>
              <div className="col-12 col-md-3">
                <div className="small text-muted">Uploaded At</div>
                <div className="fw-semibold">{formatDateTime(resume.uploaded_at)}</div>
              </div>
              <div className="col-12 col-md-3">
                <div className="small text-muted">Completeness Score</div>
                <div className="fw-semibold text-primary">
                  {analysis ? `${Math.round(analysis.resume_score)} / 100` : '—'}
                </div>
              </div>
            </div>

            <hr className="my-3" />

            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={busy}
                onClick={handleDownload}
              >
                <i className="bi bi-download me-1" aria-hidden="true" />
                Download Original File
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={busy}
                onClick={handleReprocess}
              >
                <i className="bi bi-arrow-repeat me-1" aria-hidden="true" />
                Reprocess File
              </button>
              <button
                type="button"
                className="btn btn-outline-danger btn-sm ms-md-auto"
                disabled={busy}
                onClick={() => setShowDeleteModal(true)}
              >
                <i className="bi bi-trash me-1" aria-hidden="true" />
                Delete Resume
              </button>
            </div>
          </div>

          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Extracted Raw Text Preview</h2>
            {analysis?.raw_text ? (
              <pre
                className="bg-light border rounded p-3 small mb-0"
                style={{
                  maxHeight: '420px',
                  overflowY: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {analysis.raw_text}
              </pre>
            ) : (
              <p className="text-muted mb-0">
                No plain text could be extracted from this file.
              </p>
            )}
          </div>
        </>
      )}

      <ConfirmModal
        isOpen={showDeleteModal}
        title="Delete Resume"
        message="Are you sure you want to delete this resume and all associated analysis data?"
        confirmLabel="Delete Resume"
        confirmVariant="danger"
        isProcessing={busy}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}

export default ResumeDetailsPage;
