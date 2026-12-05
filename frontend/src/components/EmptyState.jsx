import React from 'react';

function EmptyState({
  icon = 'bi-inbox',
  title,
  description,
  action,
}) {
  return (
    <div className="text-center py-5 px-3">
      <div className="mb-3 text-primary opacity-75">
        <i className={`bi ${icon} display-5`} aria-hidden="true" />
      </div>
      <h3 className="h5 fw-semibold mb-2">{title}</h3>
      <p className="text-muted mx-auto mb-3" style={{ maxWidth: '460px' }}>
        {description}
      </p>
      {action && <div>{action}</div>}
    </div>
  );
}

export default EmptyState;
