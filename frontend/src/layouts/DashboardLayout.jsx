import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import brandMark from '../assets/brand-mark.svg';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../hooks/useAuth';

const JOB_SEEKER_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
  { to: '/profile', label: 'My Profile', icon: 'bi-person-badge' },
  { to: '/resumes', label: 'My Resumes', icon: 'bi-file-earmark-text' },
  { to: '/resume-analysis', label: 'Resume Analysis', icon: 'bi-clipboard2-data' },
  { to: '/analysis-history', label: 'Analysis History', icon: 'bi-clock-history' },
  { to: '/jobs', label: 'Browse Jobs', icon: 'bi-search' },
  { to: '/recommended-jobs', label: 'Recommended Jobs', icon: 'bi-stars' },
  { to: '/applications', label: 'My Applications', icon: 'bi-send-check' },
  { to: '/settings', label: 'Settings', icon: 'bi-gear' },
];

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: 'Admin Dashboard', icon: 'bi-shield-check' },
  { to: '/admin/users', label: 'User Management', icon: 'bi-people' },
  { to: '/admin/jobs', label: 'Jobs Management', icon: 'bi-briefcase' },
  { to: '/admin/jobs/new', label: 'Create Job', icon: 'bi-plus-circle' },
  { to: '/admin/applications', label: 'Applications', icon: 'bi-inbox' },
  { to: '/admin/profile', label: 'My Profile', icon: 'bi-person-badge' },
  { to: '/admin/settings', label: 'Settings', icon: 'bi-gear' },
];

function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const isAdmin = (user?.role || '').toLowerCase() === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : JOB_SEEKER_NAV;

  const handleConfirmLogout = () => {
    setShowLogoutConfirm(false);
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-vh-100 d-flex flex-column flex-lg-row">
      {/* Mobile Header */}
      <header className="d-lg-none ra-topbar px-3 d-flex align-items-center justify-content-between sticky-top">
        <Link
          className="d-flex align-items-center gap-2 text-decoration-none fw-bold text-primary"
          to={isAdmin ? '/admin/dashboard' : '/dashboard'}
        >
          <img src={brandMark} alt="Resume Analyzer Logo" width="28" height="28" />
          <span>Resume Analyzer</span>
        </Link>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle sidebar menu"
        >
          <i className={`bi ${mobileMenuOpen ? 'bi-x-lg' : 'bi-list'}`} />
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`ra-sidebar p-3 d-flex flex-column ${
          mobileMenuOpen ? 'd-block' : 'd-none d-lg-flex'
        }`}
      >
        <Link
          className="d-none d-lg-flex align-items-center gap-2 text-decoration-none fw-bold text-primary mb-4 px-2"
          to={isAdmin ? '/admin/dashboard' : '/dashboard'}
        >
          <img src={brandMark} alt="Resume Analyzer Logo" width="32" height="32" />
          <span>Resume Analyzer</span>
        </Link>

        <div className="px-2 mb-3">
          <div className="small text-muted text-uppercase fw-semibold">
            {isAdmin ? 'Admin Portal' : 'Job Seeker Portal'}
          </div>
          <div className="fw-semibold text-truncate">{user?.full_name || 'User'}</div>
          <div className="small text-muted text-truncate">{user?.email}</div>
        </div>

        <nav className="nav flex-column gap-1 flex-grow-1" aria-label="Sidebar navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className="nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              <i className={`bi ${item.icon}`} aria-hidden="true" />
              <span className="flex-grow-1">{item.label}</span>
              {item.badge && (
                <span className="badge text-bg-light border text-muted fw-normal">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <hr className="my-3" />
        <button
          type="button"
          className="btn btn-outline-danger w-100 d-flex align-items-center justify-content-center gap-2"
          onClick={() => setShowLogoutConfirm(true)}
        >
          <i className="bi bi-box-arrow-right" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <div className="d-none d-lg-flex ra-topbar px-4 align-items-center justify-content-between">
          <div className="text-muted small">
            Signed in as <strong className="text-dark">{user?.full_name}</strong> ({user?.role})
          </div>
          <Link to="/" className="btn btn-sm btn-outline-secondary">
            <i className="bi bi-house me-1" aria-hidden="true" />
            Public Home
          </Link>
        </div>

        <main className="flex-grow-1 p-3 p-md-4">
          <div className="container-fluid px-0">
            <Outlet />
          </div>
        </main>
      </div>

      <ConfirmModal
        isOpen={showLogoutConfirm}
        title="Confirm Logout"
        message="Are you sure you want to sign out of your account?"
        confirmLabel="Logout"
        confirmVariant="danger"
        onConfirm={handleConfirmLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </div>
  );
}

export default DashboardLayout;
