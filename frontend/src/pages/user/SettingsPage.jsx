import React, { useEffect, useState } from 'react';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import {
  changeOwnPassword,
  getAccountDetails,
  updateMobileNumber,
} from '../../services/profileService';
import { parseApiError } from '../../utils/errorParser';
import { formatDateTime } from '../../utils/formatters';
import { normalizeMobile, validatePasswordChangeForm } from '../../utils/validators';

function SettingsPage() {
  const { setUser } = useAuth();
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);

  const [mobile, setMobile] = useState('');
  const [mobileAlert, setMobileAlert] = useState({ variant: '', message: '', errors: [] });
  const [savingMobile, setSavingMobile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwFieldErrors, setPwFieldErrors] = useState({});
  const [pwAlert, setPwAlert] = useState({ variant: '', message: '', errors: [] });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadAccount() {
      setLoading(true);
      try {
        const res = await getAccountDetails();
        if (active && res?.data) {
          setAccount(res.data);
          setMobile(res.data.mobile_number || '');
        }
      } catch (err) {
        if (active) {
          const parsed = parseApiError(err, 'Unable to load account settings.');
          setMobileAlert({
            variant: 'danger',
            message: parsed.message,
            errors: parsed.errors,
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAccount();
    return () => {
      active = false;
    };
  }, []);

  const handleMobileSubmit = async (e) => {
    e.preventDefault();
    setMobileAlert({ variant: '', message: '', errors: [] });
    const cleaned = normalizeMobile(mobile);
    if (!/^\+?[0-9]{10,15}$/.test(cleaned)) {
      setMobileAlert({
        variant: 'danger',
        message: 'Invalid mobile number.',
        errors: ['Mobile number must contain 10 to 15 digits (optional leading +).'],
      });
      return;
    }

    setSavingMobile(true);
    try {
      const res = await updateMobileNumber(cleaned);
      if (res?.data) {
        setUser(res.data);
        setAccount((prev) => (prev ? { ...prev, mobile_number: cleaned } : prev));
      }
      setMobileAlert({
        variant: 'success',
        message: res?.message || 'Mobile number updated successfully.',
        errors: [],
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to update mobile number.');
      setMobileAlert({
        variant: 'danger',
        message: parsed.message,
        errors: parsed.errors,
      });
    } finally {
      setSavingMobile(false);
    }
  };

  const handlePwSubmit = async (e) => {
    e.preventDefault();
    setPwAlert({ variant: '', message: '', errors: [] });
    const { isValid, fieldErrors } = validatePasswordChangeForm(pwForm);
    setPwFieldErrors(fieldErrors);
    if (!isValid) return;

    setSavingPw(true);
    try {
      const res = await changeOwnPassword({
        current_password: pwForm.currentPassword,
        new_password: pwForm.newPassword,
        confirm_password: pwForm.confirmPassword,
      });
      setPwAlert({
        variant: 'success',
        message: res?.message || 'Password changed successfully.',
        errors: [],
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to change password.');
      setPwAlert({
        variant: 'danger',
        message: parsed.message,
        errors: parsed.errors,
      });
    } finally {
      setSavingPw(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading settings..." />;
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h1 className="h3 fw-bold mb-1">Account Settings</h1>
        <p className="text-muted mb-0">
          Manage your security credentials, contact number, and session details.
        </p>
      </div>

      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">Update Mobile Number</h2>
            {mobileAlert.message && (
              <AlertBanner
                variant={mobileAlert.variant}
                message={mobileAlert.message}
                errors={mobileAlert.errors}
                onDismiss={() => setMobileAlert({ variant: '', message: '', errors: [] })}
              />
            )}
            <form onSubmit={handleMobileSubmit} noValidate>
              <div className="mb-3">
                <label htmlFor="settingsMobile" className="form-label fw-semibold">
                  Mobile Number
                </label>
                <input
                  id="settingsMobile"
                  type="tel"
                  className="form-control"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  disabled={savingMobile}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingMobile}>
                {savingMobile ? 'Updating...' : 'Update Mobile Number'}
              </button>
            </form>

            <hr className="my-4" />
            <h3 className="h6 fw-semibold mb-2">Account Summary</h3>
            <div className="small text-muted d-flex flex-column gap-1">
              <div>
                Email: <strong className="text-dark">{account?.email}</strong>
              </div>
              <div>
                Status: <StatusBadge isActive={account?.is_active} />
              </div>
              <div>Registered: {formatDateTime(account?.created_at)}</div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="ra-card p-4 h-100">
            <h2 className="h5 fw-semibold mb-3">Change Password</h2>
            {pwAlert.message && (
              <AlertBanner
                variant={pwAlert.variant}
                message={pwAlert.message}
                errors={pwAlert.errors}
                onDismiss={() => setPwAlert({ variant: '', message: '', errors: [] })}
              />
            )}
            <form onSubmit={handlePwSubmit} noValidate>
              <div className="mb-3">
                <label htmlFor="settingsCurrPw" className="form-label fw-semibold">
                  Current Password
                </label>
                <input
                  id="settingsCurrPw"
                  type="password"
                  className={`form-control ${
                    pwFieldErrors.currentPassword ? 'is-invalid' : ''
                  }`}
                  value={pwForm.currentPassword}
                  onChange={(e) =>
                    setPwForm((p) => ({ ...p, currentPassword: e.target.value }))
                  }
                  disabled={savingPw}
                />
                {pwFieldErrors.currentPassword && (
                  <div className="invalid-feedback">{pwFieldErrors.currentPassword}</div>
                )}
              </div>
              <div className="mb-3">
                <label htmlFor="settingsNewPw" className="form-label fw-semibold">
                  New Password
                </label>
                <input
                  id="settingsNewPw"
                  type="password"
                  className={`form-control ${pwFieldErrors.newPassword ? 'is-invalid' : ''}`}
                  value={pwForm.newPassword}
                  onChange={(e) =>
                    setPwForm((p) => ({ ...p, newPassword: e.target.value }))
                  }
                  disabled={savingPw}
                />
                {pwFieldErrors.newPassword && (
                  <div className="invalid-feedback">{pwFieldErrors.newPassword}</div>
                )}
              </div>
              <div className="mb-3">
                <label htmlFor="settingsConfirmPw" className="form-label fw-semibold">
                  Confirm New Password
                </label>
                <input
                  id="settingsConfirmPw"
                  type="password"
                  className={`form-control ${
                    pwFieldErrors.confirmPassword ? 'is-invalid' : ''
                  }`}
                  value={pwForm.confirmPassword}
                  onChange={(e) =>
                    setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))
                  }
                  disabled={savingPw}
                />
                {pwFieldErrors.confirmPassword && (
                  <div className="invalid-feedback">{pwFieldErrors.confirmPassword}</div>
                )}
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingPw}>
                {savingPw ? 'Updating Password...' : 'Change Password'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;
