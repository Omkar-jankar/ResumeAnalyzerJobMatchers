import React, { useEffect, useState } from 'react';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import {
  changeOwnPassword,
  getAccountDetails,
  getOwnProfile,
  updateOwnProfile,
} from '../../services/profileService';
import { parseApiError } from '../../utils/errorParser';
import { formatDateTime } from '../../utils/formatters';
import { validatePasswordChangeForm, validateProfileForm } from '../../utils/validators';

function ProfilePage() {
  const { setUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState(null);

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    mobileNumber: '',
    location: '',
    headline: '',
    summary: '',
    totalExperienceYears: 0,
  });
  const [profileFieldErrors, setProfileFieldErrors] = useState({});
  const [profileAlert, setProfileAlert] = useState({ variant: '', message: '', errors: [] });
  const [savingProfile, setSavingProfile] = useState(false);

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
    async function loadProfile() {
      setLoading(true);
      try {
        const [profileRes, accountRes] = await Promise.all([
          getOwnProfile(),
          getAccountDetails(),
        ]);
        if (!active) return;

        const userData = profileRes?.data;
        if (userData) {
          setUser(userData);
          setProfileForm({
            fullName: userData.full_name || '',
            mobileNumber:
              userData.profile?.mobile_number || userData.profile?.phone || '',
            location: userData.profile?.location || '',
            headline: userData.profile?.headline || '',
            summary: userData.profile?.summary || '',
            totalExperienceYears:
              userData.profile?.total_experience_years ?? 0,
          });
        }
        if (accountRes?.data) {
          setAccount(accountRes.data);
        }
      } catch (err) {
        if (!active) return;
        const parsed = parseApiError(err, 'Failed to load profile.');
        setProfileAlert({
          variant: 'danger',
          message: parsed.message,
          errors: parsed.errors,
        });
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [setUser]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileAlert({ variant: '', message: '', errors: [] });

    const { isValid, fieldErrors, cleaned } = validateProfileForm(profileForm);
    setProfileFieldErrors(fieldErrors);
    if (!isValid) return;

    setSavingProfile(true);
    try {
      const res = await updateOwnProfile(cleaned);
      if (res?.data) {
        setUser(res.data);
        setAccount((prev) =>
          prev
            ? {
                ...prev,
                full_name: res.data.full_name,
                mobile_number: res.data.profile?.mobile_number,
              }
            : prev
        );
      }
      setProfileAlert({
        variant: 'success',
        message: res?.message || 'Profile updated successfully.',
        errors: [],
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to update profile.');
      setProfileAlert({
        variant: 'danger',
        message: parsed.message,
        errors: parsed.errors,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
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
      setPwForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to change password.');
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
    return <LoadingSpinner label="Loading profile..." />;
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h1 className="h3 fw-bold mb-1">My Profile</h1>
        <p className="text-muted mb-0">
          View your account status, update profile details, and manage your password.
        </p>
      </div>

      <div className="row g-4">
        <div className="col-12 col-xl-8">
          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Profile Information</h2>

            {profileAlert.message && (
              <AlertBanner
                variant={profileAlert.variant}
                message={profileAlert.message}
                errors={profileAlert.errors}
                onDismiss={() =>
                  setProfileAlert({ variant: '', message: '', errors: [] })
                }
              />
            )}

            <form onSubmit={handleProfileSave} noValidate>
              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label htmlFor="profileFullName" className="form-label fw-semibold">
                    Full Name
                  </label>
                  <input
                    id="profileFullName"
                    type="text"
                    className={`form-control ${
                      profileFieldErrors.fullName ? 'is-invalid' : ''
                    }`}
                    value={profileForm.fullName}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, fullName: e.target.value }))
                    }
                    disabled={savingProfile}
                  />
                  {profileFieldErrors.fullName && (
                    <div className="invalid-feedback">{profileFieldErrors.fullName}</div>
                  )}
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="profileEmail" className="form-label fw-semibold">
                    Email Address
                  </label>
                  <input
                    id="profileEmail"
                    type="email"
                    className="form-control bg-light"
                    value={account?.email || ''}
                    disabled
                    readOnly
                  />
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="profileMobile" className="form-label fw-semibold">
                    Mobile Number
                  </label>
                  <input
                    id="profileMobile"
                    type="tel"
                    className={`form-control ${
                      profileFieldErrors.mobileNumber ? 'is-invalid' : ''
                    }`}
                    value={profileForm.mobileNumber}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, mobileNumber: e.target.value }))
                    }
                    disabled={savingProfile}
                  />
                  {profileFieldErrors.mobileNumber && (
                    <div className="invalid-feedback">
                      {profileFieldErrors.mobileNumber}
                    </div>
                  )}
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="profileLocation" className="form-label fw-semibold">
                    Location
                  </label>
                  <input
                    id="profileLocation"
                    type="text"
                    className={`form-control ${
                      profileFieldErrors.location ? 'is-invalid' : ''
                    }`}
                    placeholder="City, Country"
                    value={profileForm.location}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, location: e.target.value }))
                    }
                    disabled={savingProfile}
                  />
                  {profileFieldErrors.location && (
                    <div className="invalid-feedback">{profileFieldErrors.location}</div>
                  )}
                </div>

                <div className="col-12 col-md-8">
                  <label htmlFor="profileHeadline" className="form-label fw-semibold">
                    Professional Headline
                  </label>
                  <input
                    id="profileHeadline"
                    type="text"
                    className={`form-control ${
                      profileFieldErrors.headline ? 'is-invalid' : ''
                    }`}
                    placeholder="e.g., Python & SQL Backend Developer"
                    value={profileForm.headline}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, headline: e.target.value }))
                    }
                    disabled={savingProfile}
                  />
                  {profileFieldErrors.headline && (
                    <div className="invalid-feedback">{profileFieldErrors.headline}</div>
                  )}
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="profileExperience" className="form-label fw-semibold">
                    Experience (Years)
                  </label>
                  <input
                    id="profileExperience"
                    type="number"
                    min="0"
                    max="60"
                    step="0.5"
                    className={`form-control ${
                      profileFieldErrors.totalExperienceYears ? 'is-invalid' : ''
                    }`}
                    value={profileForm.totalExperienceYears}
                    onChange={(e) =>
                      setProfileForm((p) => ({
                        ...p,
                        totalExperienceYears: e.target.value,
                      }))
                    }
                    disabled={savingProfile}
                  />
                  {profileFieldErrors.totalExperienceYears && (
                    <div className="invalid-feedback">
                      {profileFieldErrors.totalExperienceYears}
                    </div>
                  )}
                </div>

                <div className="col-12">
                  <label htmlFor="profileSummary" className="form-label fw-semibold">
                    Career Summary
                  </label>
                  <textarea
                    id="profileSummary"
                    rows="4"
                    className={`form-control ${
                      profileFieldErrors.summary ? 'is-invalid' : ''
                    }`}
                    placeholder="Summarize your technical background and career goals..."
                    value={profileForm.summary}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, summary: e.target.value }))
                    }
                    disabled={savingProfile}
                  />
                  {profileFieldErrors.summary && (
                    <div className="invalid-feedback">{profileFieldErrors.summary}</div>
                  )}
                </div>
              </div>

              <div className="mt-4 d-flex justify-content-end">
                <button
                  type="submit"
                  className="btn btn-primary px-4"
                  disabled={savingProfile}
                >
                  {savingProfile ? 'Saving Changes...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="col-12 col-xl-4 d-flex flex-column gap-4">
          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Account Status</h2>
            <ul className="list-group list-group-flush small">
              <li className="list-group-item px-0 d-flex justify-content-between align-items-center">
                <span className="text-muted">Status</span>
                <StatusBadge isActive={account?.is_active} />
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span className="text-muted">Role</span>
                <span className="fw-semibold">{account?.role || '—'}</span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span className="text-muted">User ID</span>
                <span className="fw-semibold">#{account?.user_id || '—'}</span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span className="text-muted">Registered</span>
                <span>{formatDateTime(account?.created_at)}</span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span className="text-muted">Last Login</span>
                <span>{formatDateTime(account?.last_login_at)}</span>
              </li>
            </ul>
          </div>

          <div className="ra-card p-4">
            <h2 className="h5 fw-semibold mb-3">Change Password</h2>

            {pwAlert.message && (
              <AlertBanner
                variant={pwAlert.variant}
                message={pwAlert.message}
                errors={pwAlert.errors}
                onDismiss={() => setPwAlert({ variant: '', message: '', errors: [] })}
              />
            )}

            <form onSubmit={handlePasswordChange} noValidate>
              <div className="mb-3">
                <label htmlFor="currentPw" className="form-label small fw-semibold">
                  Current Password
                </label>
                <input
                  id="currentPw"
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
                <label htmlFor="newPw" className="form-label small fw-semibold">
                  New Password
                </label>
                <input
                  id="newPw"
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
                <label htmlFor="confirmPw" className="form-label small fw-semibold">
                  Confirm New Password
                </label>
                <input
                  id="confirmPw"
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

              <button
                type="submit"
                className="btn btn-outline-primary w-100"
                disabled={savingPw}
              >
                {savingPw ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
