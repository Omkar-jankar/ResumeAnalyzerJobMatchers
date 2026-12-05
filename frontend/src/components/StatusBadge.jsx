import React from 'react';

function StatusBadge({ isActive, activeLabel = 'Active', inactiveLabel = 'Inactive' }) {
  return isActive ? (
    <span className="badge rounded-pill text-bg-success">
      <i className="bi bi-check-circle me-1" aria-hidden="true" />
      {activeLabel}
    </span>
  ) : (
    <span className="badge rounded-pill text-bg-secondary">
      <i className="bi bi-slash-circle me-1" aria-hidden="true" />
      {inactiveLabel}
    </span>
  );
}

export default StatusBadge;
