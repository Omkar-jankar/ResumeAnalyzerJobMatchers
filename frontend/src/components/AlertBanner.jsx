import React from 'react';

function AlertBanner({
  variant = 'danger',
  message,
  errors = [],
  onDismiss,
}) {
  if (!message && (!errors || errors.length === 0)) return null;

  const iconClass =
    variant === 'success'
      ? 'bi-check-circle-fill'
      : variant === 'warning'
        ? 'bi-exclamation-triangle-fill'
        : variant === 'info'
          ? 'bi-info-circle-fill'
          : 'bi-exclamation-octagon-fill';

  return (
    <div
      className={`alert alert-${variant} alert-dismissible fade show d-flex align-items-start gap-2`}
      role="alert"
    >
      <i className={`bi ${iconClass} mt-1`} aria-hidden="true" />
      <div className="flex-grow-1">
        {message && <div className="fw-semibold">{message}</div>}
        {Array.isArray(errors) && errors.length > 0 && (
          <ul className="mb-0 mt-1 ps-3 small">
            {errors.map((err, index) => (
              <li key={`${err}-${index}`}>{err}</li>
            ))}
          </ul>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          className="btn-close"
          aria-label="Close"
          onClick={onDismiss}
        />
      )}
    </div>
  );
}

export default AlertBanner;
