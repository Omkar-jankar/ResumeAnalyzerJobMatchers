import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import { calculateJobMatch } from '../../services/jobService';
import { listResumes } from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';

function JobMatchDetailsPage() {
  const { jobId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryResumeId = searchParams.get('resume_id') || '';

  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState(queryResumeId);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    listResumes({ page: 1, perPage: 20 })
      .then((res) => {
        if (!active) return;
        const analyzed = (res?.data?.resumes || []).filter((r) =>
          Boolean(r.analysis_summary)
        );
        setResumes(analyzed);
        if (!queryResumeId && analyzed.length > 0) {
          const primary = analyzed.find((r) => r.is_primary) || analyzed[0];
          setSelectedResumeId(String(primary.resume_id));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [queryResumeId]);

  const loadMatch = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await calculateJobMatch(
        jobId,
        selectedResumeId ? Number(selectedResumeId) : null
      );
      setResult(res?.data || null);
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to compute job match breakdown.');
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [jobId, selectedResumeId]);

  useEffect(() => {
    loadMatch();
  }, [loadMatch]);

  const handleResumeChange = (val) => {
    setSelectedResumeId(val);
    if (val) {
      setSearchParams({ resume_id: val });
    } else {
      setSearchParams({});
    }
  };

  if (loading) {
    return <LoadingSpinner label="Computing explainable job match..." />;
  }

  const job = result?.job;
  const match = result?.match;
  const breakdown = match?.score_breakdown || {};

  const components = [
    { key: 'required_skills', label: 'Required Skills', color: 'primary' },
    { key: 'preferred_skills', label: 'Preferred Skills', color: 'info' },
    { key: 'experience', label: 'Experience', color: 'success' },
    { key: 'education', label: 'Education', color: 'warning' },
    { key: 'additional_info', label: 'Additional Info', color: 'secondary' },
  ];

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <Link to={`/jobs/${jobId}`} className="small text-decoration-none d-inline-block mb-1">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Back to Job Details
          </Link>
          <h1 className="h3 fw-bold mb-1">
            Job Match Breakdown {job ? `— ${job.title}` : ''}
          </h1>
          <p className="text-muted mb-0">
            {job ? `${job.company_name} (${job.location})` : 'Transparent weighted scoring'}
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          {resumes.length > 0 && (
            <select
              aria-label="Select resume for match breakdown"
              className="form-select"
              style={{ width: 'auto' }}
              value={selectedResumeId}
              onChange={(e) => handleResumeChange(e.target.value)}
            >
              {resumes.map((r) => (
                <option key={r.resume_id} value={r.resume_id}>
                  {r.original_file_name} {r.is_primary ? '(Primary)' : ''}
                </option>
              ))}
            </select>
          )}
          <Link
            to={`/jobs/${jobId}/skill-gap${
              selectedResumeId ? `?resume_id=${selectedResumeId}` : ''
            }`}
            className="btn btn-primary"
          >
            View Skill Gap Report
          </Link>
        </div>
      </div>

      <AlertBanner
        variant="danger"
        message={errorMsg}
        onDismiss={() => setErrorMsg('')}
      />

      {!match ? (
        <div className="ra-card p-4">
          <p className="text-muted mb-2">
            {errorMsg || 'Upload and analyze a resume first to view job compatibility.'}
          </p>
          <Link to="/resumes/upload" className="btn btn-primary btn-sm">
            Upload Resume
          </Link>
        </div>
      ) : (
        <>
          {/* Overall Score Card */}
          <div className="ra-card p-4">
            <div className="row align-items-center g-3">
              <div className="col-md-4 text-center border-end-md">
                <div className="text-muted small text-uppercase fw-semibold">
                  Overall Match Percentage
                </div>
                <div className="display-4 fw-bold text-primary my-1">
                  {Math.round(match.overall_match_percent)}%
                </div>
                <div className="small text-muted">
                  Resume: <strong>{result?.resume?.original_file_name}</strong>
                </div>
              </div>
              <div className="col-md-8">
                <h2 className="h6 fw-semibold mb-2">Scoring Formula</h2>
                <p className="small text-muted mb-2">
                  {breakdown.formula_summary ||
                    'Required Skills (50%) + Preferred Skills (20%) + Experience (15%) + Education (10%) + Additional Info (5%)'}
                </p>
                <div className="alert alert-light border small mb-0">
                  <i className="bi bi-info-circle text-primary me-1" aria-hidden="true" />
                  {breakdown.matching_disclaimer ||
                    'This matching percentage measures alignment between your reviewed resume and posted job criteria only. It does not guarantee shortlisting or hiring.'}
                </div>
              </div>
            </div>
          </div>

          {/* Component Breakdown */}
          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Weighted Factor Breakdown</h2>
            <div className="d-flex flex-column gap-3">
              {components.map((comp) => {
                const detail = breakdown[comp.key] || {};
                const pct = Math.round(detail.component_percent ?? 0);
                return (
                  <div key={comp.key} className="border rounded p-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <div className="fw-semibold">
                        {comp.label}{' '}
                        <span className="badge text-bg-light border ms-1">
                          Weight: {detail.weight_percent ?? 0}%
                        </span>
                      </div>
                      <div className="fw-bold">
                        {pct}%{' '}
                        <span className="small text-muted fw-normal">
                          (+{detail.weighted_contribution ?? 0} pts)
                        </span>
                      </div>
                    </div>
                    <div className="progress mb-2" style={{ height: '8px' }}>
                      <div
                        className={`progress-bar bg-${comp.color}`}
                        role="progressbar"
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                        aria-valuenow={pct}
                        aria-valuemin="0"
                        aria-valuemax="100"
                      />
                    </div>
                    <div className="small text-muted">{detail.note || ''}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Matched vs Missing */}
          <div className="row g-4">
            <div className="col-12 col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h6 fw-semibold text-success mb-3">
                  Matched Skills ({(match.matched_skills || []).length})
                </h2>
                {(match.matched_skills || []).length === 0 ? (
                  <p className="text-muted small mb-0">No overlapping skills detected yet.</p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {match.matched_skills.map((s) => (
                      <span key={`${s.requirement_type}-${s.skill_id}`} className="badge text-bg-success">
                        {s.skill_name} ({s.requirement_type})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h6 fw-semibold text-danger mb-3">
                  Missing Skills ({(match.missing_skills || []).length})
                </h2>
                {(match.missing_skills || []).length === 0 ? (
                  <p className="text-success small mb-0">
                    Great news — you meet all listed skills for this role!
                  </p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {match.missing_skills.map((s) => (
                      <span
                        key={`${s.requirement_type}-${s.skill_id}`}
                        className={`badge ${
                          s.requirement_type === 'Required'
                            ? 'text-bg-danger'
                            : 'text-bg-warning text-dark'
                        }`}
                      >
                        {s.skill_name} ({s.requirement_type})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default JobMatchDetailsPage;
