import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  getResumeAnalysis,
  getSkillsCatalog,
  saveResumeAnalysis,
} from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';

const SKILL_CATEGORIES = [
  'Programming Language',
  'Framework',
  'Frontend',
  'Backend',
  'Database',
  'Cloud',
  'DevOps',
  'Tool',
  'Technical',
  'Soft Skill',
];

function ResumeReviewEditPage() {
  const { resumeId } = useParams();

  const [resume, setResume] = useState(null);
  const [originalSnapshot, setOriginalSnapshot] = useState(null);
  const [resumeScore, setResumeScore] = useState(0);
  const [isManuallyEdited, setIsManuallyEdited] = useState(false);

  const [personalInfo, setPersonalInfo] = useState({
    full_name: '',
    email: '',
    mobile_number: '',
    location: '',
    linkedin_url: '',
    github_url: '',
    portfolio_url: '',
  });
  const [totalExperienceYears, setTotalExperienceYears] = useState('0');
  const [skills, setSkills] = useState([]);
  const [education, setEducation] = useState([]);
  const [experience, setExperience] = useState([]);
  const [projects, setProjects] = useState([]);
  const [certifications, setCertifications] = useState([]);

  const [catalogSkills, setCatalogSkills] = useState([]);
  const [skillFilter, setSkillFilter] = useState('');
  const [selectedCatalogSkillId, setSelectedCatalogSkillId] = useState('');
  const [customSkillName, setCustomSkillName] = useState('');
  const [customSkillCategory, setCustomSkillCategory] = useState('Technical');
  const [showOriginalDiff, setShowOriginalDiff] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const hydrateFromAnalysis = (data) => {
    const analysis = data?.analysis || {};
    const pi = analysis.personal_info || {};
    setResume(data?.resume || null);
    setOriginalSnapshot(analysis.original_extracted || null);
    setResumeScore(analysis.resume_score || 0);
    setIsManuallyEdited(Boolean(analysis.is_manually_edited));

    setPersonalInfo({
      full_name: pi.full_name || '',
      email: pi.email || '',
      mobile_number: pi.mobile_number || '',
      location: pi.location || '',
      linkedin_url: pi.linkedin_url || '',
      github_url: pi.github_url || '',
      portfolio_url: pi.portfolio_url || '',
    });
    setTotalExperienceYears(String(analysis.total_experience_years ?? 0));
    setSkills(analysis.skills || []);
    setEducation(analysis.education || []);
    setExperience(analysis.experience || []);
    setProjects(analysis.projects || []);
    setCertifications(analysis.certifications || []);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [analysisRes, skillsRes] = await Promise.all([
        getResumeAnalysis(resumeId),
        getSkillsCatalog(),
      ]);
      hydrateFromAnalysis(analysisRes?.data);
      setCatalogSkills(skillsRes?.data?.skills || []);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load resume data for editing.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [resumeId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredCatalog = useMemo(() => {
    const existingNames = new Set(skills.map((s) => (s.skill_name || '').toLowerCase()));
    const term = skillFilter.trim().toLowerCase();
    return catalogSkills.filter((s) => {
      if (existingNames.has((s.skill_name || '').toLowerCase())) return false;
      if (!term) return true;
      return (
        s.skill_name.toLowerCase().includes(term) ||
        (s.aliases || '').toLowerCase().includes(term)
      );
    });
  }, [catalogSkills, skills, skillFilter]);

  const handleAddCatalogSkill = () => {
    if (!selectedCatalogSkillId) return;
    const found = catalogSkills.find(
      (s) => String(s.skill_id) === String(selectedCatalogSkillId)
    );
    if (!found) return;
    if (
      skills.some(
        (s) =>
          s.skill_id === found.skill_id ||
          (s.skill_name || '').toLowerCase() === found.skill_name.toLowerCase()
      )
    ) {
      return;
    }
    setSkills((prev) => [
      ...prev,
      {
        skill_id: found.skill_id,
        skill_name: found.skill_name,
        skill_category: found.skill_category,
        is_manual_entry: true,
      },
    ]);
    setSelectedCatalogSkillId('');
  };

  const handleAddCustomSkill = () => {
    const trimmed = customSkillName.trim();
    if (!trimmed) return;
    if (skills.some((s) => (s.skill_name || '').toLowerCase() === trimmed.toLowerCase())) {
      setAlertState({
        variant: 'warning',
        message: `"${trimmed}" is already in your skills list.`,
        errors: [],
      });
      return;
    }
    const existingMatch = catalogSkills.find(
      (s) => s.skill_name.toLowerCase() === trimmed.toLowerCase()
    );
    setSkills((prev) => [
      ...prev,
      existingMatch
        ? {
            skill_id: existingMatch.skill_id,
            skill_name: existingMatch.skill_name,
            skill_category: existingMatch.skill_category,
            is_manual_entry: true,
          }
        : {
            skill_name: trimmed,
            skill_category: customSkillCategory,
            is_manual_entry: true,
          },
    ]);
    setCustomSkillName('');
  };

  const handleRemoveSkill = (skillToRemove) => {
    setSkills((prev) =>
      prev.filter(
        (item) =>
          (item.skill_name || '').toLowerCase() !==
          (skillToRemove.skill_name || '').toLowerCase()
      )
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlertState({ variant: '', message: '', errors: [] });

    const payload = {
      personal_info: personalInfo,
      total_experience_years:
        totalExperienceYears === '' ? 0 : Number(totalExperienceYears),
      skills: skills.map((s) => ({
        skill_id: s.skill_id || undefined,
        skill_name: s.skill_name,
        skill_category: s.skill_category || 'Technical',
        source_section: s.source_section || 'Manual Review',
      })),
      education: education
        .filter((item) => item.degree?.trim())
        .map((item) => ({
          degree: item.degree.trim(),
          field_of_study: item.field_of_study || '',
          institution: item.institution || '',
          start_year: item.start_year ? Number(item.start_year) : null,
          end_year: item.end_year ? Number(item.end_year) : null,
          grade_or_gpa: item.grade_or_gpa || '',
        })),
      experience: experience
        .filter((item) => item.job_title?.trim())
        .map((item) => ({
          job_title: item.job_title.trim(),
          company_name: item.company_name || '',
          start_date: item.start_date || '',
          end_date: item.end_date || '',
          duration_months: item.duration_months ? Number(item.duration_months) : null,
          description: item.description || '',
        })),
      projects: projects
        .filter((item) => item.project_name?.trim())
        .map((item) => ({
          project_name: item.project_name.trim(),
          technologies_used: item.technologies_used || '',
          description: item.description || '',
        })),
      certifications: certifications
        .filter((item) => item.certification_name?.trim())
        .map((item) => ({
          certification_name: item.certification_name.trim(),
          issuing_organization: item.issuing_organization || '',
          completion_year: item.completion_year ? Number(item.completion_year) : null,
        })),
    };

    try {
      const res = await saveResumeAnalysis(resumeId, payload);
      hydrateFromAnalysis(res?.data);
      setAlertState({
        variant: 'success',
        message:
          res?.message ||
          'Corrected resume details saved. Original uploaded file and extraction snapshot remain preserved.',
        errors: [],
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to save corrected resume data.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading resume review editor..." />;
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <h1 className="h3 fw-bold mb-0">Review &amp; Edit Resume Details</h1>
            {isManuallyEdited && (
              <span className="badge text-bg-info">Manually Edited</span>
            )}
          </div>
          <p className="text-muted mb-0">
            {resume?.original_file_name || 'Resume'} &bull; Current Completeness Score:{' '}
            <strong className="text-primary">{Math.round(resumeScore)} / 100</strong>
          </p>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {originalSnapshot && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setShowOriginalDiff((prev) => !prev)}
            >
              <i className="bi bi-layers me-1" aria-hidden="true" />
              {showOriginalDiff ? 'Hide Original Snapshot' : 'Compare Original Extraction'}
            </button>
          )}
          <Link to={`/resumes/${resumeId}/analysis`} className="btn btn-outline-primary btn-sm">
            Back to Analysis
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

      {showOriginalDiff && originalSnapshot && (
        <div className="ra-card p-4 border-info">
          <h2 className="h6 fw-bold text-info mb-2">
            Original Automated Extraction Snapshot (Preserved Read-Only)
          </h2>
          <div className="row g-3 small text-muted">
            <div className="col-md-4">
              <strong>Original Name:</strong>{' '}
              {originalSnapshot.personal_info?.full_name || '—'}
            </div>
            <div className="col-md-4">
              <strong>Original Email:</strong>{' '}
              {originalSnapshot.personal_info?.email || '—'}
            </div>
            <div className="col-md-4">
              <strong>Original Score:</strong> {originalSnapshot.resume_score ?? 0} / 100
            </div>
            <div className="col-12">
              <strong>Originally Extracted Skills:</strong>{' '}
              {(originalSnapshot.skills || []).map((s) => s.skill_name).join(', ') || 'None'}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="d-flex flex-column gap-4">
        {/* Personal Info */}
        <div className="ra-card p-4">
          <h2 className="h5 fw-semibold mb-3">Personal &amp; Contact Information</h2>
          <div className="row g-3">
            <div className="col-md-6">
              <label htmlFor="reviewFullName" className="form-label small fw-semibold">
                Full Name
              </label>
              <input
                id="reviewFullName"
                type="text"
                className="form-control"
                value={personalInfo.full_name}
                onChange={(e) =>
                  setPersonalInfo((p) => ({ ...p, full_name: e.target.value }))
                }
              />
            </div>
            <div className="col-md-6">
              <label htmlFor="reviewEmail" className="form-label small fw-semibold">
                Email Address
              </label>
              <input
                id="reviewEmail"
                type="email"
                className="form-control"
                value={personalInfo.email}
                onChange={(e) =>
                  setPersonalInfo((p) => ({ ...p, email: e.target.value }))
                }
              />
            </div>
            <div className="col-md-4">
              <label htmlFor="reviewMobile" className="form-label small fw-semibold">
                Mobile Number
              </label>
              <input
                id="reviewMobile"
                type="text"
                className="form-control"
                value={personalInfo.mobile_number}
                onChange={(e) =>
                  setPersonalInfo((p) => ({ ...p, mobile_number: e.target.value }))
                }
              />
            </div>
            <div className="col-md-4">
              <label htmlFor="reviewLocation" className="form-label small fw-semibold">
                Location
              </label>
              <input
                id="reviewLocation"
                type="text"
                className="form-control"
                value={personalInfo.location}
                onChange={(e) =>
                  setPersonalInfo((p) => ({ ...p, location: e.target.value }))
                }
              />
            </div>
            <div className="col-md-4">
              <label htmlFor="reviewTotalExp" className="form-label small fw-semibold">
                Total Experience (Years)
              </label>
              <input
                id="reviewTotalExp"
                type="number"
                step="0.1"
                min="0"
                max="60"
                className="form-control"
                value={totalExperienceYears}
                onChange={(e) => setTotalExperienceYears(e.target.value)}
              />
            </div>
            <div className="col-md-4">
              <label htmlFor="reviewLinkedin" className="form-label small fw-semibold">
                LinkedIn URL
              </label>
              <input
                id="reviewLinkedin"
                type="text"
                className="form-control"
                placeholder="https://linkedin.com/in/..."
                value={personalInfo.linkedin_url}
                onChange={(e) =>
                  setPersonalInfo((p) => ({ ...p, linkedin_url: e.target.value }))
                }
              />
            </div>
            <div className="col-md-4">
              <label htmlFor="reviewGithub" className="form-label small fw-semibold">
                GitHub URL
              </label>
              <input
                id="reviewGithub"
                type="text"
                className="form-control"
                placeholder="https://github.com/..."
                value={personalInfo.github_url}
                onChange={(e) =>
                  setPersonalInfo((p) => ({ ...p, github_url: e.target.value }))
                }
              />
            </div>
            <div className="col-md-4">
              <label htmlFor="reviewPortfolio" className="form-label small fw-semibold">
                Portfolio URL
              </label>
              <input
                id="reviewPortfolio"
                type="text"
                className="form-control"
                placeholder="https://..."
                value={personalInfo.portfolio_url}
                onChange={(e) =>
                  setPersonalInfo((p) => ({ ...p, portfolio_url: e.target.value }))
                }
              />
            </div>
          </div>
        </div>

        {/* Skills */}
        <div className="ra-card p-4">
          <h2 className="h5 fw-semibold mb-3">Skills ({skills.length})</h2>
          <div className="d-flex flex-wrap gap-2 mb-3">
            {skills.length === 0 ? (
              <span className="text-muted small">No skills selected yet.</span>
            ) : (
              skills.map((skill) => (
                <span
                  key={skill.skill_name}
                  className="badge rounded-pill text-bg-primary d-inline-flex align-items-center gap-2 px-3 py-2 fw-normal"
                >
                  <span>
                    {skill.skill_name} ({skill.skill_category || 'Technical'})
                  </span>
                  <button
                    type="button"
                    className="btn-close btn-close-white"
                    style={{ fontSize: '0.6rem' }}
                    aria-label={`Remove ${skill.skill_name}`}
                    onClick={() => handleRemoveSkill(skill)}
                  />
                </span>
              ))
            )}
          </div>

          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3">
              <label htmlFor="catalogFilterInput" className="form-label small fw-semibold">
                Filter Skills Catalog
              </label>
              <input
                id="catalogFilterInput"
                type="text"
                className="form-control form-control-sm"
                placeholder="Search e.g. React, Python..."
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-4">
              <label htmlFor="catalogSkillSelect" className="form-label small fw-semibold">
                Select From Catalog
              </label>
              <div className="input-group input-group-sm">
                <select
                  id="catalogSkillSelect"
                  className="form-select"
                  value={selectedCatalogSkillId}
                  onChange={(e) => setSelectedCatalogSkillId(e.target.value)}
                >
                  <option value="">Choose skill...</option>
                  {filteredCatalog.map((s) => (
                    <option key={s.skill_id} value={String(s.skill_id)}>
                      {s.skill_name} ({s.skill_category})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={handleAddCatalogSkill}
                >
                  Add
                </button>
              </div>
            </div>
            <div className="col-12 col-md-5">
              <label htmlFor="customSkillInput" className="form-label small fw-semibold">
                Or Add Custom Skill
              </label>
              <div className="input-group input-group-sm">
                <input
                  id="customSkillInput"
                  type="text"
                  className="form-control"
                  placeholder="Skill name..."
                  value={customSkillName}
                  onChange={(e) => setCustomSkillName(e.target.value)}
                />
                <select
                  className="form-select"
                  aria-label="Custom skill category"
                  value={customSkillCategory}
                  onChange={(e) => setCustomSkillCategory(e.target.value)}
                >
                  {SKILL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={handleAddCustomSkill}
                >
                  Add Custom
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Education */}
        <div className="ra-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 fw-semibold mb-0">Education</h2>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() =>
                setEducation((prev) => [
                  ...prev,
                  {
                    degree: '',
                    field_of_study: '',
                    institution: '',
                    start_year: '',
                    end_year: '',
                    grade_or_gpa: '',
                  },
                ])
              }
            >
              <i className="bi bi-plus-lg me-1" aria-hidden="true" />
              Add Education
            </button>
          </div>
          {education.length === 0 ? (
            <p className="text-muted small mb-0">No education entries. Click Add Education to insert one.</p>
          ) : (
            <div className="d-flex flex-column gap-3">
              {education.map((edu, idx) => (
                <div key={idx} className="border rounded p-3">
                  <div className="row g-2">
                    <div className="col-md-4">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Degree (required)"
                        aria-label={`Education ${idx + 1} degree`}
                        value={edu.degree || ''}
                        onChange={(e) =>
                          setEducation((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, degree: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-md-4">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Field of Study"
                        value={edu.field_of_study || ''}
                        onChange={(e) =>
                          setEducation((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, field_of_study: e.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-md-4">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Institution / University"
                        value={edu.institution || ''}
                        onChange={(e) =>
                          setEducation((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, institution: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-4 col-md-3">
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        placeholder="Start Year"
                        value={edu.start_year || ''}
                        onChange={(e) =>
                          setEducation((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, start_year: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-4 col-md-3">
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        placeholder="End Year"
                        value={edu.end_year || ''}
                        onChange={(e) =>
                          setEducation((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, end_year: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-4 col-md-4">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="CGPA / Percentage"
                        value={edu.grade_or_gpa || ''}
                        onChange={(e) =>
                          setEducation((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, grade_or_gpa: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-12 col-md-2 text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger w-100"
                        onClick={() =>
                          setEducation((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Experience */}
        <div className="ra-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 fw-semibold mb-0">Work Experience</h2>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() =>
                setExperience((prev) => [
                  ...prev,
                  {
                    job_title: '',
                    company_name: '',
                    start_date: '',
                    end_date: '',
                    description: '',
                  },
                ])
              }
            >
              <i className="bi bi-plus-lg me-1" aria-hidden="true" />
              Add Experience
            </button>
          </div>
          {experience.length === 0 ? (
            <p className="text-muted small mb-0">No work experience entries.</p>
          ) : (
            <div className="d-flex flex-column gap-3">
              {experience.map((exp, idx) => (
                <div key={idx} className="border rounded p-3">
                  <div className="row g-2">
                    <div className="col-md-4">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Job Title (required)"
                        value={exp.job_title || ''}
                        onChange={(e) =>
                          setExperience((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, job_title: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-md-4">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Company Name"
                        value={exp.company_name || ''}
                        onChange={(e) =>
                          setExperience((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, company_name: e.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-6 col-md-2">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Start (e.g. Jan 2022)"
                        value={exp.start_date || ''}
                        onChange={(e) =>
                          setExperience((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, start_date: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-6 col-md-2">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="End (or Present)"
                        value={exp.end_date || ''}
                        onChange={(e) =>
                          setExperience((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, end_date: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-12 col-md-10">
                      <textarea
                        rows="2"
                        className="form-control form-control-sm"
                        placeholder="Responsibilities & achievements..."
                        value={exp.description || ''}
                        onChange={(e) =>
                          setExperience((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, description: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-12 col-md-2 d-flex align-items-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger w-100"
                        onClick={() =>
                          setExperience((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Projects */}
        <div className="ra-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 fw-semibold mb-0">Projects</h2>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() =>
                setProjects((prev) => [
                  ...prev,
                  { project_name: '', technologies_used: '', description: '' },
                ])
              }
            >
              <i className="bi bi-plus-lg me-1" aria-hidden="true" />
              Add Project
            </button>
          </div>
          {projects.length === 0 ? (
            <p className="text-muted small mb-0">No project entries.</p>
          ) : (
            <div className="d-flex flex-column gap-3">
              {projects.map((proj, idx) => (
                <div key={idx} className="border rounded p-3">
                  <div className="row g-2">
                    <div className="col-md-5">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Project Name (required)"
                        value={proj.project_name || ''}
                        onChange={(e) =>
                          setProjects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, project_name: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-md-5">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Technologies Used"
                        value={proj.technologies_used || ''}
                        onChange={(e) =>
                          setProjects((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, technologies_used: e.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger w-100"
                        onClick={() =>
                          setProjects((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        Remove
                      </button>
                    </div>
                    <div className="col-12">
                      <textarea
                        rows="2"
                        className="form-control form-control-sm"
                        placeholder="Project description..."
                        value={proj.description || ''}
                        onChange={(e) =>
                          setProjects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, description: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Certifications */}
        <div className="ra-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 fw-semibold mb-0">Certifications</h2>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() =>
                setCertifications((prev) => [
                  ...prev,
                  {
                    certification_name: '',
                    issuing_organization: '',
                    completion_year: '',
                  },
                ])
              }
            >
              <i className="bi bi-plus-lg me-1" aria-hidden="true" />
              Add Certification
            </button>
          </div>
          {certifications.length === 0 ? (
            <p className="text-muted small mb-0">No certifications.</p>
          ) : (
            <div className="d-flex flex-column gap-3">
              {certifications.map((cert, idx) => (
                <div key={idx} className="border rounded p-3">
                  <div className="row g-2">
                    <div className="col-md-5">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Certification Name (required)"
                        value={cert.certification_name || ''}
                        onChange={(e) =>
                          setCertifications((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, certification_name: e.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Issuing Organization"
                        value={cert.issuing_organization || ''}
                        onChange={(e) =>
                          setCertifications((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, issuing_organization: e.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        placeholder="Year"
                        value={cert.completion_year || ''}
                        onChange={(e) =>
                          setCertifications((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, completion_year: e.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger w-100"
                        onClick={() =>
                          setCertifications((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="d-flex flex-wrap gap-2 justify-content-end">
          <Link to={`/resumes/${resumeId}/analysis`} className="btn btn-outline-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary px-4" disabled={saving}>
            {saving ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                />
                Saving Corrected Data...
              </>
            ) : (
              <>
                <i className="bi bi-check2-circle me-2" aria-hidden="true" />
                Save Corrected Resume Data
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ResumeReviewEditPage;
