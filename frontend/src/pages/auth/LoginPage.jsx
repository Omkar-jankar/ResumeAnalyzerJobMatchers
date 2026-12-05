import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import { useAuth } from '../../hooks/useAuth';
import { parseApiError } from '../../utils/errorParser';
import { validateLoginForm } from '../../utils/validators';

function LoginPage() {
  const { login, sessionMessage, clearSessionMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState({ message: '', errors: [] });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearSessionMessage();
    setApiError({ message: '', errors: [] });

    const { isValid, fieldErrors: nextErrors } = validateLoginForm({
      email,
      password,
    });
    setFieldErrors(nextErrors);
    if (!isValid) return;

    setSubmitting(true);
    try {
      const loggedInUser = await login({
        email: email.trim().toLowerCase(),
        password,
        rememberMe,
      });

      const isAdmin = (loggedInUser?.role || '').toLowerCase() === 'admin';
      const defaultPath = isAdmin ? '/admin/dashboard' : '/dashboard';
      const fromPath = location.state?.from?.pathname;
      const targetPath =
        fromPath && fromPath !== '/login' && fromPath !== '/register'
          ? fromPath
          : defaultPath;

      navigate(targetPath, { replace: true });
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to sign in.');
      setApiError({ message: parsed.message, errors: parsed.errors });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-fluid ra-container-wide px-3 px-lg-4 px-xl-5 py-4 py-lg-5 ra-auth-page">
      <div className="ra-auth-split row g-0">
        {/* Left Brand Showcase Column (Desktop Web) */}
        <div className="col-12 col-lg-5 ra-auth-aside p-4 p-lg-5 d-flex flex-column justify-content-between">
          <div>
            <span className="badge bg-white bg-opacity-10 border border-white border-opacity-25 text-white mb-3 px-3 py-2">
              Career &amp; Talent Workspace
            </span>
            <h2 className="h3 fw-bold mb-3">
              Welcome to the Career &amp; Talent Intelligence Portal
            </h2>
            <p className="text-white-50 mb-4">
              Upload resumes, track ATS-style completeness scores, compare matched
              vs missing job skills, or manage published openings as an Administrator.
            </p>
          </div>

          <div className="d-none d-lg-flex flex-column gap-3">
            <div className="ra-auth-aside-card p-3">
              <div className="fw-semibold small mb-1">
                <i className="bi bi-file-earmark-check me-2" aria-hidden="true" />
                PDF &amp; DOCX Resume Intelligence
              </div>
              <div className="small text-white-50">
                Automated skills extraction with manual review &amp; edit control.
              </div>
            </div>
            <div className="ra-auth-aside-card p-3">
              <div className="fw-semibold small mb-1">
                <i className="bi bi-graph-up-arrow me-2" aria-hidden="true" />
                Transparent Job Match Breakdown
              </div>
              <div className="small text-white-50">
                Weighted scoring across required skills, experience, and education.
              </div>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form Column */}
        <div className="col-12 col-lg-7 p-4 p-lg-5 bg-white">
          <div className="mb-4">
            <h1 className="h3 fw-bold mb-1">Sign In</h1>
            <p className="text-muted small mb-0">
              Enter your registered email and password to access your portal
            </p>
          </div>

          {sessionMessage && (
            <AlertBanner
              variant="warning"
              message={sessionMessage}
              onDismiss={clearSessionMessage}
            />
          )}

          <AlertBanner
            variant="danger"
            message={apiError.message}
            errors={apiError.errors}
            onDismiss={() => setApiError({ message: '', errors: [] })}
          />

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="loginEmail" className="form-label fw-semibold">
                Email Address
              </label>
              <input
                id="loginEmail"
                type="email"
                className={`form-control form-control-lg ${fieldErrors.email ? 'is-invalid' : ''}`}
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                disabled={submitting}
              />
              {fieldErrors.email && (
                <div className="invalid-feedback">{fieldErrors.email}</div>
              )}
            </div>

            <div className="mb-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <label htmlFor="loginPassword" className="form-label fw-semibold mb-0">
                  Password
                </label>
                <Link to="/forgot-password" className="small text-decoration-none">
                  Forgot Password?
                </Link>
              </div>
              <div className="input-group input-group-lg has-validation">
                <input
                  id="loginPassword"
                  type={showPassword ? 'text' : 'password'}
                  className={`form-control ${fieldErrors.password ? 'is-invalid' : ''}`}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
                {fieldErrors.password && (
                  <div className="invalid-feedback">{fieldErrors.password}</div>
                )}
              </div>
            </div>

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
              <div className="form-check">
                <input
                  id="rememberMe"
                  type="checkbox"
                  className="form-check-input"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={submitting}
                />
                <label htmlFor="rememberMe" className="form-check-label small text-muted">
                  Remember me on this browser
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg w-100 fw-semibold"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  />
                  Signing in...
                </>
              ) : (
                'Login'
              )}
            </button>
          </form>

          <hr className="my-4" />
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 small text-muted">
            <span>New to Resume Analyzer?</span>
            <Link to="/register" className="fw-semibold text-decoration-none">
              Create a Job Seeker account &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
