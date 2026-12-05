import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import { uploadResume } from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';
import { formatFileSize } from '../../utils/formatters';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'docx'];

function ResumeUploadPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [isPrimary, setIsPrimary] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const validateSelectedFile = (file) => {
    if (!file) return null;
    const parts = file.name.split('.');
    const ext = parts.length > 1 ? parts.pop().toLowerCase() : '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return 'Unsupported file type. Please choose a .pdf or .docx resume file.';
    }
    if (file.size === 0) {
      return 'The selected file is empty (0 bytes).';
    }
    if (file.size > MAX_FILE_BYTES) {
      return 'File exceeds the 5 MB upload limit. Please upload a smaller PDF or DOCX.';
    }
    return null;
  };

  const handleFilePick = (file) => {
    setAlertState({ variant: '', message: '', errors: [] });
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validationError = validateSelectedFile(file);
    if (validationError) {
      setSelectedFile(null);
      setAlertState({ variant: 'danger', message: validationError, errors: [] });
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFilePick(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setAlertState({
        variant: 'danger',
        message: 'Please select a PDF or DOCX resume file first.',
        errors: [],
      });
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setAlertState({ variant: '', message: '', errors: [] });

    try {
      const res = await uploadResume(selectedFile, isPrimary, (event) => {
        if (event.total) {
          const pct = Math.min(95, Math.round((event.loaded * 100) / event.total));
          setUploadProgress(pct);
        }
      });
      setUploadProgress(100);
      const resumeId = res?.data?.resume?.resume_id;
      if (resumeId) {
        navigate(`/resumes/${resumeId}/analysis`, {
          state: {
            uploadMessage:
              res?.message || 'Resume uploaded and analyzed successfully.',
          },
        });
      } else {
        navigate('/resumes');
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Resume upload failed.');
      setAlertState({
        variant: 'danger',
        message: parsed.message,
        errors: parsed.errors,
      });
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Upload Resume</h1>
          <p className="text-muted mb-0">
            Upload your PDF or DOCX resume for automated text extraction, skills detection, and completeness scoring.
          </p>
        </div>
        <Link to="/resumes" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Back to My Resumes
        </Link>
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
        <div className="col-12 col-lg-8">
          <form onSubmit={handleSubmit} className="ra-card p-4">
            <div
              className={`border border-2 rounded-3 p-4 p-md-5 text-center ${
                isDragging
                  ? 'border-primary bg-primary bg-opacity-10'
                  : 'border-secondary-subtle bg-light'
              }`}
              style={{ borderStyle: 'dashed', cursor: uploading ? 'not-allowed' : 'pointer' }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!uploading) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              aria-label="Choose or drop a PDF or DOCX resume file"
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="d-none"
                aria-label="Resume file input"
                disabled={uploading}
                onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
              />

              <div className="mb-3 text-primary">
                <i className="bi bi-cloud-arrow-up display-4" aria-hidden="true" />
              </div>

              {selectedFile ? (
                <div>
                  <h2 className="h5 fw-semibold mb-1">{selectedFile.name}</h2>
                  <p className="text-muted small mb-3">
                    {formatFileSize(selectedFile.size)} &bull; Ready to upload and analyze
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={uploading}
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    Change File
                  </button>
                </div>
              ) : (
                <div>
                  <h2 className="h5 fw-semibold mb-1">
                    Drag &amp; drop your resume here, or click to browse
                  </h2>
                  <p className="text-muted small mb-0">
                    Supported formats: <strong>PDF (.pdf)</strong> and{' '}
                    <strong>Word (.docx)</strong> &bull; Max size: <strong>5 MB</strong>
                  </p>
                </div>
              )}
            </div>

            <div className="form-check mt-4">
              <input
                id="isPrimaryResumeCheck"
                type="checkbox"
                className="form-check-input"
                checked={isPrimary}
                disabled={uploading}
                onChange={(e) => setIsPrimary(e.target.checked)}
              />
              <label htmlFor="isPrimaryResumeCheck" className="form-check-label">
                Set as my <strong>Primary Resume</strong> for dashboard summary and future job matching
              </label>
            </div>

            {uploading && (
              <div className="mt-4">
                <div className="d-flex justify-content-between small mb-1">
                  <span>Uploading &amp; extracting resume details...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="progress" style={{ height: '10px' }}>
                  <div
                    className="progress-bar progress-bar-striped progress-bar-animated"
                    role="progressbar"
                    style={{ width: `${Math.max(10, uploadProgress)}%` }}
                    aria-valuenow={uploadProgress}
                    aria-valuemin="0"
                    aria-valuemax="100"
                  />
                </div>
              </div>
            )}

            <div className="d-flex flex-wrap gap-2 mt-4">
              <button
                type="submit"
                className="btn btn-primary px-4"
                disabled={uploading || !selectedFile}
              >
                {uploading ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                      aria-hidden="true"
                    />
                    Analyzing Resume...
                  </>
                ) : (
                  <>
                    <i className="bi bi-magic me-2" aria-hidden="true" />
                    Upload &amp; Analyze Resume
                  </>
                )}
              </button>
              {selectedFile && !uploading && (
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  Clear Selection
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="col-12 col-lg-4">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">What Happens Next</h2>
            <ul className="list-unstyled d-flex flex-column gap-3 small text-muted mb-0">
              <li className="d-flex gap-2">
                <i className="bi bi-shield-check text-primary mt-1" aria-hidden="true" />
                <span>
                  <strong>File Validation:</strong> Extension, MIME type, size limit, and binary PDF/DOCX headers are verified securely.
                </span>
              </li>
              <li className="d-flex gap-2">
                <i className="bi bi-file-earmark-text text-primary mt-1" aria-hidden="true" />
                <span>
                  <strong>Text &amp; Section Extraction:</strong> Personal info, education, work experience, projects, and certifications are parsed cleanly.
                </span>
              </li>
              <li className="d-flex gap-2">
                <i className="bi bi-tags text-primary mt-1" aria-hidden="true" />
                <span>
                  <strong>Skills Normalization:</strong> Variations like JS, MS SQL, or ReactJS map to canonical skill records without duplicates.
                </span>
              </li>
              <li className="d-flex gap-2">
                <i className="bi bi-pencil-square text-primary mt-1" aria-hidden="true" />
                <span>
                  <strong>Manual Review:</strong> You can edit any extracted field afterward while keeping your original uploaded file intact.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ResumeUploadPage;
