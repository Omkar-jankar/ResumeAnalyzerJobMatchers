import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import brandMark from '../assets/brand-mark.svg';
import { useAuth } from '../hooks/useAuth';

function PublicLayout() {
  const { isAuthenticated, user } = useAuth();
  const dashboardPath =
    (user?.role || '').toLowerCase() === 'admin' ? '/admin/dashboard' : '/dashboard';

  return (
    <div className="min-vh-100 d-flex flex-column">
      <nav className="navbar navbar-expand-lg navbar-light bg-white border-bottom sticky-top shadow-sm">
        <div className="container">
          <Link className="navbar-brand d-flex align-items-center gap-2 fw-bold text-primary" to="/">
            <img src={brandMark} alt="Resume Analyzer Logo" width="32" height="32" />
            <span>Resume Analyzer</span>
          </Link>
          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#publicNavbar"
            aria-controls="publicNavbar"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>
          <div className="collapse navbar-collapse" id="publicNavbar">
            <ul className="navbar-nav me-auto mb-2 mb-lg-0">
              <li className="nav-item">
                <NavLink className="nav-link" to="/" end>
                  Home
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className="nav-link" to="/about">
                  About
                </NavLink>
              </li>
            </ul>
            <div className="d-flex align-items-center gap-2">
              {isAuthenticated ? (
                <Link className="btn btn-primary" to={dashboardPath}>
                  <i className="bi bi-speedometer2 me-1" aria-hidden="true" />
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link className="btn btn-outline-primary" to="/login">
                    Sign In
                  </Link>
                  <Link className="btn btn-primary" to="/register">
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-grow-1">
        <Outlet />
      </main>

      <footer className="bg-white border-top py-3 mt-auto">
        <div className="container d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 text-muted small">
          <span>Resume Analyzer and Job Matching System</span>
          <span>React + Bootstrap 5 &middot; Flask REST API &middot; SQL Server</span>
        </div>
      </footer>
    </div>
  );
}

export default PublicLayout;
