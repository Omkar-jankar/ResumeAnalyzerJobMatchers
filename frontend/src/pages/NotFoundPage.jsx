import React from 'react';
import { Link } from 'react-router-dom';

function NotFoundPage() {
  return (
    <div className="container py-5 text-center">
      <div className="ra-card p-5 mx-auto" style={{ maxWidth: '520px' }}>
        <div className="display-4 fw-bold text-primary mb-2">404</div>
        <h1 className="h4 fw-semibold mb-2">Page Not Found</h1>
        <p className="text-muted mb-4">
          The page you requested does not exist or has been moved.
        </p>
        <Link to="/" className="btn btn-primary">
          Return Home
        </Link>
      </div>
    </div>
  );
}

export default NotFoundPage;
