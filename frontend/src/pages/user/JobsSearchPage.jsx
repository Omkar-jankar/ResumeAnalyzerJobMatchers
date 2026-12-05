import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import { listCategories, searchJobs } from '../../services/jobService';
import { parseApiError } from '../../utils/errorParser';
import { formatDate } from '../../utils/formatters';

function formatSalaryLabel(job) {
  if (job.salary_range) return job.salary_range;
  if (job.min_salary != null || job.max_salary != null) {
    const min = job.min_salary != null ? Number(job.min_salary).toLocaleString() : '0';
    const max = job.max_salary != null ? Number(job.max_salary).toLocaleString() : 'Open';
    return `${min} – ${max}`;
  }
  return 'Not disclosed';
}

function JobsSearchPage() {
  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: 10,
    total_items: 0,
    total_pages: 0,
    has_next: false,
    has_prev: false,
  });

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [experienceFilter, setExperienceFilter] = useState('');
  const [employmentTypeFilter, setEmploymentTypeFilter] = useState('');
  const [workModeFilter, setWorkModeFilter] = useState('');
  const [minSalaryFilter, setMinSalaryFilter] = useState('');
  const [maxSalaryFilter, setMaxSalaryFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    listCategories({ activeOnly: true })
      .then((res) => {
        if (active) setCategories(res?.data?.categories || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await searchJobs({
        page,
        perPage: 10,
        search: searchQuery,
        categoryId: categoryFilter,
        location: locationFilter,
        experience: experienceFilter,
        employmentType: employmentTypeFilter,
        workMode: workModeFilter,
        minSalary: minSalaryFilter,
        maxSalary: maxSalaryFilter,
      });
      setJobs(res?.data?.jobs || []);
      if (res?.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load published jobs.');
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    searchQuery,
    categoryFilter,
    locationFilter,
    experienceFilter,
    employmentTypeFilter,
    workModeFilter,
    minSalaryFilter,
    maxSalaryFilter,
  ]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleReset = () => {
    setSearchInput('');
    setSearchQuery('');
    setCategoryFilter('');
    setLocationFilter('');
    setExperienceFilter('');
    setEmploymentTypeFilter('');
    setWorkModeFilter('');
    setMinSalaryFilter('');
    setMaxSalaryFilter('');
    setPage(1);
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Browse Active Jobs</h1>
          <p className="text-muted mb-0">
            Search published job openings, inspect required skills, check your resume match, and apply.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/recommended-jobs" className="btn btn-primary">
            <i className="bi bi-stars me-1" aria-hidden="true" />
            Recommended For Me
          </Link>
          <Link to="/applications" className="btn btn-outline-secondary">
            <i className="bi bi-send-check me-1" aria-hidden="true" />
            My Applications
          </Link>
        </div>
      </div>

      <AlertBanner
        variant="danger"
        message={errorMsg}
        onDismiss={() => setErrorMsg('')}
      />

      {/* Search & Filters */}
      <div className="ra-card p-3 p-md-4">
        <form onSubmit={handleSearchSubmit} className="row g-3 align-items-end">
          <div className="col-12 col-md-4">
            <label htmlFor="jobSearchKeyword" className="form-label small fw-semibold">
              Job Title or Company
            </label>
            <input
              id="jobSearchKeyword"
              type="text"
              className="form-control"
              placeholder="e.g. Python Developer, Full Stack..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="col-6 col-md-3">
            <label htmlFor="jobSearchCategory" className="form-label small fw-semibold">
              Category
            </label>
            <select
              id="jobSearchCategory"
              className="form-select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.category_id} value={cat.category_id}>
                  {cat.category_name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-3">
            <label htmlFor="jobSearchLocation" className="form-label small fw-semibold">
              Location
            </label>
            <input
              id="jobSearchLocation"
              type="text"
              className="form-control"
              placeholder="e.g. Bengaluru, Remote"
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-6 col-md-2">
            <label htmlFor="jobSearchWorkMode" className="form-label small fw-semibold">
              Work Mode
            </label>
            <select
              id="jobSearchWorkMode"
              className="form-select"
              value={workModeFilter}
              onChange={(e) => {
                setWorkModeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </div>

          <div className="col-6 col-md-3">
            <label htmlFor="jobSearchEmpType" className="form-label small fw-semibold">
              Employment Type
            </label>
            <select
              id="jobSearchEmpType"
              className="form-select"
              value={employmentTypeFilter}
              onChange={(e) => {
                setEmploymentTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Types</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Part-Time">Part-Time</option>
              <option value="Internship">Internship</option>
              <option value="Contract">Contract</option>
              <option value="Freelance">Freelance</option>
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label htmlFor="jobSearchExp" className="form-label small fw-semibold">
              Your Max Exp (yrs)
            </label>
            <input
              id="jobSearchExp"
              type="number"
              min="0"
              step="0.5"
              className="form-control"
              placeholder="e.g. 2"
              value={experienceFilter}
              onChange={(e) => {
                setExperienceFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-6 col-md-2">
            <label htmlFor="jobSearchMinSalary" className="form-label small fw-semibold">
              Min Salary
            </label>
            <input
              id="jobSearchMinSalary"
              type="number"
              min="0"
              className="form-control"
              placeholder="e.g. 500000"
              value={minSalaryFilter}
              onChange={(e) => {
                setMinSalaryFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-6 col-md-2">
            <label htmlFor="jobSearchMaxSalary" className="form-label small fw-semibold">
              Max Salary
            </label>
            <input
              id="jobSearchMaxSalary"
              type="number"
              min="0"
              className="form-control"
              placeholder="e.g. 1500000"
              value={maxSalaryFilter}
              onChange={(e) => {
                setMaxSalaryFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-12 col-md-3 d-flex gap-2">
            <button type="submit" className="btn btn-primary flex-grow-1">
              <i className="bi bi-search me-1" aria-hidden="true" />
              Search Jobs
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={handleReset}
            >
              Reset
            </button>
          </div>
        </form>
      </div>

      {/* Results */}
      {loading ? (
        <LoadingSpinner label="Searching active jobs..." />
      ) : jobs.length === 0 ? (
        <div className="ra-card p-4">
          <EmptyState
            icon="bi-briefcase"
            title="No active jobs found"
            description="Try clearing some filters or check back as administrators publish new openings."
            action={
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={handleReset}
              >
                Clear All Filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {jobs.map((job) => (
            <div key={job.job_id} className="ra-card p-3 p-md-4">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                <div className="flex-grow-1">
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                    <h2 className="h5 fw-bold mb-0">
                      <Link
                        to={`/jobs/${job.job_id}`}
                        className="text-decoration-none text-dark"
                      >
                        {job.title}
                      </Link>
                    </h2>
                    <span className="badge text-bg-light border text-dark">
                      {job.category_name}
                    </span>
                    <span className="badge text-bg-primary-subtle text-primary border border-primary-subtle">
                      {job.work_mode}
                    </span>
                  </div>
                  <div className="text-muted small mb-2">
                    <strong className="text-dark">{job.company_name}</strong> &bull;{' '}
                    <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                    {job.location} &bull; {job.employment_type} &bull;{' '}
                    {job.min_experience_years}
                    {job.max_experience_years != null
                      ? `–${job.max_experience_years}`
                      : '+'}{' '}
                    yrs exp
                  </div>
                  <p className="text-muted small mb-2" style={{ maxWidth: '820px' }}>
                    {job.description?.length > 180
                      ? `${job.description.slice(0, 180)}...`
                      : job.description}
                  </p>
                  <div className="d-flex flex-wrap gap-1 mb-2">
                    {(job.required_skills || []).slice(0, 6).map((s) => (
                      <span
                        key={s.skill_id}
                        className="badge text-bg-secondary fw-normal"
                      >
                        {s.skill_name}
                      </span>
                    ))}
                    {(job.required_skills || []).length > 6 && (
                      <span className="badge text-bg-light border text-muted">
                        +{(job.required_skills || []).length - 6} more
                      </span>
                    )}
                  </div>
                  <div className="small text-muted d-flex flex-wrap gap-3">
                    <span>
                      <i className="bi bi-cash-stack me-1" aria-hidden="true" />
                      Salary: <strong className="text-dark">{formatSalaryLabel(job)}</strong>
                    </span>
                    {job.application_deadline && (
                      <span>
                        <i className="bi bi-calendar-event me-1" aria-hidden="true" />
                        Deadline: <strong>{formatDate(job.application_deadline)}</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="d-flex flex-wrap flex-md-column gap-2">
                  <Link to={`/jobs/${job.job_id}`} className="btn btn-primary btn-sm">
                    View Details
                  </Link>
                  <Link
                    to={`/jobs/${job.job_id}/match`}
                    className="btn btn-outline-primary btn-sm"
                  >
                    Check Match %
                  </Link>
                  <Link
                    to={`/jobs/${job.job_id}/skill-gap`}
                    className="btn btn-outline-secondary btn-sm"
                  >
                    Skill Gap
                  </Link>
                </div>
              </div>
            </div>
          ))}

          <div className="ra-card p-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="small text-muted">
              Page <strong>{pagination.page}</strong> of{' '}
              <strong>{Math.max(pagination.total_pages, 1)}</strong> (
              {pagination.total_items} jobs found)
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
        </div>
      )}
    </div>
  );
}

export default JobsSearchPage;
