import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  getResumeAnalysis,
  listResumes,
  reprocessResume,
} from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';
import { formatDateTime } from '../../utils/formatters';

const BREAKDOWN_LABELS = [
  { key: 'personal_info', label: 'Personal & Contact Info', maxFallback: 20 },
  { key: 'education', label: 'Education', maxFallback: 15 },
  { key: 'skills', label: 'Technical Skills', maxFallback: 25 },
  { key: 'experience', label: 'Work Experience', maxFallback: 20 },
  { key: 'projects', label: 'Projects', maxFallback: 12 },
  { key: 'certifications', label: 'Certifications', maxFallback: 8 },
];

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function ResumeAnalysisPage() {
  const { resumeId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [resumesList, setResumesList] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState(resumeId || '');
  const [analysisPayload, setAnalysisPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reprocessing, setReprocessing] = useState(false);
  const [alertState, setAlertState] = useState(() =>
    location.state?.uploadMessage
      ? { variant: 'success', message: location.state.uploadMessage, errors: [] }
      : { variant: '', message: '', errors: [] }
  );

  const loadAnalysis = useCallback(async () => {
    setLoading(true);
    try {
      const listRes = await listResumes({ page: 1, perPage: 25 });
      const items = listRes?.data?.resumes || [];
      setResumesList(items);

      let targetId = resumeId;
      if (!targetId) {
        const primary = items.find((r) => r.is_primary) || items[0];
        targetId = primary ? String(primary.resume_id) : '';
      }
      setSelectedResumeId(targetId);

      if (!targetId) {
        setAnalysisPayload(null);
        return;
      }

      const analysisRes = await getResumeAnalysis(targetId);
      setAnalysisPayload(analysisRes?.data || null);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load resume analysis.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [resumeId]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis]);

  const handleResumeSwitch = (newId) => {
    setSelectedResumeId(newId);
    navigate(`/resumes/${newId}/analysis`);
  };

  const handleReprocess = async () => {
    if (!selectedResumeId) return;
    setReprocessing(true);
    try {
      const res = await reprocessResume(selectedResumeId);
      setAnalysisPayload({
        resume: res?.data?.resume,
        analysis: res?.data?.analysis,
      });
      setAlertState({
        variant: 'success',
        message: res?.message || 'Resume reprocessed from original document.',
        errors: [],
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to reprocess resume.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setReprocessing(false);
    }
  };

  const analysis = analysisPayload?.analysis;
  const resume = analysisPayload?.resume;

  const groupedSkills = useMemo(() => {
    const groups = {};
    (analysis?.skills || []).forEach((s) => {
      const cat = s.skill_category || 'Technical';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(s);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [analysis?.skills]);

  if (loading) {
    return <LoadingSpinner label="Loading resume analysis report..." />;
  }

  if (!resume || !analysis) {
    return (
      <div className="d-flex flex-column gap-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Resume Analysis</h1>
          <p className="text-muted mb-0">
            View extracted resume details, categorized skills, and section completeness scores.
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
        <div className="ra-card p-4">
          <EmptyState
            icon="bi-clipboard2-data"
            title="No resume analysis available yet"
            description="Upload a PDF or DOCX resume to generate your skills profile, structured extraction, and section completeness report."
            action={
              <Link to="/resumes/upload" className="btn btn-primary">
                <i className="bi bi-cloud-arrow-up me-2" aria-hidden="true" />
                Upload Resume Now
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const pi = analysis.personal_info || {};
  const breakdown = analysis.score_breakdown || {};
  const scoreValue = Math.round(analysis.resume_score || 0);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
            <h1 className="h3 fw-bold mb-0">Resume Analysis Report</h1>
            {analysis.is_manually_edited && (
              <span className="badge text-bg-info">Manually Reviewed</span>
            )}
            {resume.is_primary && (
              <span className="badge text-bg-primary">Primary Resume</span>
            )}
          </div>
          <p className="text-muted mb-0">
            File: <strong>{resume.original_file_name}</strong> &bull; Updated{' '}
            {formatDateTime(analysis.updated_at || analysis.analyzed_at)}
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          {resumesList.length > 1 && (
            <select
              className="form-select form-select-sm"
              style={{ width: 'auto', minWidth: '200px' }}
              aria-label="Select resume to view analysis"
              value={selectedResumeId}
              onChange={(e) => handleResumeSwitch(e.target.value)}
            >
              {resumesList.map((item) => (
                <option key={item.resume_id} value={String(item.resume_id)}>
                  {item.original_file_name} {item.is_primary ? '(Primary)' : ''}
                </option>
              ))}
            </select>
          )}
          <Link
            to={`/resumes/${resume.resume_id}/review`}
            className="btn btn-primary btn-sm"
          >
            <i className="bi bi-pencil-square me-1" aria-hidden="true" />
            Review &amp; Edit Details
          </Link>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            disabled={reprocessing}
            onClick={handleReprocess}
          >
            <i className="bi bi-arrow-repeat me-1" aria-hidden="true" />
            {reprocessing ? 'Reprocessing...' : 'Reprocess File'}
          </button>
          <Link to="/resumes/upload" className="btn btn-outline-primary btn-sm">
            Upload New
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

      {analysis.extraction_status === 'Unavailable' && (
        <AlertBanner
          variant="warning"
          message="Text extraction unavailable for scanned/image-only PDF"
          errors={[
            analysis.extraction_message ||
              'OCR is not enabled. Use Review & Edit Details to enter your information manually.',
          ]}
        />
      )}

      {Array.isArray(analysis.uncertain_fields) && analysis.uncertain_fields.length > 0 && (
        <AlertBanner
          variant="info"
          message="Some sections could not be detected automatically or need verification"
          errors={[
            `Please review: ${analysis.uncertain_fields.join(', ')}. Click "Review & Edit Details" to complete or correct these fields.`,
          ]}
        />
      )}

      {/* Score & Breakdown */}
      <div className="row g-4">
        <div className="col-12 col-lg-5">
          <div className="ra-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <h2 className="h5 fw-semibold mb-3">Completeness Score</h2>
              <div className="d-flex align-items-baseline gap-2 mb-2">
                <span className="display-4 fw-bold text-primary">{scoreValue}</span>
                <span className="text-muted fs-5">/ 100</span>
              </div>
              <div className="progress mb-3" style={{ height: '12px' }}>
                <div
                  className={`progress-bar ${
                    scoreValue >= 75
                      ? 'bg-success'
                      : scoreValue >= 45
                        ? 'bg-primary'
                        : 'bg-warning'
                  }`}
                  role="progressbar"
                  style={{ width: `${Math.min(100, Math.max(0, scoreValue))}%` }}
                  aria-valuenow={scoreValue}
                  aria-valuemin="0"
                  aria-valuemax="100"
                />
              </div>
              <p className="small text-muted mb-3">
                {breakdown.scoring_note ||
                  'This score measures resume section completeness only and does not predict employability or hiring probability.'}
              </p>
            </div>

            <div className="d-flex flex-wrap gap-3 pt-2 border-top small">
              <div>
                <span className="text-muted">Skills Extracted:</span>{' '}
                <strong>{(analysis.skills || []).length}</strong>
              </div>
              <div>
                <span className="text-muted">Experience:</span>{' '}
                <strong>{analysis.total_experience_years ?? 0} yrs</strong>
              </div>
              <div>
                <span className="text-muted">Education:</span>{' '}
                <strong>{(analysis.education || []).length}</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-7">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">Section Score Breakdown</h2>
            <div className="d-flex flex-column gap-3">
              {BREAKDOWN_LABELS.map((item) => {
                const sectionData = breakdown[item.key] || {
                  earned: 0,
                  max: item.maxFallback,
                };
                const earned = Number(sectionData.earned || 0);
                const max = Number(sectionData.max || item.maxFallback);
                const pct = max > 0 ? Math.round((earned / max) * 100) : 0;
                return (
                  <div key={item.key}>
                    <div className="d-flex justify-content-between small mb-1">
                      <span className="fw-medium">{item.label}</span>
                      <span className="text-muted">
                        <strong>{earned}</strong> / {max} pts
                      </span>
                    </div>
                    <div className="progress" style={{ height: '8px' }}>
                      <div
                        className="progress-bar"
                        role="progressbar"
                        style={{ width: `${pct}%` }}
                        aria-valuenow={pct}
                        aria-valuemin="0"
                        aria-valuemax="100"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Suggestions & Skills */}
      <div className="row g-4">
        <div className="col-12 col-lg-5">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">Improvement Suggestions</h2>
            {Array.isArray(analysis.suggestions) && analysis.suggestions.length > 0 ? (
              <ul className="list-group list-group-flush small">
                {analysis.suggestions.map((item, idx) => (
                  <li key={`${idx}-${item}`} className="list-group-item px-0 d-flex gap-2">
                    <i className="bi bi-lightbulb text-warning mt-1" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-success small">
                <i className="bi bi-check-circle-fill me-2" aria-hidden="true" />
                All key resume sections are populated cleanly.
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-7">
          <div className="ra-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h5 fw-semibold mb-0">
                Extracted Skills ({(analysis.skills || []).length})
              </h2>
              <Link
                to={`/resumes/${resume.resume_id}/review`}
                className="btn btn-sm btn-outline-primary"
              >
                Edit Skills
              </Link>
            </div>

            {groupedSkills.length === 0 ? (
              <p className="text-muted small mb-0">
                No technical skills matched yet. Add skills manually using Review &amp; Edit Details.
              </p>
            ) : (
              <div className="d-flex flex-column gap-3">
                {groupedSkills.map(([category, items]) => (
                  <div key={category}>
                    <div className="small text-muted fw-semibold mb-1">{category}</div>
                    <div className="d-flex flex-wrap gap-2">
                      {items.map((skill) => (
                        <span
                          key={skill.skill_id}
                          className={`badge rounded-pill px-3 py-2 fw-normal ${
                            skill.is_manual_entry
                              ? 'text-bg-info'
                              : 'text-bg-primary bg-opacity-10 text-primary border border-primary-subtle'
                          }`}
                        >
                          {skill.skill_name}
                          {skill.is_manual_entry ? ' (Manual)' : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Personal Info */}
      <div className="ra-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5 fw-semibold mb-0">Personal &amp; Contact Information</h2>
          <Link to={`/resumes/${resume.resume_id}/review`} className="small text-decoration-none">
            Edit Personal Info
          </Link>
        </div>
        <div className="row g-3 small">
          <div className="col-12 col-md-4">
            <div className="text-muted">Full Name</div>
            <div className="fw-semibold">{pi.full_name || '—'}</div>
          </div>
          <div className="col-12 col-md-4">
            <div className="text-muted">Email</div>
            <div className="fw-semibold">{pi.email || '—'}</div>
          </div>
          <div className="col-12 col-md-4">
            <div className="text-muted">Mobile / Phone</div>
            <div className="fw-semibold">{pi.mobile_number || '—'}</div>
          </div>
          <div className="col-12 col-md-4">
            <div className="text-muted">Location</div>
            <div className="fw-semibold">{pi.location || '—'}</div>
          </div>
          <div className="col-12 col-md-4">
            <div className="text-muted">LinkedIn</div>
            <div className="fw-semibold text-truncate">
              {isSafeHttpUrl(pi.linkedin_url) ? (
                <a href={pi.linkedin_url} target="_blank" rel="noopener noreferrer">
                  {pi.linkedin_url}
                </a>
              ) : (
                pi.linkedin_url || '—'
              )}
            </div>
          </div>
          <div className="col-12 col-md-4">
            <div className="text-muted">GitHub / Portfolio</div>
            <div className="fw-semibold text-truncate">
              {isSafeHttpUrl(pi.github_url || pi.portfolio_url) ? (
                <a
                  href={pi.github_url || pi.portfolio_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {pi.github_url || pi.portfolio_url}
                </a>
              ) : (
                pi.github_url || pi.portfolio_url || '—'
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Education & Experience */}
      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">
              Education ({(analysis.education || []).length})
            </h2>
            {(analysis.education || []).length === 0 ? (
              <p className="text-muted small mb-0">No education entries extracted yet.</p>
            ) : (
              <div className="d-flex flex-column gap-3">
                {analysis.education.map((edu, idx) => (
                  <div key={edu.education_id || idx} className="border rounded p-3">
                    <div className="fw-semibold">{edu.degree}</div>
                    {edu.field_of_study && (
                      <div className="small text-muted">{edu.field_of_study}</div>
                    )}
                    <div className="small text-secondary mt-1">
                      {edu.institution || 'Institution not specified'}
                    </div>
                    <div className="small text-muted mt-1">
                      {edu.start_year || edu.end_year
                        ? `${edu.start_year || '?'} – ${edu.end_year || '?'}`
                        : 'Years not specified'}
                      {edu.grade_or_gpa ? ` • Grade/GPA: ${edu.grade_or_gpa}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">
              Work Experience ({(analysis.experience || []).length})
            </h2>
            {(analysis.experience || []).length === 0 ? (
              <p className="text-muted small mb-0">No work experience entries extracted yet.</p>
            ) : (
              <div className="d-flex flex-column gap-3">
                {analysis.experience.map((exp, idx) => (
                  <div key={exp.experience_id || idx} className="border rounded p-3">
                    <div className="fw-semibold">{exp.job_title}</div>
                    <div className="small text-secondary">
                      {exp.company_name || 'Company not specified'}
                    </div>
                    {(exp.start_date || exp.end_date) && (
                      <div className="small text-muted">
                        {exp.start_date || '?'} – {exp.end_date || '?'}
                      </div>
                    )}
                    {exp.description && (
                      <p className="small text-muted mt-2 mb-0">{exp.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Projects & Certifications */}
      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">
              Projects ({(analysis.projects || []).length})
            </h2>
            {(analysis.projects || []).length === 0 ? (
              <p className="text-muted small mb-0">No project entries extracted yet.</p>
            ) : (
              <div className="d-flex flex-column gap-3">
                {analysis.projects.map((proj, idx) => (
                  <div key={proj.project_id || idx} className="border rounded p-3">
                    <div className="fw-semibold">{proj.project_name}</div>
                    {proj.technologies_used && (
                      <div className="small text-primary mt-1">
                        Tech: {proj.technologies_used}
                      </div>
                    )}
                    {proj.description && (
                      <p className="small text-muted mt-2 mb-0">{proj.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">
              Certifications ({(analysis.certifications || []).length})
            </h2>
            {(analysis.certifications || []).length === 0 ? (
              <p className="text-muted small mb-0">No certifications extracted yet.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {analysis.certifications.map((cert, idx) => (
                  <div key={cert.certification_id || idx} className="border rounded p-3">
                    <div className="fw-semibold">{cert.certification_name}</div>
                    <div className="small text-muted">
                      {cert.issuing_organization || 'Issuer not specified'}
                      {cert.completion_year ? ` • ${cert.completion_year}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ResumeAnalysisPage;
