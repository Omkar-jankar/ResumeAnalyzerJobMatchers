import React from 'react';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatDateTime } from '../../utils/formatters';

function AdminUserDetailModal({ isOpen, loading, userDetail, errorMsg, onClose }) {
  if (!isOpen) return null;

  return (
    <>
      <div
        className="modal fade show d-block"
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        aria-labelledby="userDetailModalTitle"
      >
        <div className="modal-dialog modal-lg modal-dialog-centered">
          <div className="modal-content border-0 shadow">
            <div className="modal-header">
              <h5 className="modal-title fw-semibold" id="userDetailModalTitle">
                User Details
              </h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
            <div className="modal-body">
              {loading && <LoadingSpinner label="Loading user details..." />}
              {!loading && errorMsg && (
                <div className="alert alert-danger mb-0">{errorMsg}</div>
              )}
              {!loading && !errorMsg && userDetail && (
                <div className="row g-3 small">
                  <div className="col-12 col-md-6">
                    <div className="p-3 bg-light rounded h-100">
                      <div className="text-muted text-uppercase fw-semibold mb-2">
                        Account Info
                      </div>
                      <div className="mb-1">
                        <strong>User ID:</strong> #{userDetail.user_id}
                      </div>
                      <div className="mb-1">
                        <strong>Full Name:</strong> {userDetail.full_name}
                      </div>
                      <div className="mb-1">
                        <strong>Email:</strong> {userDetail.email}
                      </div>
                      <div className="mb-1">
                        <strong>Role:</strong> {userDetail.role}
                      </div>
                      <div className="mb-1">
                        <strong>Status:</strong>{' '}
                        <StatusBadge isActive={userDetail.is_active} />
                      </div>
                      <div className="mb-1">
                        <strong>Registered:</strong> {formatDateTime(userDetail.created_at)}
                      </div>
                      <div>
                        <strong>Last Login:</strong> {formatDateTime(userDetail.last_login_at)}
                      </div>
                    </div>
                  </div>
                  <div className="col-12 col-md-6">
                    <div className="p-3 bg-light rounded h-100">
                      <div className="text-muted text-uppercase fw-semibold mb-2">
                        Profile Info
                      </div>
                      <div className="mb-1">
                        <strong>Mobile:</strong>{' '}
                        {userDetail.profile?.mobile_number ||
                          userDetail.profile?.phone ||
                          '—'}
                      </div>
                      <div className="mb-1">
                        <strong>Location:</strong> {userDetail.profile?.location || '—'}
                      </div>
                      <div className="mb-1">
                        <strong>Headline:</strong> {userDetail.profile?.headline || '—'}
                      </div>
                      <div className="mb-1">
                        <strong>Experience:</strong>{' '}
                        {userDetail.profile?.total_experience_years ?? 0} year(s)
                      </div>
                      <div>
                        <strong>Summary:</strong>{' '}
                        {userDetail.profile?.summary || 'No summary provided.'}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer bg-light">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show" />
    </>
  );
}

export default AdminUserDetailModal;
