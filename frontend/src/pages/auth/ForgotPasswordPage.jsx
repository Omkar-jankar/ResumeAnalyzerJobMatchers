import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import { validateEmail } from '../../utils/validators';

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmittedNotice(false);
    if (!validateEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setErrorMsg('');
    setSubmittedNotice(true);
  };

  return (
    <div className="container-fluid ra-container-wide px-3 px-lg-4 px-xl-5 py-4 py-lg-5 ra-auth-page">
      <div className="ra-auth-split row g-0">
        <div className="col-12 col-lg-5 ra-auth-aside p-4 p-lg-5 d-flex flex-column justify-content-between">
          <div>
            <span className="badge bg-white bg-opacity-10 border border-white border-opacity-25 text-white mb-3 px-3 py-2">
              Account Support
            </span>
            <h2 className="h3 fw-bold mb-3">Password &amp; Access Recovery</h2>
            <p className="text-white-50 mb-0">
              Review available password change options or contact your system
              administrator for account status assistance.
            </p>
          </div>
          <div className="ra-auth-aside-card p-3 mt-4 small text-white-50">
            Signed-in users can update passwords anytime from Settings.
          </div>
        </div>

        <div className="col-12 col-lg-7 p-4 p-lg-5 bg-white">
          <div className="mb-4">
            <h1 className="h3 fw-bold mb-1">Forgot Password</h1>
            <p className="text-muted small mb-0">Account recovery information</p>
          </div>

          <AlertBanner
            variant="info"
            message="Password reset via email is not yet available."
            errors={[
              'The current backend phase does not include an email password-reset API.',
              'If you are signed in, you can change your password from Profile / Settings, or contact an administrator for assistance.',
            ]}
          />

          {submittedNotice && (
            <AlertBanner
              variant="warning"
              message="No reset email was sent."
              errors={[
                'Automated email recovery is disabled until a backend password-reset service is configured. Please contact your system administrator.',
              ]}
            />
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="forgotEmail" className="form-label fw-semibold">
                Registered Email Address
              </label>
              <input
                id="forgotEmail"
                type="email"
                className={`form-control form-control-lg ${errorMsg ? 'is-invalid' : ''}`}
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {errorMsg && <div className="invalid-feedback">{errorMsg}</div>}
            </div>

            <button type="submit" className="btn btn-outline-primary btn-lg w-100">
              Check Recovery Options
            </button>
          </form>

          <hr className="my-4" />
          <div className="small">
            <Link to="/login" className="text-decoration-none fw-semibold">
              <i className="bi bi-arrow-left me-1" aria-hidden="true" />
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
