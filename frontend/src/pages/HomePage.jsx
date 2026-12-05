import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { fetchHealthStatus } from '../services/healthService';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Upload PDF or DOCX',
    text: 'Upload resumes securely with server-side file type & size validation.',
    icon: 'bi-file-earmark-arrow-up',
  },
  {
    step: '02',
    title: 'Extract & Review Data',
    text: 'Automatically parse skills, education, projects, and edit fields manually.',
    icon: 'bi-sliders',
  },
  {
    step: '03',
    title: 'Explainable Job Match',
    text: 'Compare resume competencies against job requirements with clear weights.',
    icon: 'bi-diagram-3',
  },
  {
    step: '04',
    title: 'Skill Gap & Apply',
    text: 'Inspect missing skills, review recommendations, and track application status.',
    icon: 'bi-send-check',
  },
];

function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const [healthState, setHealthState] = useState({
    loading: true,
    error: null,
    payload: null,
  });

  const checkBackend = async () => {
    setHealthState({ loading: true, error: null, payload: null });
    try {
      const result = await fetchHealthStatus();
      setHealthState({
        loading: false,
        error: null,
        payload: result.data,
      });
    } catch {
      setHealthState({
        loading: false,
        error: 'Unable to reach Flask API. Confirm backend is running on port 5000.',
        payload: null,
      });
    }
  };

  useEffect(() => {
    checkBackend();
  }, []);

  const dbConnected = healthState.payload?.database?.connected === true;
  const dashboardPath =
    (user?.role || '').toLowerCase() === 'admin' ? '/admin/dashboard' : '/dashboard';

  return (
    <div className="container-fluid ra-container-wide px-3 px-lg-4 px-xl-5 py-4 py-lg-5">
      {/* Desktop Multi-Column Hero Section */}
      <section className="ra-hero-banner p-4 p-lg-5 mb-5 shadow-sm">
        <div className="row g-4 align-items-center">
          <div className="col-12 col-xl-7">
            <span className="badge bg-white bg-opacity-10 border border-white border-opacity-25 text-white mb-3 px-3 py-2">
              <i className="bi bi-cpu me-2" aria-hidden="true" />
              Explainable Career &amp; Skill Intelligence Platform
            </span>
            <h1 className="display-5 fw-bold mb-3">
              Resume Analyzer and Job Matching System
            </h1>
            <p className="lead text-white-50 mb-4" style={{ maxWidth: '680px' }}>
              Analyze PDF and DOCX resumes, verify extracted skills and experience,
              score candidate-to-role compatibility transparently, and manage
              hiring pipelines across dedicated Job Seeker and Admin web portals.
            </p>
            <div className="d-flex flex-wrap gap-3">
              {isAuthenticated ? (
                <Link to={dashboardPath} className="btn btn-light btn-lg fw-semibold px-4">
                  <i className="bi bi-speedometer2 me-2" aria-hidden="true" />
                  Open Workspace
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-light btn-lg fw-semibold px-4">
                    <i className="bi bi-person-plus me-2" aria-hidden="true" />
                    Create Job Seeker Account
                  </Link>
                  <Link to="/login" className="btn btn-outline-light btn-lg px-4">
                    <i className="bi bi-box-arrow-in-right me-2" aria-hidden="true" />
                    Sign In
                  </Link>
                </>
              )}
              <Link to="/about" className="btn btn-outline-light btn-lg px-4">
                Scoring Architecture
              </Link>
            </div>
          </div>

          <div className="col-12 col-xl-5">
            <div className="bg-white bg-opacity-10 border border-white border-opacity-25 rounded-4 p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <span className="fw-semibold small text-uppercase text-white-50">
                  Explainable Matching Weights
                </span>
                <span className="badge text-bg-light text-primary">100% Transparent</span>
              </div>
              {[
                { label: 'Required Technical Skills', pct: 50 },
                { label: 'Preferred / Nice-to-Have Skills', pct: 20 },
                { label: 'Experience Alignment', pct: 15 },
                { label: 'Education Requirement', pct: 10 },
                { label: 'Additional Qualifications', pct: 5 },
              ].map((row) => (
                <div key={row.label} className="mb-3 last-child-mb-0">
                  <div className="d-flex justify-content-between small mb-1">
                    <span>{row.label}</span>
                    <span className="fw-bold ra-tabular-nums">{row.pct}%</span>
                  </div>
                  <div className="progress bg-white bg-opacity-25" style={{ height: '7px' }}>
                    <div
                      className="progress-bar bg-light"
                      role="progressbar"
                      style={{ width: `${row.pct * 2}%` }}
                      aria-valuenow={row.pct}
                      aria-valuemin="0"
                      aria-valuemax="100"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Core Platform Capabilities (3-Column Desktop Grid) */}
      <section className="mb-5">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
          <div>
            <h2 className="h4 fw-bold mb-1">Desktop Platform Modules</h2>
            <p className="text-muted small mb-0">
              Built for full-width multi-column workflows across candidates and administrators.
            </p>
          </div>
        </div>
        <div className="row g-4">
          <div className="col-12 col-lg-4">
            <div className="ra-card ra-card-hover p-4 h-100">
              <div className="ra-stat-icon bg-primary bg-opacity-10 text-primary mb-3">
                <i className="bi bi-shield-lock" aria-hidden="true" />
              </div>
              <h3 className="h5 fw-semibold">Role-Based Web Portals</h3>
              <p className="text-muted small mb-0">
                Dedicated Job Seeker and Admin dashboards backed by signed JWT
                authentication, password hashing, and SQL Server authorization.
              </p>
            </div>
          </div>
          <div className="col-12 col-lg-4">
            <div className="ra-card ra-card-hover p-4 h-100">
              <div className="ra-stat-icon bg-success bg-opacity-10 text-success mb-3">
                <i className="bi bi-file-earmark-check" aria-hidden="true" />
              </div>
              <h3 className="h5 fw-semibold">Structured Resume Parsing</h3>
              <p className="text-muted small mb-0">
                Server-side PDF and DOCX extraction with skills taxonomy matching,
                completeness scoring, and manual correction review.
              </p>
            </div>
          </div>
          <div className="col-12 col-lg-4">
            <div className="ra-card ra-card-hover p-4 h-100">
              <div className="ra-stat-icon bg-info bg-opacity-10 text-info mb-3">
                <i className="bi bi-diagram-3" aria-hidden="true" />
              </div>
              <h3 className="h5 fw-semibold">Skill Gap &amp; Job Recommendations</h3>
              <p className="text-muted small mb-0">
                Inspect matched vs missing required skills, ranked job recommendations,
                and real-time candidate application status tracking.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column End-to-End Workflow */}
      <section className="mb-5">
        <h2 className="h4 fw-bold mb-3">End-to-End Hiring &amp; Matching Workflow</h2>
        <div className="row g-3">
          {WORKFLOW_STEPS.map((item) => (
            <div key={item.step} className="col-12 col-md-6 col-xl-3">
              <div className="ra-card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <span className="badge text-bg-primary bg-opacity-10 text-primary fw-bold px-2 py-1">
                    Step {item.step}
                  </span>
                  <i className={`bi ${item.icon} text-primary fs-5`} aria-hidden="true" />
                </div>
                <h3 className="h6 fw-bold mb-2">{item.title}</h3>
                <p className="text-muted small mb-0">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live Backend & SQL Server Telemetry */}
      <section className="ra-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h2 className="h5 mb-0 fw-semibold">
              <i className="bi bi-hdd-network me-2 text-primary" aria-hidden="true" />
              Live Backend &amp; SQL Server Status
            </h2>
            <p className="text-muted small mb-0">
              Real-time health check against Flask REST API and ResumeAnalyzerDB
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={checkBackend}
            disabled={healthState.loading}
          >
            <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
            {healthState.loading ? 'Checking...' : 'Refresh Status'}
          </button>
        </div>

        {healthState.loading && (
          <div className="text-muted small">Checking Flask API and SQL Server...</div>
        )}

        {!healthState.loading && healthState.error && (
          <div className="alert alert-danger mb-0 small">{healthState.error}</div>
        )}

        {!healthState.loading && healthState.payload && (
          <div className="row g-3 small">
            <div className="col-12 col-md-4">
              <div className="p-3 bg-light border rounded-3 d-flex justify-content-between align-items-center">
                <span className="fw-medium">Flask REST API</span>
                <span className="badge text-bg-success">
                  {healthState.payload.api?.toUpperCase() || 'UP'}
                </span>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="p-3 bg-light border rounded-3 d-flex justify-content-between align-items-center">
                <span className="fw-medium">
                  {healthState.payload.database?.database || 'ResumeAnalyzerDB'}
                </span>
                <span className={`badge ${dbConnected ? 'text-bg-success' : 'text-bg-warning'}`}>
                  {dbConnected ? 'CONNECTED' : 'NOT CONNECTED'}
                </span>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="p-3 bg-light border rounded-3 d-flex justify-content-between align-items-center">
                <span className="fw-medium">SQL Server Tables</span>
                <span className="fw-bold ra-tabular-nums">
                  {healthState.payload.database?.table_count ?? 0} / 17
                </span>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default HomePage;
