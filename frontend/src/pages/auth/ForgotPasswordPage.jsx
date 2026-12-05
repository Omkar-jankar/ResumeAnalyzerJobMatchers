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
    <div className="ra-auth-wrapper">
      <div className="ra-card ra-auth-card p-4 p-md-5">
        <div className="text-center mb-4">
          <h1 className="h3 fw-bold mb-1">Forgot Password</h1>
          <p className="text-muted small mb-0">
            Account recovery information
          </p>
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
              className={`form-control ${errorMsg ? 'is-invalid' : ''}`}
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {errorMsg && <div className="invalid-feedback">{errorMsg}</div>}
          </div>

          <button type="submit" className="btn btn-outline-primary w-100">
            Check Recovery Options
          </button>
        </form>

        <div className="text-center mt-4 small">
          <Link to="/login" className="text-decoration-none fw-semibold">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
