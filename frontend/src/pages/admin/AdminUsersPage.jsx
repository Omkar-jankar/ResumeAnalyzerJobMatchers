import React, { useCallback, useEffect, useState } from 'react';
import AlertBanner from '../../components/AlertBanner';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import {
  activateUserAccount,
  deactivateUserAccount,
  getUserDetails,
  listUsers,
} from '../../services/adminService';
import { parseApiError } from '../../utils/errorParser';
import { formatDate } from '../../utils/formatters';
import AdminUserDetailModal from './AdminUserDetailModal';

function AdminUsersPage() {
  const { user: currentAdmin } = useAuth();

  const [users, setUsers] = useState([]);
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
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const [detailModal, setDetailModal] = useState({
    isOpen: false,
    loading: false,
    userDetail: null,
    errorMsg: '',
  });

  const [confirmAction, setConfirmAction] = useState({
    isOpen: false,
    targetUser: null,
    actionType: 'deactivate',
    processing: false,
  });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listUsers({
        page,
        perPage: 10,
        search: searchQuery,
        status: statusFilter,
        role: roleFilter,
      });
      setUsers(res?.data?.users || []);
      if (res?.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to fetch users.');
      setAlertState({
        variant: 'danger',
        message: parsed.message,
        errors: parsed.errors,
      });
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter, roleFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setStatusFilter('all');
    setRoleFilter('');
    setPage(1);
  };

  const handleOpenDetail = async (userId) => {
    setDetailModal({
      isOpen: true,
      loading: true,
      userDetail: null,
      errorMsg: '',
    });
    try {
      const res = await getUserDetails(userId);
      setDetailModal({
        isOpen: true,
        loading: false,
        userDetail: res?.data || null,
        errorMsg: '',
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to load user details.');
      setDetailModal({
        isOpen: true,
        loading: false,
        userDetail: null,
        errorMsg: parsed.message,
      });
    }
  };

  const handleRequestStatusChange = (targetUser) => {
    setConfirmAction({
      isOpen: true,
      targetUser,
      actionType: targetUser.is_active ? 'deactivate' : 'activate',
      processing: false,
    });
  };

  const handleConfirmStatusChange = async () => {
    const { targetUser, actionType } = confirmAction;
    if (!targetUser) return;

    setConfirmAction((prev) => ({ ...prev, processing: true }));
    setAlertState({ variant: '', message: '', errors: [] });

    try {
      const res =
        actionType === 'activate'
          ? await activateUserAccount(targetUser.user_id)
          : await deactivateUserAccount(targetUser.user_id);

      setAlertState({
        variant: 'success',
        message: res?.message || 'User status updated successfully.',
        errors: [],
      });
      setConfirmAction({
        isOpen: false,
        targetUser: null,
        actionType: 'deactivate',
        processing: false,
      });
      fetchUsers();
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to update user status.');
      setAlertState({
        variant: 'danger',
        message: parsed.message,
        errors: parsed.errors,
      });
      setConfirmAction({
        isOpen: false,
        targetUser: null,
        actionType: 'deactivate',
        processing: false,
      });
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h1 className="h3 fw-bold mb-1">User Management</h1>
        <p className="text-muted mb-0">
          Search, filter, inspect, and activate or deactivate user accounts.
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

      {/* Filters Bar */}
      <div className="ra-card p-3 p-md-4">
        <form onSubmit={handleSearchSubmit} className="row g-3 align-items-end">
          <div className="col-12 col-md-5">
            <label htmlFor="userSearchInput" className="form-label small fw-semibold">
              Search Name or Email
            </label>
            <div className="input-group">
              <span className="input-group-text bg-white">
                <i className="bi bi-search text-muted" aria-hidden="true" />
              </span>
              <input
                id="userSearchInput"
                type="text"
                className="form-control"
                placeholder="Search by full name or email..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
          </div>

          <div className="col-6 col-md-2">
            <label htmlFor="statusFilter" className="form-label small fw-semibold">
              Account Status
            </label>
            <select
              id="statusFilter"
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
            <label htmlFor="roleFilter" className="form-label small fw-semibold">
              Role
            </label>
            <select
              id="roleFilter"
              className="form-select"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Roles</option>
              <option value="JobSeeker">JobSeeker</option>
              <option value="Admin">Admin</option>
            </select>
          </div>

          <div className="col-12 col-md-3 d-flex gap-2">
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

      {/* Users Table */}
      <div className="ra-card p-3 p-md-4">
        {loading ? (
          <LoadingSpinner label="Loading users..." />
        ) : users.length === 0 ? (
          <EmptyState
            icon="bi-people"
            title="No matching users found"
            description="Try clearing or adjusting your search keywords, role filter, or status filter."
            action={
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={handleResetFilters}
              >
                Clear Filters
              </button>
            }
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle ra-table">
                <thead>
                  <tr>
                    <th>User ID</th>
                    <th>Full Name</th>
                    <th>Email</th>
                    <th>Mobile Number</th>
                    <th>Role</th>
                    <th>Account Status</th>
                    <th>Registration Date</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isSelf = currentAdmin?.user_id === u.user_id;
                    return (
                      <tr key={u.user_id}>
                        <td className="fw-semibold">#{u.user_id}</td>
                        <td>{u.full_name}</td>
                        <td>{u.email}</td>
                        <td>
                          {u.profile?.mobile_number || u.profile?.phone || '—'}
                        </td>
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
                        <td className="text-muted small">
                          {formatDate(u.created_at)}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleOpenDetail(u.user_id)}
                            >
                              <i className="bi bi-eye me-1" aria-hidden="true" />
                              View
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                u.is_active
                                  ? 'btn-outline-danger'
                                  : 'btn-outline-success'
                              }`}
                              disabled={isSelf && u.is_active}
                              title={
                                isSelf && u.is_active
                                  ? 'You cannot deactivate your own active account'
                                  : ''
                              }
                              onClick={() => handleRequestStatusChange(u)}
                            >
                              {u.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2">
              <div className="small text-muted">
                Showing page <strong>{pagination.page}</strong> of{' '}
                <strong>{Math.max(pagination.total_pages, 1)}</strong> (
                {pagination.total_items} total user{pagination.total_items === 1 ? '' : 's'})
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

      <AdminUserDetailModal
        isOpen={detailModal.isOpen}
        loading={detailModal.loading}
        userDetail={detailModal.userDetail}
        errorMsg={detailModal.errorMsg}
        onClose={() =>
          setDetailModal({
            isOpen: false,
            loading: false,
            userDetail: null,
            errorMsg: '',
          })
        }
      />

      <ConfirmModal
        isOpen={confirmAction.isOpen}
        title={
          confirmAction.actionType === 'activate'
            ? 'Activate User Account'
            : 'Deactivate User Account'
        }
        message={
          confirmAction.targetUser
            ? `Are you sure you want to ${confirmAction.actionType} "${confirmAction.targetUser.full_name}" (${confirmAction.targetUser.email})?`
            : ''
        }
        confirmLabel={
          confirmAction.actionType === 'activate' ? 'Activate User' : 'Deactivate User'
        }
        confirmVariant={confirmAction.actionType === 'activate' ? 'success' : 'danger'}
        isProcessing={confirmAction.processing}
        onConfirm={handleConfirmStatusChange}
        onCancel={() =>
          setConfirmAction({
            isOpen: false,
            targetUser: null,
            actionType: 'deactivate',
            processing: false,
          })
        }
      />
    </div>
  );
}

export default AdminUsersPage;
