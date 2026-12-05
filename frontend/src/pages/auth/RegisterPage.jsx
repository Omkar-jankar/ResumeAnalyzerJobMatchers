import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import { registerUser } from '../../services/authService';
import { parseApiError } from '../../utils/errorParser';
import { validateRegisterForm } from '../../utils/validators';

function RegisterPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobileNumber: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState({ message: '', errors: [] });
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError({ message: '', errors: [] });
    setSuccessMsg('');

    const { isValid, fieldErrors: nextErrors, cleaned } = validateRegisterForm(form);
    setFieldErrors(nextErrors);
    if (!isValid) return;

    setSubmitting(true);
    try {
      const res = await registerUser(cleaned);
      setSuccessMsg(
        res?.message || 'Registration successful. You can now sign in with your credentials.'
      );
      setForm({
        fullName: '',
        email: '',
        mobileNumber: '',
        password: '',
        confirmPassword: '',
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Registration failed.');
      setApiError({ message: parsed.message, errors: parsed.errors });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-fluid ra-container-wide px-3 px-lg-4 px-xl-5 py-4 py-lg-5 ra-auth-page">
      <div className="ra-auth-split row g-0">
        {/* Left Informational Panel */}
        <div className="col-12 col-lg-5 ra-auth-aside p-4 p-lg-5 d-flex flex-column justify-content-between">
          <div>
            <span className="badge bg-white bg-opacity-10 border border-white border-opacity-25 text-white mb-3 px-3 py-2">
              Job Seeker Registration
            </span>
            <h2 className="h3 fw-bold mb-3">
              Start analyzing your resume and matching jobs
            </h2>
            <p className="text-white-50 mb-4">
              Create your candidate account to unlock automated resume parsing,
              personalized job compatibility percentages, and structured skill-gap reports.
            </p>
          </div>

          <div className="d-none d-lg-flex flex-column gap-3">
            <div className="ra-auth-aside-card p-3">
              <div className="fw-semibold small mb-1">
                <i className="bi bi-check2-circle me-2" aria-hidden="true" />
                Instant Resume Completeness Report
              </div>
              <div className="small text-white-50">
                Score personal info, skills, experience, projects, and certifications.
              </div>
            </div>
            <div className="ra-auth-aside-card p-3">
              <div className="fw-semibold small mb-1">
                <i className="bi bi-briefcase me-2" aria-hidden="true" />
                Direct Application Tracking
              </div>
              <div className="small text-white-50">
                Apply to matching openings and view recruiter status updates.
              </div>
            </div>
          </div>
        </div>

        {/* Right Desktop Multi-Column Form */}
        <div className="col-12 col-lg-7 p-4 p-lg-5 bg-white">
          <div className="mb-4">
            <h1 className="h3 fw-bold mb-1">Create Account</h1>
            <p className="text-muted small mb-0">
              Register as a Job Seeker to build your profile and upload resumes
            </p>
          </div>

          <AlertBanner
            variant="danger"
            message={apiError.message}
            errors={apiError.errors}
            onDismiss={() => setApiError({ message: '', errors: [] })}
          />

          {successMsg && (
            <div className="alert alert-success">
              <div className="fw-semibold mb-2">
                <i className="bi bi-check-circle-fill me-2" aria-hidden="true" />
                {successMsg}
              </div>
              <button
                type="button"
                className="btn btn-sm btn-success"
                onClick={() => navigate('/login')}
              >
                Proceed to Login
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="row g-3">
              <div className="col-12">
                <label htmlFor="regFullName" className="form-label fw-semibold">
                  Full Name
                </label>
                <input
                  id="regFullName"
                  type="text"
                  className={`form-control ${fieldErrors.fullName ? 'is-invalid' : ''}`}
                  placeholder="Jane Doe"
                  value={form.fullName}
                  onChange={handleChange('fullName')}
                  disabled={submitting}
                />
                {fieldErrors.fullName && (
                  <div className="invalid-feedback">{fieldErrors.fullName}</div>
                )}
              </div>

              <div className="col-12 col-md-6">
                <label htmlFor="regEmail" className="form-label fw-semibold">
                  Email Address
                </label>
                <input
                  id="regEmail"
                  type="email"
                  className={`form-control ${fieldErrors.email ? 'is-invalid' : ''}`}
                  placeholder="jane@example.com"
                  value={form.email}
                  onChange={handleChange('email')}
                  disabled={submitting}
                />
                {fieldErrors.email && (
                  <div className="invalid-feedback">{fieldErrors.email}</div>
                )}
              </div>

              <div className="col-12 col-md-6">
                <label htmlFor="regMobile" className="form-label fw-semibold">
                  Mobile Number
                </label>
                <input
                  id="regMobile"
                  type="tel"
                  className={`form-control ${fieldErrors.mobileNumber ? 'is-invalid' : ''}`}
                  placeholder="+919876543210"
                  value={form.mobileNumber}
                  onChange={handleChange('mobileNumber')}
                  disabled={submitting}
                />
                {fieldErrors.mobileNumber && (
                  <div className="invalid-feedback">{fieldErrors.mobileNumber}</div>
                )}
              </div>

              <div className="col-12 col-md-6">
                <label htmlFor="regPassword" className="form-label fw-semibold">
                  Password
                </label>
                <div className="input-group has-validation">
                  <input
                    id="regPassword"
                    type={showPassword ? 'text' : 'password'}
                    className={`form-control ${fieldErrors.password ? 'is-invalid' : ''}`}
                    placeholder="Min 8 chars, upper, lower, digit & symbol"
                    value={form.password}
                    onChange={handleChange('password')}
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

              <div className="col-12 col-md-6">
                <label htmlFor="regConfirmPassword" className="form-label fw-semibold">
                  Confirm Password
                </label>
                <div className="input-group has-validation">
                  <input
                    id="regConfirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    className={`form-control ${fieldErrors.confirmPassword ? 'is-invalid' : ''}`}
                    placeholder="Re-enter your password"
                    value={form.confirmPassword}
                    onChange={handleChange('confirmPassword')}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    <i className={`bi ${showConfirmPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                  </button>
                  {fieldErrors.confirmPassword && (
                    <div className="invalid-feedback">{fieldErrors.confirmPassword}</div>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg w-100 fw-semibold mt-4"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  />
                  Creating account...
                </>
              ) : (
                'Register'
              )}
            </button>
          </form>

          <hr className="my-4" />
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 small text-muted">
            <span>Already have an account?</span>
            <Link to="/login" className="fw-semibold text-decoration-none">
              Sign in here &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;
