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
    <div className="ra-auth-wrapper">
      <div className="ra-card ra-auth-card p-4 p-md-5">
        <div className="text-center mb-4">
          <h1 className="h3 fw-bold mb-1">Sign In</h1>
          <p className="text-muted small mb-0">
            Access your Resume Analyzer account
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
              className={`form-control ${fieldErrors.email ? 'is-invalid' : ''}`}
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
            <div className="d-flex justify-content-between align-items-center">
              <label htmlFor="loginPassword" className="form-label fw-semibold">
                Password
              </label>
              <Link to="/forgot-password" className="small text-decoration-none">
                Forgot Password?
              </Link>
            </div>
            <div className="input-group has-validation">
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

          <div className="form-check mb-4">
            <input
              id="rememberMe"
              type="checkbox"
              className="form-check-input"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={submitting}
            />
            <label htmlFor="rememberMe" className="form-check-label small text-muted">
              Remember me on this device
            </label>
          </div>

          <button
            type="submit"
            className="btn btn-primary w-100 py-2 fw-semibold"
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

        <div className="text-center mt-4 small text-muted">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="fw-semibold text-decoration-none">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
