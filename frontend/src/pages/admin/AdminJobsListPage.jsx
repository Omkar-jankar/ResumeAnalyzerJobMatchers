import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import {
  adminActivateJob,
  adminCreateCategory,
  adminDeactivateJob,
  adminDeleteJob,
  adminListCategories,
  adminListJobs,
  adminUpdateCategory,
} from '../../services/jobService';
import { parseApiError } from '../../utils/errorParser';
import { formatDate } from '../../utils/formatters';

function AdminJobsListPage() {
  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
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
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [workModeFilter, setWorkModeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [busyJobId, setBusyJobId] = useState(null);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    job: null,
    action: 'delete',
    processing: false,
  });

  const loadJobsAndCategories = useCallback(async () => {
    setLoading(true);
    try {
      const [jobsRes, catsRes] = await Promise.all([
        adminListJobs({
          page,
          perPage: 10,
          search: searchQuery,
          categoryId: categoryFilter,
          status: statusFilter,
          workMode: workModeFilter,
        }),
        adminListCategories(),
      ]);
      setJobs(jobsRes?.data?.jobs || []);
      if (jobsRes?.data?.pagination) setPagination(jobsRes.data.pagination);
      setCategories(catsRes?.data?.categories || []);
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load jobs.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, categoryFilter, statusFilter, workModeFilter]);

  useEffect(() => {
    loadJobsAndCategories();
  }, [loadJobsAndCategories]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setCategoryFilter('');
    setStatusFilter('all');
    setWorkModeFilter('');
    setPage(1);
  };

  const handleToggleActive = async (job) => {
    setBusyJobId(job.job_id);
    try {
      const res = job.is_active
        ? await adminDeactivateJob(job.job_id)
        : await adminActivateJob(job.job_id);
      setAlertState({
        variant: 'success',
        message: res?.message || 'Job status updated.',
        errors: [],
      });
      await loadJobsAndCategories();
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to update job status.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setBusyJobId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmModal.job) return;
    setConfirmModal((p) => ({ ...p, processing: true }));
    try {
      const res = await adminDeleteJob(confirmModal.job.job_id);
      setAlertState({
        variant: 'success',
        message: res?.message || 'Job deleted successfully.',
        errors: [],
      });
      setConfirmModal({ isOpen: false, job: null, action: 'delete', processing: false });
      await loadJobsAndCategories();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to delete job.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
      setConfirmModal({ isOpen: false, job: null, action: 'delete', processing: false });
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setSavingCategory(true);
    try {
      const res = await adminCreateCategory({
        category_name: newCategoryName.trim(),
        description: newCategoryDesc.trim(),
      });
      setAlertState({
        variant: 'success',
        message: res?.message || 'Job category created.',
        errors: [],
      });
      setNewCategoryName('');
      setNewCategoryDesc('');
      await loadJobsAndCategories();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to create category.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setSavingCategory(false);
    }
  };

  const handleToggleCategoryActive = async (cat) => {
    try {
      await adminUpdateCategory(cat.category_id, { is_active: !cat.is_active });
      await loadJobsAndCategories();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to update category.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    }
  };

  const activeJobsOnPage = jobs.filter((j) => j.is_active && j.job_status === 'Published').length;
  const totalAppsOnPage = jobs.reduce((acc, j) => acc + (j.applications_count || 0), 0);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Admin Jobs Management</h1>
          <p className="text-muted mb-0">
            Create, edit, activate/deactivate, search, and manage job postings and categories.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => setShowCategoryManager((p) => !p)}
          >
            <i className="bi bi-folder2-open me-1" aria-hidden="true" />
            Manage Categories ({categories.length})
          </button>
          <Link to="/admin/applications" className="btn btn-outline-primary">
            <i className="bi bi-inbox me-1" aria-hidden="true" />
            Applications
          </Link>
          <Link to="/admin/jobs/new" className="btn btn-primary">
            <i className="bi bi-plus-circle me-1" aria-hidden="true" />
            Create Job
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

      <div className="row g-3">
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Matching Jobs Found"
            value={pagination.total_items}
            subtitle="Across current filter"
            icon="bi-briefcase"
            variant="primary"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Published (Page)"
            value={activeJobsOnPage}
            subtitle="Active & visible to job seekers"
            icon="bi-check-circle"
            variant="success"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Job Categories"
            value={categories.filter((c) => c.is_active).length}
            subtitle={`${categories.length} total categories`}
            icon="bi-tags"
            variant="info"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Applications (Page)"
            value={totalAppsOnPage}
            subtitle="Submitted across listed jobs"
            icon="bi-people"
            variant="secondary"
          />
        </div>
      </div>

      {showCategoryManager && (
        <div className="ra-card p-4">
          <h2 className="h5 fw-semibold mb-3">Job Categories</h2>
          <form onSubmit={handleCreateCategory} className="row g-2 align-items-end mb-3">
            <div className="col-md-4">
              <label htmlFor="newCategoryName" className="form-label small fw-semibold">
                Category Name
              </label>
              <input
                id="newCategoryName"
                type="text"
                className="form-control form-control-sm"
                placeholder="e.g. DevOps Engineer"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
              />
            </div>
            <div className="col-md-5">
              <label htmlFor="newCategoryDesc" className="form-label small fw-semibold">
                Description
              </label>
              <input
                id="newCategoryDesc"
                type="text"
                className="form-control form-control-sm"
                placeholder="Optional category summary"
                value={newCategoryDesc}
                onChange={(e) => setNewCategoryDesc(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <button
                type="submit"
                className="btn btn-primary btn-sm w-100"
                disabled={savingCategory || !newCategoryName.trim()}
              >
                {savingCategory ? 'Adding...' : 'Add Category'}
              </button>
            </div>
          </form>

          <div className="d-flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                type="button"
                className={`btn btn-sm ${
                  cat.is_active ? 'btn-outline-primary' : 'btn-outline-secondary opacity-75'
                }`}
                onClick={() => handleToggleCategoryActive(cat)}
                title="Click to toggle category active status"
              >
                {cat.category_name}{' '}
                <span className="badge text-bg-light ms-1">
                  {cat.is_active ? 'Active' : 'Inactive'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="ra-card p-3 p-md-4">
        <form onSubmit={handleSearchSubmit} className="row g-3 align-items-end">
          <div className="col-12 col-md-4">
            <label htmlFor="adminJobSearch" className="form-label small fw-semibold">
              Search Title, Company or Location
            </label>
            <input
              id="adminJobSearch"
              type="text"
              className="form-control"
              placeholder="e.g. Python Developer, Bengaluru..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-2">
            <label htmlFor="adminJobCat" className="form-label small fw-semibold">
              Category
            </label>
            <select
              id="adminJobCat"
              className="form-select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.category_name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label htmlFor="adminJobStatus" className="form-label small fw-semibold">
              Visibility
            </label>
            <select
              id="adminJobStatus"
              className="form-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label htmlFor="adminJobWorkMode" className="form-label small fw-semibold">
              Work Mode
            </label>
            <select
              id="adminJobWorkMode"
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
          <div className="col-6 col-md-2 d-flex gap-2">
            <button type="submit" className="btn btn-primary flex-grow-1">
              Search
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={handleResetFilters}
            >
              Reset
            </button>
          </div>
        </form>
      </div>

      {/* Jobs Table */}
      <div className="ra-card p-3 p-md-4">
        {loading ? (
          <LoadingSpinner label="Loading jobs..." />
        ) : jobs.length === 0 ? (
          <EmptyState
            icon="bi-briefcase"
            title="No jobs found"
            description="Create a new job posting or clear your search filters."
            action={
              <Link to="/admin/jobs/new" className="btn btn-primary">
                Create First Job
              </Link>
            }
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle ra-table">
                <thead>
                  <tr>
                    <th>Job Title &amp; Company</th>
                    <th>Category</th>
                    <th>Location &amp; Mode</th>
                    <th>Required Exp</th>
                    <th>Status</th>
                    <th>Apps</th>
                    <th>Created</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => {
                    const isBusy = busyJobId === job.job_id;
                    return (
                      <tr key={job.job_id}>
                        <td>
                          <Link
                            to={`/admin/jobs/${job.job_id}`}
                            className="fw-semibold text-decoration-none"
                          >
                            {job.title}
                          </Link>
                          <div className="small text-muted">{job.company_name}</div>
                        </td>
                        <td>
                          <span className="badge text-bg-light border text-dark">
                            {job.category_name}
                          </span>
                        </td>
                        <td className="small">
                          <div>{job.location}</div>
                          <span className="text-muted">
                            {job.work_mode} &bull; {job.employment_type}
                          </span>
                        </td>
                        <td className="small">
                          {job.min_experience_years}+ yrs
                        </td>
                        <td>
                          <div className="d-flex flex-column gap-1">
                            <StatusBadge isActive={job.is_active} />
                            <span className="small text-muted">{job.job_status}</span>
                          </div>
                        </td>
                        <td>
                          <Link
                            to={`/admin/applications?job_id=${job.job_id}`}
                            className="badge text-bg-info text-decoration-none"
                          >
                            {job.applications_count ?? 0}
                          </Link>
                        </td>
                        <td className="small text-muted">{formatDate(job.created_at)}</td>
                        <td className="text-end">
                          <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                            <Link
                              to={`/admin/jobs/${job.job_id}`}
                              className="btn btn-sm btn-outline-primary"
                            >
                              View
                            </Link>
                            <Link
                              to={`/admin/jobs/${job.job_id}/edit`}
                              className="btn btn-sm btn-outline-secondary"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                job.is_active
                                  ? 'btn-outline-warning'
                                  : 'btn-outline-success'
                              }`}
                              disabled={isBusy}
                              onClick={() => handleToggleActive(job)}
                            >
                              {job.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmModal({
                                  isOpen: true,
                                  job,
                                  action: 'delete',
                                  processing: false,
                                })
                              }
                            >
                              Delete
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
                {pagination.total_items} jobs)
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

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title="Delete Job Posting"
        message={
          confirmModal.job
            ? `Delete "${confirmModal.job.title}" at ${confirmModal.job.company_name}? Associated applications and match records will also be removed.`
            : ''
        }
        confirmLabel="Delete Job"
        confirmVariant="danger"
        isProcessing={confirmModal.processing}
        onConfirm={handleConfirmDelete}
        onCancel={() =>
          setConfirmModal({ isOpen: false, job: null, action: 'delete', processing: false })
        }
      />
    </div>
  );
}

export default AdminJobsListPage;
