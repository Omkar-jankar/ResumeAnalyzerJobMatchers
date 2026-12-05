import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { getUserStatistics, listUsers } from '../../services/adminService';
import { adminListApplications, adminListJobs } from '../../services/jobService';
import { parseApiError } from '../../utils/errorParser';
import { formatDate } from '../../utils/formatters';

function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [recentUsers, setRecentUsers] = useState([]);
  const [recruitmentStats, setRecruitmentStats] = useState({
    totalJobs: 0,
    totalApplications: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadAdminOverview = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [statsRes, usersRes, jobsRes, appsRes] = await Promise.all([
        getUserStatistics(),
        listUsers({ page: 1, perPage: 5 }),
        adminListJobs({ page: 1, perPage: 1 }).catch(() => null),
        adminListApplications({ page: 1, perPage: 1 }).catch(() => null),
      ]);
      setStats(statsRes?.data || null);
      setRecentUsers(usersRes?.data?.users || []);
      setRecruitmentStats({
        totalJobs: jobsRes?.data?.pagination?.total_items ?? 0,
        totalApplications: appsRes?.data?.pagination?.total_items ?? 0,
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load admin statistics.');
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminOverview();
  }, []);

  if (loading) {
    return <LoadingSpinner label="Loading admin dashboard..." />;
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h1 className="h3 fw-bold mb-1">Admin Dashboard</h1>
          <p className="text-muted mb-0">
            Live user statistics and account oversight from ResumeAnalyzerDB.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline-primary btn-sm"
          onClick={loadAdminOverview}
        >
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
          Refresh Stats
        </button>
      </div>

      <AlertBanner
        variant="danger"
        message={errorMsg}
        onDismiss={() => setErrorMsg('')}
      />

      <div className="row g-3">
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Total Users"
            value={stats?.total_users ?? 0}
            subtitle="All registered accounts"
            icon="bi-people"
            variant="primary"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Active Users"
            value={stats?.active_users ?? 0}
            subtitle="Accounts enabled for login"
            icon="bi-person-check"
            variant="success"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Inactive Users"
            value={stats?.inactive_users ?? 0}
            subtitle="Deactivated accounts"
            icon="bi-person-slash"
            variant="secondary"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-3">
          <StatCard
            title="Job Seekers"
            value={stats?.roles?.JobSeeker ?? 0}
            subtitle={`Admins: ${stats?.roles?.Admin ?? 0}`}
            icon="bi-briefcase"
            variant="info"
          />
        </div>
      </div>

      {/* Recruitment & Jobs Quick Actions */}
      <div className="ra-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h2 className="h5 fw-semibold mb-1">Jobs &amp; Applications Oversight</h2>
            <p className="text-muted small mb-0">
              Currently tracking <strong>{recruitmentStats.totalJobs}</strong> job posting(s)
              and <strong>{recruitmentStats.totalApplications}</strong> submitted application(s).
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Link to="/admin/jobs" className="btn btn-outline-primary btn-sm">
              <i className="bi bi-briefcase me-1" aria-hidden="true" />
              Manage Jobs ({recruitmentStats.totalJobs})
            </Link>
            <Link to="/admin/jobs/new" className="btn btn-primary btn-sm">
              <i className="bi bi-plus-circle me-1" aria-hidden="true" />
              Create Job
            </Link>
            <Link to="/admin/applications" className="btn btn-outline-secondary btn-sm">
              <i className="bi bi-inbox me-1" aria-hidden="true" />
              Review Applications ({recruitmentStats.totalApplications})
            </Link>
          </div>
        </div>
      </div>

      <div className="ra-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h5 fw-semibold mb-0">Recent Registered Users</h2>
          <Link to="/admin/users" className="btn btn-primary btn-sm">
            <i className="bi bi-people me-1" aria-hidden="true" />
            Manage All Users
          </Link>
        </div>

        {recentUsers.length === 0 ? (
          <EmptyState
            icon="bi-people"
            title="No Users Found"
            description="No user records were returned from the database."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle ra-table mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Full Name</th>
                  <th>Email</th>
                  <th>Mobile Number</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {recentUsers.map((u) => (
                  <tr key={u.user_id}>
                    <td className="fw-semibold">#{u.user_id}</td>
                    <td>{u.full_name}</td>
                    <td>{u.email}</td>
                    <td>{u.profile?.mobile_number || u.profile?.phone || '—'}</td>
                    <td>
                      <span
                        className={`badge ${
                          u.role === 'Admin'
                            ? 'text-bg-primary'
                            : 'text-bg-light border text-dark'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td>
                      <StatusBadge isActive={u.is_active} />
                    </td>
                    <td className="text-muted small">{formatDate(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminDashboardPage;
