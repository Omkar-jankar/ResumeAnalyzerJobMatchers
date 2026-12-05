import React from 'react';

function StatCard({
  title,
  value,
  subtitle,
  icon = 'bi-bar-chart',
  variant = 'primary',
}) {
  return (
    <div className="ra-card p-3 p-md-4 h-100">
      <div className="d-flex align-items-start justify-content-between gap-3">
        <div>
          <div className="text-muted small fw-semibold text-uppercase mb-1">
            {title}
          </div>
          <div className="fs-3 fw-bold mb-1">{value}</div>
          {subtitle && <div className="text-muted small">{subtitle}</div>}
        </div>
        <div
          className={`ra-stat-icon bg-${variant} bg-opacity-10 text-${variant}`}
          aria-hidden="true"
        >
          <i className={`bi ${icon}`} />
        </div>
      </div>
    </div>
  );
}

export default StatCard;
