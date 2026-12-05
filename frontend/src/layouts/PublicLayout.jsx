import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import brandMark from '../assets/brand-mark.svg';
import { useAuth } from '../hooks/useAuth';

function getUserInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function PublicLayout() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = (user?.role || '').toLowerCase() === 'admin';
  const dashboardPath = isAdmin ? '/admin/dashboard' : '/dashboard';

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-vh-100 d-flex flex-column">
      <nav className="navbar navbar-expand-lg navbar-light border-bottom sticky-top shadow-sm ra-public-navbar">
        <div className="container-fluid ra-container-wide px-3 px-lg-4 px-xl-5">
          <Link
            className="navbar-brand d-flex align-items-center gap-2 fw-bold text-primary me-4"
            to="/"
          >
            <img src={brandMark} alt="Resume Analyzer Logo" width="34" height="34" />
            <span>Resume Analyzer</span>
            <span className="badge text-bg-light border text-muted fw-normal small d-none d-xl-inline-block">
              Job Matching Platform
            </span>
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
            <ul className="navbar-nav me-auto mb-2 mb-lg-0 gap-lg-1">
              <li className="nav-item">
                <NavLink className="nav-link" to="/" end>
                  <i className="bi bi-house me-1" aria-hidden="true" />
                  Home
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className="nav-link" to="/about">
                  <i className="bi bi-info-circle me-1" aria-hidden="true" />
                  Platform &amp; Scoring
                </NavLink>
              </li>
              {isAuthenticated && (
                <>
                  <li className="nav-item">
                    <NavLink className="nav-link" to={dashboardPath}>
                      <i className="bi bi-speedometer2 me-1" aria-hidden="true" />
                      {isAdmin ? 'Admin Portal' : 'Workspace'}
                    </NavLink>
                  </li>
                  <li className="nav-item">
                    <NavLink
                      className="nav-link"
                      to={isAdmin ? '/admin/jobs' : '/jobs'}
                    >
                      <i className="bi bi-briefcase me-1" aria-hidden="true" />
                      {isAdmin ? 'Manage Jobs' : 'Browse Jobs'}
                    </NavLink>
                  </li>
                </>
              )}
            </ul>

            <div className="d-flex align-items-center gap-2">
              {isAuthenticated ? (
                <div className="dropdown">
                  <button
                    type="button"
                    className="btn btn-light border dropdown-toggle d-flex align-items-center gap-2"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    <span className="ra-avatar-circle">
                      {getUserInitials(user?.full_name)}
                    </span>
                    <span className="text-start d-none d-sm-inline">
                      <span className="d-block fw-semibold small lh-1">
                        {user?.full_name || 'Account'}
                      </span>
                      <span className="d-block text-muted" style={{ fontSize: '0.72rem' }}>
                        {user?.role || 'User'}
                      </span>
                    </span>
                  </button>
                  <ul className="dropdown-menu dropdown-menu-end shadow-sm">
                    <li>
                      <Link className="dropdown-item" to={dashboardPath}>
                        <i className="bi bi-speedometer2 me-2" aria-hidden="true" />
                        Go to Dashboard
                      </Link>
                    </li>
                    <li>
                      <Link
                        className="dropdown-item"
                        to={isAdmin ? '/admin/profile' : '/profile'}
                      >
                        <i className="bi bi-person me-2" aria-hidden="true" />
                        My Profile
                      </Link>
                    </li>
                    <li>
                      <hr className="dropdown-divider" />
                    </li>
                    <li>
                      <button
                        type="button"
                        className="dropdown-item text-danger"
                        onClick={handleSignOut}
                      >
                        <i className="bi bi-box-arrow-right me-2" aria-hidden="true" />
                        Sign Out
                      </button>
                    </li>
                  </ul>
                </div>
              ) : (
                <>
                  <Link className="btn btn-outline-primary px-3" to="/login">
                    Sign In
                  </Link>
                  <Link className="btn btn-primary px-3" to="/register">
                    Create Account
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
        <div className="container-fluid ra-container-wide px-3 px-lg-4 px-xl-5 d-flex flex-column flex-md-row justify-content-between align-items-center gap-2 text-muted small">
          <span className="fw-medium text-dark">
            Resume Analyzer and Job Matching System
          </span>
          <span>React 18 + Bootstrap 5 &middot; Python Flask REST API &middot; Microsoft SQL Server</span>
        </div>
      </footer>
    </div>
  );
}

export default PublicLayout;
