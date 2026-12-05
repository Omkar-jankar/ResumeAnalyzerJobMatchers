import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  adminCreateJob,
  adminGetJobDetails,
  adminListCategories,
  adminUpdateJob,
} from '../../services/jobService';
import { getSkillsCatalog } from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';

function AdminJobFormPage() {
  const { jobId } = useParams();
  const isEdit = Boolean(jobId);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [skillsCatalog, setSkillsCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const [form, setForm] = useState({
    title: '',
    company_name: '',
    category_id: '',
    location: '',
    employment_type: 'Full-time',
    work_mode: 'On-site',
    min_experience_years: '0',
    max_experience_years: '',
    min_salary: '',
    max_salary: '',
    salary_range: '',
    required_education: '',
    application_deadline: '',
    job_status: 'Published',
    is_active: true,
    description: '',
    additional_qualifications: '',
  });

  const [requiredSkills, setRequiredSkills] = useState([]);
  const [preferredSkills, setPreferredSkills] = useState([]);
  const [reqSkillChoice, setReqSkillChoice] = useState('');
  const [reqCustomSkill, setReqCustomSkill] = useState('');
  const [prefSkillChoice, setPrefSkillChoice] = useState('');
  const [prefCustomSkill, setPrefCustomSkill] = useState('');

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [catsRes, skillsRes] = await Promise.all([
        adminListCategories(),
        getSkillsCatalog(),
      ]);
      const cats = catsRes?.data?.categories || [];
      setCategories(cats);
      setSkillsCatalog(skillsRes?.data?.skills || []);

      if (isEdit) {
        const jobRes = await adminGetJobDetails(jobId);
        const job = jobRes?.data?.job;
        if (job) {
          setForm({
            title: job.title || '',
            company_name: job.company_name || '',
            category_id: String(job.category_id || ''),
            location: job.location || '',
            employment_type: job.employment_type || 'Full-time',
            work_mode: job.work_mode || 'On-site',
            min_experience_years: String(job.min_experience_years ?? 0),
            max_experience_years:
              job.max_experience_years !== null && job.max_experience_years !== undefined
                ? String(job.max_experience_years)
                : '',
            min_salary:
              job.min_salary !== null && job.min_salary !== undefined
                ? String(job.min_salary)
                : '',
            max_salary:
              job.max_salary !== null && job.max_salary !== undefined
                ? String(job.max_salary)
                : '',
            salary_range: job.salary_range || '',
            required_education: job.required_education || '',
            application_deadline: job.application_deadline || '',
            job_status: job.job_status || 'Published',
            is_active: Boolean(job.is_active),
            description: job.description || '',
            additional_qualifications: job.additional_qualifications || '',
          });
          setRequiredSkills(job.required_skills || []);
          setPreferredSkills(job.preferred_skills || []);
        }
      } else if (cats.length > 0) {
        setForm((prev) => ({
          ...prev,
          category_id: String(cats[0].category_id),
        }));
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load job form data.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [isEdit, jobId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const addSkillToList = (targetType, skillObj) => {
    const cleanName = (skillObj.skill_name || '').trim();
    if (!cleanName) return;
    const isDuplicate =
      requiredSkills.some((s) => s.skill_name.toLowerCase() === cleanName.toLowerCase()) ||
      preferredSkills.some((s) => s.skill_name.toLowerCase() === cleanName.toLowerCase());
    if (isDuplicate) {
      setAlertState({
        variant: 'warning',
        message: `"${cleanName}" is already added to this job.`,
        errors: [],
      });
      return;
    }
    if (targetType === 'required') {
      setRequiredSkills((prev) => [...prev, skillObj]);
    } else {
      setPreferredSkills((prev) => [...prev, skillObj]);
    }
  };

  const handleAddCatalogSkill = (targetType) => {
    const chosenId = targetType === 'required' ? reqSkillChoice : prefSkillChoice;
    if (!chosenId) return;
    const found = skillsCatalog.find((s) => String(s.skill_id) === String(chosenId));
    if (!found) return;
    addSkillToList(targetType, {
      skill_id: found.skill_id,
      skill_name: found.skill_name,
      skill_category: found.skill_category,
    });
    if (targetType === 'required') setReqSkillChoice('');
    else setPrefSkillChoice('');
  };

  const handleAddCustomSkill = (targetType) => {
    const name = (targetType === 'required' ? reqCustomSkill : prefCustomSkill).trim();
    if (!name) return;
    const existing = skillsCatalog.find(
      (s) => s.skill_name.toLowerCase() === name.toLowerCase()
    );
    addSkillToList(
      targetType,
      existing
        ? {
            skill_id: existing.skill_id,
            skill_name: existing.skill_name,
            skill_category: existing.skill_category,
          }
        : { skill_name: name }
    );
    if (targetType === 'required') setReqCustomSkill('');
    else setPrefCustomSkill('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlertState({ variant: '', message: '', errors: [] });

    const payload = {
      title: form.title.trim(),
      company_name: form.company_name.trim(),
      category_id: Number(form.category_id),
      location: form.location.trim(),
      employment_type: form.employment_type,
      work_mode: form.work_mode,
      min_experience_years:
        form.min_experience_years === '' ? 0 : Number(form.min_experience_years),
      max_experience_years:
        form.max_experience_years === '' ? null : Number(form.max_experience_years),
      min_salary: form.min_salary === '' ? null : Number(form.min_salary),
      max_salary: form.max_salary === '' ? null : Number(form.max_salary),
      salary_range: form.salary_range.trim() || null,
      required_education: form.required_education.trim() || null,
      application_deadline: form.application_deadline || null,
      job_status: form.job_status,
      is_active: Boolean(form.is_active),
      description: form.description.trim(),
      additional_qualifications: form.additional_qualifications.trim() || null,
      required_skills: requiredSkills.map((s) => ({
        skill_id: s.skill_id || undefined,
        skill_name: s.skill_name,
      })),
      preferred_skills: preferredSkills.map((s) => ({
        skill_id: s.skill_id || undefined,
        skill_name: s.skill_name,
      })),
    };

    try {
      const res = isEdit
        ? await adminUpdateJob(jobId, payload)
        : await adminCreateJob(payload);
      const savedId = res?.data?.job?.job_id;
      navigate(savedId ? `/admin/jobs/${savedId}` : '/admin/jobs', {
        state: {
          flashMessage:
            res?.message || (isEdit ? 'Job updated successfully.' : 'Job created successfully.'),
        },
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to save job.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading job form..." />;
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">{isEdit ? 'Edit Job Posting' : 'Create New Job'}</h1>
          <p className="text-muted mb-0">
            Configure job details, required &amp; preferred skills, experience, salary, and publication status.
          </p>
        </div>
        <Link to="/admin/jobs" className="btn btn-outline-secondary">
          Back to Jobs List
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

      <form onSubmit={handleSubmit} className="d-flex flex-column gap-4">
        <div className="ra-card p-4">
          <h2 className="h5 fw-semibold mb-3">Basic Job Details</h2>
          <div className="row g-3">
            <div className="col-md-6">
              <label htmlFor="jobTitle" className="form-label small fw-semibold">
                Job Title *
              </label>
              <input
                id="jobTitle"
                type="text"
                className="form-control"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label htmlFor="companyName" className="form-label small fw-semibold">
                Company Name *
              </label>
              <input
                id="companyName"
                type="text"
                className="form-control"
                required
                value={form.company_name}
                onChange={(e) => setForm((p) => ({ ...p, company_name: e.target.value }))}
              />
            </div>
            <div className="col-md-4">
              <label htmlFor="jobCategory" className="form-label small fw-semibold">
                Job Category *
              </label>
              <select
                id="jobCategory"
                className="form-select"
                required
                value={form.category_id}
                onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
              >
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label htmlFor="jobLocation" className="form-label small fw-semibold">
                Job Location *
              </label>
              <input
                id="jobLocation"
                type="text"
                className="form-control"
                required
                placeholder="e.g. Bengaluru, India"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              />
            </div>
            <div className="col-6 col-md-2">
              <label htmlFor="employmentType" className="form-label small fw-semibold">
                Employment Type
              </label>
              <select
                id="employmentType"
                className="form-select"
                value={form.employment_type}
                onChange={(e) => setForm((p) => ({ ...p, employment_type: e.target.value }))}
              >
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
                <option value="Temporary">Temporary</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label htmlFor="workMode" className="form-label small fw-semibold">
                Work Mode
              </label>
              <select
                id="workMode"
                className="form-select"
                value={form.work_mode}
                onChange={(e) => setForm((p) => ({ ...p, work_mode: e.target.value }))}
              >
                <option value="On-site">On-site</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
              </select>
            </div>
          </div>
        </div>

        <div className="ra-card p-4">
          <h2 className="h5 fw-semibold mb-3">Requirements, Salary &amp; Status</h2>
          <div className="row g-3">
            <div className="col-6 col-md-3">
              <label htmlFor="minExp" className="form-label small fw-semibold">
                Min Experience (Years)
              </label>
              <input
                id="minExp"
                type="number"
                step="0.5"
                min="0"
                max="50"
                className="form-control"
                value={form.min_experience_years}
                onChange={(e) =>
                  setForm((p) => ({ ...p, min_experience_years: e.target.value }))
                }
              />
            </div>
            <div className="col-6 col-md-3">
              <label htmlFor="maxExp" className="form-label small fw-semibold">
                Max Experience (Years)
              </label>
              <input
                id="maxExp"
                type="number"
                step="0.5"
                min="0"
                max="50"
                className="form-control"
                value={form.max_experience_years}
                onChange={(e) =>
                  setForm((p) => ({ ...p, max_experience_years: e.target.value }))
                }
              />
            </div>
            <div className="col-6 col-md-3">
              <label htmlFor="minSalary" className="form-label small fw-semibold">
                Minimum Salary
              </label>
              <input
                id="minSalary"
                type="number"
                min="0"
                className="form-control"
                placeholder="e.g. 600000"
                value={form.min_salary}
                onChange={(e) => setForm((p) => ({ ...p, min_salary: e.target.value }))}
              />
            </div>
            <div className="col-6 col-md-3">
              <label htmlFor="maxSalary" className="form-label small fw-semibold">
                Maximum Salary
              </label>
              <input
                id="maxSalary"
                type="number"
                min="0"
                className="form-control"
                placeholder="e.g. 1200000"
                value={form.max_salary}
                onChange={(e) => setForm((p) => ({ ...p, max_salary: e.target.value }))}
              />
            </div>
            <div className="col-md-4">
              <label htmlFor="reqEducation" className="form-label small fw-semibold">
                Education Requirements
              </label>
              <input
                id="reqEducation"
                type="text"
                className="form-control"
                placeholder="e.g. Bachelor's in Computer Science"
                value={form.required_education}
                onChange={(e) =>
                  setForm((p) => ({ ...p, required_education: e.target.value }))
                }
              />
            </div>
            <div className="col-md-3">
              <label htmlFor="deadline" className="form-label small fw-semibold">
                Application Deadline
              </label>
              <input
                id="deadline"
                type="date"
                className="form-control"
                value={form.application_deadline}
                onChange={(e) =>
                  setForm((p) => ({ ...p, application_deadline: e.target.value }))
                }
              />
            </div>
            <div className="col-md-3">
              <label htmlFor="jobStatusSelect" className="form-label small fw-semibold">
                Job Status
              </label>
              <select
                id="jobStatusSelect"
                className="form-select"
                value={form.job_status}
                onChange={(e) => setForm((p) => ({ ...p, job_status: e.target.value }))}
              >
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
                <option value="Closed">Closed</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
            <div className="col-md-2 d-flex align-items-end">
              <div className="form-check mb-2">
                <input
                  id="jobIsActive"
                  type="checkbox"
                  className="form-check-input"
                  checked={form.is_active}
                  onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                />
                <label htmlFor="jobIsActive" className="form-check-label small fw-semibold">
                  Active
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Required & Preferred Skills */}
        <div className="row g-4">
          <div className="col-12 col-lg-6">
            <div className="ra-card p-4 h-100">
              <h2 className="h5 fw-semibold mb-2">Required Skills (50% Match Weight)</h2>
              <div className="d-flex flex-wrap gap-2 mb-3">
                {requiredSkills.length === 0 ? (
                  <span className="small text-muted">No required skills added yet.</span>
                ) : (
                  requiredSkills.map((s) => (
                    <span
                      key={s.skill_name}
                      className="badge rounded-pill text-bg-primary d-inline-flex align-items-center gap-2 px-3 py-2 fw-normal"
                    >
                      {s.skill_name}
                      <button
                        type="button"
                        className="btn-close btn-close-white"
                        style={{ fontSize: '0.6rem' }}
                        aria-label={`Remove required ${s.skill_name}`}
                        onClick={() =>
                          setRequiredSkills((prev) =>
                            prev.filter((item) => item.skill_name !== s.skill_name)
                          )
                        }
                      />
                    </span>
                  ))
                )}
              </div>
              <div className="input-group input-group-sm mb-2">
                <select
                  className="form-select"
                  aria-label="Select required skill from catalog"
                  value={reqSkillChoice}
                  onChange={(e) => setReqSkillChoice(e.target.value)}
                >
                  <option value="">Choose from Skills catalog...</option>
                  {skillsCatalog.map((s) => (
                    <option key={s.skill_id} value={s.skill_id}>
                      {s.skill_name} ({s.skill_category})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() => handleAddCatalogSkill('required')}
                >
                  Add
                </button>
              </div>
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Or type custom required skill..."
                  value={reqCustomSkill}
                  onChange={(e) => setReqCustomSkill(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => handleAddCustomSkill('required')}
                >
                  Add Custom
                </button>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div className="ra-card p-4 h-100">
              <h2 className="h5 fw-semibold mb-2">Preferred Skills (20% Match Weight)</h2>
              <div className="d-flex flex-wrap gap-2 mb-3">
                {preferredSkills.length === 0 ? (
                  <span className="small text-muted">No preferred skills added yet.</span>
                ) : (
                  preferredSkills.map((s) => (
                    <span
                      key={s.skill_name}
                      className="badge rounded-pill text-bg-info d-inline-flex align-items-center gap-2 px-3 py-2 fw-normal"
                    >
                      {s.skill_name}
                      <button
                        type="button"
                        className="btn-close"
                        style={{ fontSize: '0.6rem' }}
                        aria-label={`Remove preferred ${s.skill_name}`}
                        onClick={() =>
                          setPreferredSkills((prev) =>
                            prev.filter((item) => item.skill_name !== s.skill_name)
                          )
                        }
                      />
                    </span>
                  ))
                )}
              </div>
              <div className="input-group input-group-sm mb-2">
                <select
                  className="form-select"
                  aria-label="Select preferred skill from catalog"
                  value={prefSkillChoice}
                  onChange={(e) => setPrefSkillChoice(e.target.value)}
                >
                  <option value="">Choose from Skills catalog...</option>
                  {skillsCatalog.map((s) => (
                    <option key={s.skill_id} value={s.skill_id}>
                      {s.skill_name} ({s.skill_category})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() => handleAddCatalogSkill('preferred')}
                >
                  Add
                </button>
              </div>
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Or type custom preferred skill..."
                  value={prefCustomSkill}
                  onChange={(e) => setPrefCustomSkill(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => handleAddCustomSkill('preferred')}
                >
                  Add Custom
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="ra-card p-4">
          <h2 className="h5 fw-semibold mb-3">Description &amp; Additional Qualifications</h2>
          <div className="mb-3">
            <label htmlFor="jobDescription" className="form-label small fw-semibold">
              Job Description *
            </label>
            <textarea
              id="jobDescription"
              rows="5"
              className="form-control"
              required
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div>
            <label htmlFor="additionalQuals" className="form-label small fw-semibold">
              Additional Qualifications / Nice-to-Have Notes
            </label>
            <textarea
              id="additionalQuals"
              rows="2"
              className="form-control"
              value={form.additional_qualifications}
              onChange={(e) =>
                setForm((p) => ({ ...p, additional_qualifications: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="d-flex justify-content-end gap-2">
          <Link to="/admin/jobs" className="btn btn-outline-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary px-4" disabled={saving}>
            {saving ? 'Saving Job...' : isEdit ? 'Update Job' : 'Publish Job'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AdminJobFormPage;
