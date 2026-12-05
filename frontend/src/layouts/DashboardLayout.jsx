import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import brandMark from '../assets/brand-mark.svg';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../hooks/useAuth';

const JOB_SEEKER_SECTIONS = [
  {
    title: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
      { to: '/profile', label: 'My Profile', icon: 'bi-person-badge' },
    ],
  },
  {
    title: 'Resume Intelligence',
    items: [
      { to: '/resumes', label: 'My Resumes', icon: 'bi-file-earmark-text' },
      { to: '/resumes/upload', label: 'Upload Resume', icon: 'bi-cloud-arrow-up' },
      { to: '/resume-analysis', label: 'Resume Analysis', icon: 'bi-clipboard2-data' },
      { to: '/analysis-history', label: 'Analysis History', icon: 'bi-clock-history' },
    ],
  },
  {
    title: 'Jobs & Matching',
    items: [
      { to: '/jobs', label: 'Browse Jobs', icon: 'bi-search' },
      { to: '/recommended-jobs', label: 'Recommended Jobs', icon: 'bi-stars' },
      { to: '/applications', label: 'My Applications', icon: 'bi-send-check' },
    ],
  },
  {
    title: 'Account',
    items: [{ to: '/settings', label: 'Settings', icon: 'bi-gear' }],
  },
];

const ADMIN_SECTIONS = [
  {
    title: 'Overview',
    items: [
      { to: '/admin/dashboard', label: 'Admin Dashboard', icon: 'bi-shield-check' },
      { to: '/admin/users', label: 'User Management', icon: 'bi-people' },
    ],
  },
  {
    title: 'Recruitment',
    items: [
      { to: '/admin/jobs', label: 'Jobs Management', icon: 'bi-briefcase' },
      { to: '/admin/jobs/new', label: 'Create Job', icon: 'bi-plus-circle' },
      { to: '/admin/applications', label: 'Applications', icon: 'bi-inbox' },
    ],
  },
  {
    title: 'Account',
    items: [
      { to: '/admin/profile', label: 'My Profile', icon: 'bi-person-badge' },
      { to: '/admin/settings', label: 'Settings', icon: 'bi-gear' },
    ],
  },
];

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const isAdmin = (user?.role || '').toLowerCase() === 'admin';
  const navSections = isAdmin ? ADMIN_SECTIONS : JOB_SEEKER_SECTIONS;
  const homePath = isAdmin ? '/admin/dashboard' : '/dashboard';

  const handleConfirmLogout = () => {
    setShowLogoutConfirm(false);
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-vh-100 d-flex flex-column flex-lg-row">
      {/* Responsive Compact Header (tablet/mobile viewports only) */}
      <header className="d-lg-none ra-topbar px-3 d-flex align-items-center justify-content-between sticky-top">
        <Link
          className="d-flex align-items-center gap-2 text-decoration-none fw-bold text-primary"
          to={homePath}
        >
          <img src={brandMark} alt="Resume Analyzer Logo" width="28" height="28" />
          <span>Resume Analyzer</span>
        </Link>
        <div className="d-flex align-items-center gap-2">
          <span className="ra-avatar-circle" title={user?.full_name || 'User'}>
            {getInitials(user?.full_name)}
          </span>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle sidebar menu"
          >
            <i className={`bi ${mobileMenuOpen ? 'bi-x-lg' : 'bi-list'}`} />
          </button>
        </div>
      </header>

      {/* Left Sidebar (Persistent on Desktop lg+, Toggleable on Tablet/Mobile) */}
      <aside
        className={`ra-sidebar p-3 d-flex flex-column ${
          mobileMenuOpen ? 'd-block' : 'd-none d-lg-flex'
        }`}
      >
        <Link
          className="d-none d-lg-flex align-items-center gap-2 text-decoration-none fw-bold text-primary mb-3 px-2 py-1"
          to={homePath}
        >
          <img src={brandMark} alt="Resume Analyzer Logo" width="32" height="32" />
          <div className="lh-sm">
            <span className="d-block">Resume Analyzer</span>
            <span className="d-block text-muted fw-normal" style={{ fontSize: '0.72rem' }}>
              {isAdmin ? 'Admin Control Center' : 'Career Workspace'}
            </span>
          </div>
        </Link>

        <div className="p-2 mb-2 bg-light rounded-3 border">
          <div className="d-flex align-items-center gap-2">
            <span className="ra-avatar-circle">{getInitials(user?.full_name)}</span>
            <div className="min-w-0">
              <div className="fw-semibold small text-truncate">{user?.full_name || 'User'}</div>
              <div className="text-muted text-truncate" style={{ fontSize: '0.75rem' }}>
                {user?.email}
              </div>
            </div>
          </div>
        </div>

        <nav className="nav flex-column gap-2 flex-grow-1 mt-1" aria-label="Sidebar navigation">
          {navSections.map((section) => (
            <div key={section.title} className="d-flex flex-column gap-1">
              <div className="ra-sidebar-section-label">{section.title}</div>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="nav-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <i className={`bi ${item.icon}`} aria-hidden="true" />
                  <span className="flex-grow-1">{item.label}</span>
                </NavLink>
              ))}
            </div>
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

      {/* Main Content Workspace */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        {/* Desktop Top Navigation Bar */}
        <header className="d-none d-lg-flex ra-topbar px-4 align-items-center justify-content-between sticky-top">
          <nav className="nav ra-topbar-nav align-items-center gap-1" aria-label="Quick navigation">
            <NavLink to={homePath} className="nav-link">
              <i className="bi bi-grid me-1" aria-hidden="true" />
              Overview
            </NavLink>
            {isAdmin ? (
              <>
                <NavLink to="/admin/jobs" className="nav-link">
                  Jobs
                </NavLink>
                <NavLink to="/admin/jobs/new" className="nav-link">
                  Post Job
                </NavLink>
                <NavLink to="/admin/applications" className="nav-link">
                  Applications
                </NavLink>
                <NavLink to="/admin/users" className="nav-link">
                  Users
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/resumes/upload" className="nav-link">
                  Upload Resume
                </NavLink>
                <NavLink to="/recommended-jobs" className="nav-link">
                  Recommended Jobs
                </NavLink>
                <NavLink to="/jobs" className="nav-link">
                  Browse Jobs
                </NavLink>
                <NavLink to="/applications" className="nav-link">
                  My Applications
                </NavLink>
              </>
            )}
            <Link to="/" className="nav-link text-muted">
              Public Site
            </Link>
          </nav>

          <div className="d-flex align-items-center gap-3">
            <span className="badge text-bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-2 py-1">
              {user?.role || 'User'}
            </span>
            <div className="dropdown">
              <button
                type="button"
                className="btn btn-light border dropdown-toggle d-flex align-items-center gap-2 py-1 px-2"
                data-bs-toggle="dropdown"
                aria-expanded="false"
              >
                <span className="ra-avatar-circle">{getInitials(user?.full_name)}</span>
                <span className="small fw-semibold text-dark">{user?.full_name || 'User'}</span>
              </button>
              <ul className="dropdown-menu dropdown-menu-end shadow-sm">
                <li className="px-3 py-2 border-bottom">
                  <div className="small fw-semibold">{user?.full_name}</div>
                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                    {user?.email}
                  </div>
                </li>
                <li>
                  <Link
                    className="dropdown-item mt-1"
                    to={isAdmin ? '/admin/profile' : '/profile'}
                  >
                    <i className="bi bi-person-badge me-2" aria-hidden="true" />
                    My Profile
                  </Link>
                </li>
                <li>
                  <Link
                    className="dropdown-item"
                    to={isAdmin ? '/admin/settings' : '/settings'}
                  >
                    <i className="bi bi-gear me-2" aria-hidden="true" />
                    Account Settings
                  </Link>
                </li>
                <li>
                  <hr className="dropdown-divider" />
                </li>
                <li>
                  <button
                    type="button"
                    className="dropdown-item text-danger"
                    onClick={() => setShowLogoutConfirm(true)}
                  >
                    <i className="bi bi-box-arrow-right me-2" aria-hidden="true" />
                    Logout
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </header>

        <main className="flex-grow-1 p-3 p-md-4 px-xl-5">
          <div className="ra-container-wide">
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
