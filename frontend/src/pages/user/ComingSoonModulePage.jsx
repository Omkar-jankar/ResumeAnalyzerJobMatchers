import React from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState';

function ComingSoonModulePage({ title, phaseLabel, description, icon }) {
  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h1 className="h3 fw-bold mb-1">{title}</h1>
          <p className="text-muted mb-0">
            Scheduled for implementation in {phaseLabel}.
          </p>
        </div>
        <span className="badge text-bg-primary">{phaseLabel}</span>
      </div>

      <div className="ra-card p-4">
        <EmptyState
          icon={icon}
          title={`${title} – Available in ${phaseLabel}`}
          description={description}
          action={
            <Link to="/dashboard" className="btn btn-outline-primary">
              <i className="bi bi-arrow-left me-2" aria-hidden="true" />
              Back to Dashboard
            </Link>
          }
        />
      </div>
    </div>
  );
}

export default ComingSoonModulePage;
