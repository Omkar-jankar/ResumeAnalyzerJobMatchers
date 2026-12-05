import React from 'react';

function LoadingSpinner({ fullScreen = false, label = 'Loading...' }) {
  const content = (
    <div className="d-flex flex-column align-items-center justify-content-center gap-2 py-4">
      <div className="spinner-border text-primary" role="status" aria-hidden="true" />
      <span className="text-muted small">{label}</span>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light">
        {content}
      </div>
    );
  }

  return content;
}

export default LoadingSpinner;
