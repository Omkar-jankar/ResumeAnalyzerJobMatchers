import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getJobSkillGap } from '../../services/jobService';
import { listResumes } from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';

function SkillGapPage() {
  const { jobId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryResumeId = searchParams.get('resume_id') || '';

  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState(queryResumeId);
  const [gapData, setGapData] = useState(null);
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

  const loadSkillGap = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await getJobSkillGap(
        jobId,
        selectedResumeId ? Number(selectedResumeId) : null
      );
      setGapData(res?.data || null);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load skill gap analysis.');
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [jobId, selectedResumeId]);

  useEffect(() => {
    loadSkillGap();
  }, [loadSkillGap]);

  const handleResumeChange = (val) => {
    setSelectedResumeId(val);
    if (val) {
      setSearchParams({ resume_id: val });
    } else {
      setSearchParams({});
    }
  };

  if (loading) {
    return <LoadingSpinner label="Generating skill gap analysis..." />;
  }

  const job = gapData?.job;
  const skillGap = gapData?.skill_gap || {};

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <Link to={`/jobs/${jobId}`} className="small text-decoration-none d-inline-block mb-1">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Back to Job Details
          </Link>
          <h1 className="h3 fw-bold mb-1">
            Skill Gap Analysis {job ? `— ${job.title}` : ''}
          </h1>
          <p className="text-muted mb-0">
            Clear breakdown of matched skills, missing requirements, experience/education gaps, and learning next steps.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          {resumes.length > 0 && (
            <select
              aria-label="Select resume for skill gap"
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
            to={`/jobs/${jobId}/match${
              selectedResumeId ? `?resume_id=${selectedResumeId}` : ''
            }`}
            className="btn btn-outline-primary"
          >
            View Match Breakdown
          </Link>
        </div>
      </div>

      <AlertBanner
        variant="danger"
        message={errorMsg}
        onDismiss={() => setErrorMsg('')}
      />

      {!gapData ? (
        <div className="ra-card p-4">
          <p className="text-muted mb-2">
            {errorMsg || 'Upload and analyze a resume first to view your skill gap report.'}
          </p>
          <Link to="/resumes/upload" className="btn btn-primary btn-sm">
            Upload Resume
          </Link>
        </div>
      ) : (
        <>
          <div className="ra-card p-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <div className="small text-muted">Evaluated Resume</div>
              <div className="fw-semibold">{gapData.resume?.original_file_name}</div>
            </div>
            <div className="text-md-end">
              <div className="small text-muted">Overall Job Compatibility</div>
              <div className="h4 fw-bold text-primary mb-0">
                {Math.round(gapData.overall_match_percent ?? 0)}%
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-12 col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h6 fw-semibold text-danger mb-3">
                  <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
                  Missing Required Skills (
                  {(skillGap.missing_required_skills || []).length})
                </h2>
                {(skillGap.missing_required_skills || []).length === 0 ? (
                  <p className="text-success small mb-0">
                    No missing required skills — all mandatory technical requirements are covered.
                  </p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {skillGap.missing_required_skills.map((s) => (
                      <span key={s.skill_id} className="badge text-bg-danger">
                        {s.skill_name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h6 fw-semibold text-warning-emphasis mb-3">
                  <i className="bi bi-lightbulb me-2" aria-hidden="true" />
                  Missing Preferred Skills (
                  {(skillGap.missing_preferred_skills || []).length})
                </h2>
                {(skillGap.missing_preferred_skills || []).length === 0 ? (
                  <p className="text-success small mb-0">
                    All preferred skills listed for this job are present in your resume.
                  </p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {skillGap.missing_preferred_skills.map((s) => (
                      <span key={s.skill_id} className="badge text-bg-warning text-dark">
                        {s.skill_name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h6 fw-semibold text-success mb-3">
                  <i className="bi bi-check-circle me-2" aria-hidden="true" />
                  Matched Job Skills ({(skillGap.matched_skills || []).length})
                </h2>
                {(skillGap.matched_skills || []).length === 0 ? (
                  <p className="text-muted small mb-0">No matched job skills found.</p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {skillGap.matched_skills.map((s) => (
                      <span
                        key={`${s.requirement_type}-${s.skill_id}`}
                        className="badge text-bg-success"
                      >
                        {s.skill_name} ({s.requirement_type})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h6 fw-semibold text-primary mb-3">
                  <i className="bi bi-plus-circle me-2" aria-hidden="true" />
                  Additional Resume Skills (
                  {(skillGap.additional_resume_skills || []).length})
                </h2>
                {(skillGap.additional_resume_skills || []).length === 0 ? (
                  <p className="text-muted small mb-0">
                    All extracted resume skills are already part of this job&apos;s skill list.
                  </p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {skillGap.additional_resume_skills.map((s) => (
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

          <div className="row g-4">
            <div className="col-12 col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h6 fw-semibold mb-2">Experience &amp; Education Gap</h2>
                <div className="mb-2 small">
                  <strong>Experience:</strong>{' '}
                  {skillGap.experience_gap ? (
                    <span className="text-danger">{skillGap.experience_gap}</span>
                  ) : (
                    <span className="text-success">
                      Meets listed minimum experience requirement.
                    </span>
                  )}
                </div>
                <div className="small">
                  <strong>Education:</strong>{' '}
                  {skillGap.education_gap ? (
                    <span className="text-warning-emphasis">{skillGap.education_gap}</span>
                  ) : (
                    <span className="text-success">
                      Aligns with stated education requirements.
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="col-12 col-md-6">
              <div className="ra-card p-4 h-100">
                <h2 className="h6 fw-semibold mb-2">Actionable Learning Suggestions</h2>
                <ul className="small mb-0 ps-3 d-flex flex-column gap-2">
                  {(skillGap.learning_suggestions || []).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default SkillGapPage;
