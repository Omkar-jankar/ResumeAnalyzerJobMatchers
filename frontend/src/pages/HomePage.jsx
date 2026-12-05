import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { fetchHealthStatus } from '../services/healthService';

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
    <div className="container py-4 py-md-5">
      <div className="ra-hero-banner p-4 p-md-5 mb-4 shadow-sm">
        <span className="badge bg-light text-primary mb-2">
          Explainable Career &amp; Skill Intelligence
        </span>
        <h1 className="display-6 fw-bold mb-3">
          Resume Analyzer and Job Matching System
        </h1>
        <p className="lead mb-4" style={{ maxWidth: '720px' }}>
          Evaluate resumes against real job requirements, identify missing
          skills, and manage candidate profiles through an integrated React,
          Flask, and Microsoft SQL Server platform.
        </p>
        <div className="d-flex flex-wrap gap-2">
          {isAuthenticated ? (
            <Link to={dashboardPath} className="btn btn-light fw-semibold">
              <i className="bi bi-speedometer2 me-2" aria-hidden="true" />
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link to="/register" className="btn btn-light fw-semibold">
                <i className="bi bi-person-plus me-2" aria-hidden="true" />
                Create Job Seeker Account
              </Link>
              <Link to="/login" className="btn btn-outline-light">
                <i className="bi bi-box-arrow-in-right me-2" aria-hidden="true" />
                Sign In
              </Link>
            </>
          )}
          <Link to="/about" className="btn btn-outline-light">
            Learn More
          </Link>
        </div>
      </div>

      <div className="row g-4 mb-4">
        <div className="col-12 col-md-4">
          <div className="ra-card p-4 h-100">
            <div className="ra-stat-icon bg-primary bg-opacity-10 text-primary mb-3">
              <i className="bi bi-shield-lock" aria-hidden="true" />
            </div>
            <h2 className="h5 fw-semibold">Role-Based Portals</h2>
            <p className="text-muted small mb-0">
              Dedicated Job Seeker and Admin dashboards backed by JWT
              authentication and server-side SQL Server authorization.
            </p>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="ra-card p-4 h-100">
            <div className="ra-stat-icon bg-success bg-opacity-10 text-success mb-3">
              <i className="bi bi-file-earmark-check" aria-hidden="true" />
            </div>
            <h2 className="h5 fw-semibold">Structured Resume Parsing</h2>
            <p className="text-muted small mb-0">
              Designed for PDF and DOCX extraction with manual edit support so
              missing details are never guessed (Phase 5).
            </p>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="ra-card p-4 h-100">
            <div className="ra-stat-icon bg-info bg-opacity-10 text-info mb-3">
              <i className="bi bi-diagram-3" aria-hidden="true" />
            </div>
            <h2 className="h5 fw-semibold">Explainable Job Matching</h2>
            <p className="text-muted small mb-0">
              Transparent skill, education, and experience scoring with clear
              skill-gap improvement suggestions (Phase 6).
            </p>
          </div>
        </div>
      </div>

      <div className="ra-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h5 mb-0 fw-semibold">
            <i className="bi bi-hdd-network me-2 text-primary" aria-hidden="true" />
            Live Backend &amp; SQL Server Status
          </h2>
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={checkBackend}
            disabled={healthState.loading}
          >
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
              <div className="p-3 bg-light rounded d-flex justify-content-between align-items-center">
                <span>Flask REST API</span>
                <span className="badge text-bg-success">
                  {healthState.payload.api?.toUpperCase() || 'UP'}
                </span>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="p-3 bg-light rounded d-flex justify-content-between align-items-center">
                <span>{healthState.payload.database?.database || 'ResumeAnalyzerDB'}</span>
                <span className={`badge ${dbConnected ? 'text-bg-success' : 'text-bg-warning'}`}>
                  {dbConnected ? 'CONNECTED' : 'NOT CONNECTED'}
                </span>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="p-3 bg-light rounded d-flex justify-content-between align-items-center">
                <span>SQL Server Tables</span>
                <span className="fw-semibold">
                  {healthState.payload.database?.table_count ?? 0} / 17
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default HomePage;
