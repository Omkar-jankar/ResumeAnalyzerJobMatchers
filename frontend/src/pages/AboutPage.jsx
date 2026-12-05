import React from 'react';
import { Link } from 'react-router-dom';

function AboutPage() {
  return (
    <div className="container py-4 py-md-5">
      <div className="ra-card p-4 p-md-5">
        <h1 className="h3 fw-bold mb-3">About Resume Analyzer and Job Matching System</h1>
        <p className="text-muted mb-4">
          This platform connects job seekers and administrators through a unified
          Python Flask REST API and Microsoft SQL Server database. Every score and
          compatibility breakdown is designed to be transparent and explainable.
        </p>

        <div className="row g-4 mb-4">
          <div className="col-12 col-md-6">
            <h2 className="h5 fw-semibold">Approved Architecture</h2>
            <ul className="text-muted mb-0">
              <li>Frontend: React.js, Vite, Bootstrap 5, Axios</li>
              <li>Backend: Python, Flask, SQLAlchemy, JWT Auth</li>
              <li>Database: Microsoft SQL Server (ResumeAnalyzerDB)</li>
              <li>Mobile: Android WebView + GitHub Actions APK (Phase 7)</li>
            </ul>
          </div>
          <div className="col-12 col-md-6">
            <h2 className="h5 fw-semibold">Explainable Matching Weights</h2>
            <ul className="text-muted mb-0">
              <li>Skills Match: 55%</li>
              <li>Experience Compatibility: 20%</li>
              <li>Education Compatibility: 15%</li>
              <li>Description &amp; Qualifications: 10%</li>
            </ul>
          </div>
        </div>

        <Link to="/" className="btn btn-primary">
          <i className="bi bi-arrow-left me-2" aria-hidden="true" />
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default AboutPage;
