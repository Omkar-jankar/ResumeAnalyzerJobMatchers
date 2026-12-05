const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const MOBILE_CLEAN_REGEX = /[\s\-().]/g;
const MOBILE_VALID_REGEX = /^\+?[0-9]{10,15}$/;

export function normalizeMobile(raw) {
  return String(raw || '').trim().replace(MOBILE_CLEAN_REGEX, '');
}

export function validateEmail(email) {
  const clean = String(email || '').trim();
  return clean.length > 0 && clean.length <= 255 && EMAIL_REGEX.test(clean);
}

export function validatePasswordRules(password) {
  const errors = [];
  const val = String(password || '');
  if (val.length < 8) errors.push('Password must be at least 8 characters long.');
  if (val.length > 128) errors.push('Password must not exceed 128 characters.');
  if (!/[A-Z]/.test(val)) errors.push('Password must include at least one uppercase letter.');
  if (!/[a-z]/.test(val)) errors.push('Password must include at least one lowercase letter.');
  if (!/[0-9]/.test(val)) errors.push('Password must include at least one digit.');
  if (!/[!@#$%^&*(),.?":{}|<>_\-+=]/.test(val)) {
    errors.push('Password must include at least one special character.');
  }
  return errors;
}

export function validateLoginForm({ email, password }) {
  const fieldErrors = {};
  if (!String(email || '').trim()) {
    fieldErrors.email = 'Email is required.';
  } else if (!validateEmail(email)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    fieldErrors.password = 'Password is required.';
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

export function validateRegisterForm({
  fullName,
  email,
  mobileNumber,
  password,
  confirmPassword,
}) {
  const fieldErrors = {};
  const cleanName = String(fullName || '').trim();
  const cleanMobile = normalizeMobile(mobileNumber);

  if (!cleanName) {
    fieldErrors.fullName = 'Full name is required.';
  } else if (cleanName.length < 2 || cleanName.length > 150) {
    fieldErrors.fullName = 'Full name must be between 2 and 150 characters.';
  }

  if (!String(email || '').trim()) {
    fieldErrors.email = 'Email is required.';
  } else if (!validateEmail(email)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  if (!cleanMobile) {
    fieldErrors.mobileNumber = 'Mobile number is required.';
  } else if (!MOBILE_VALID_REGEX.test(cleanMobile)) {
    fieldErrors.mobileNumber = 'Mobile number must contain 10 to 15 digits (optional leading +).';
  }

  const pwErrors = validatePasswordRules(password);
  if (!password) {
    fieldErrors.password = 'Password is required.';
  } else if (pwErrors.length > 0) {
    fieldErrors.password = pwErrors[0];
  }

  if (!confirmPassword) {
    fieldErrors.confirmPassword = 'Confirm password is required.';
  } else if (password && password !== confirmPassword) {
    fieldErrors.confirmPassword = 'Passwords do not match.';
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    cleaned: {
      full_name: cleanName,
      email: String(email || '').trim().toLowerCase(),
      mobile_number: cleanMobile,
      password: String(password || ''),
      confirm_password: String(confirmPassword || ''),
    },
  };
}

export function validateProfileForm({
  fullName,
  mobileNumber,
  location,
  headline,
  summary,
  totalExperienceYears,
}) {
  const fieldErrors = {};
  const cleanName = String(fullName || '').trim();
  const cleanMobile = normalizeMobile(mobileNumber);

  if (!cleanName || cleanName.length < 2 || cleanName.length > 150) {
    fieldErrors.fullName = 'Full name must be between 2 and 150 characters.';
  }

  if (!cleanMobile || !MOBILE_VALID_REGEX.test(cleanMobile)) {
    fieldErrors.mobileNumber = 'Mobile number must contain 10 to 15 digits (optional leading +).';
  }

  if (String(location || '').trim().length > 150) {
    fieldErrors.location = 'Location must not exceed 150 characters.';
  }

  if (String(headline || '').trim().length > 200) {
    fieldErrors.headline = 'Headline must not exceed 200 characters.';
  }

  if (String(summary || '').trim().length > 5000) {
    fieldErrors.summary = 'Summary must not exceed 5000 characters.';
  }

  const expNum = Number(totalExperienceYears);
  if (Number.isNaN(expNum) || expNum < 0 || expNum > 60) {
    fieldErrors.totalExperienceYears = 'Experience years must be between 0 and 60.';
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    cleaned: {
      full_name: cleanName,
      mobile_number: cleanMobile,
      location: String(location || '').trim(),
      headline: String(headline || '').trim(),
      summary: String(summary || '').trim(),
      total_experience_years: Math.round(expNum * 10) / 10,
    },
  };
}

export function validatePasswordChangeForm({
  currentPassword,
  newPassword,
  confirmPassword,
}) {
  const fieldErrors = {};
  if (!currentPassword) {
    fieldErrors.currentPassword = 'Current password is required.';
  }

  const pwErrors = validatePasswordRules(newPassword);
  if (!newPassword) {
    fieldErrors.newPassword = 'New password is required.';
  } else if (pwErrors.length > 0) {
    fieldErrors.newPassword = pwErrors[0];
  } else if (currentPassword && newPassword === currentPassword) {
    fieldErrors.newPassword = 'New password must be different from current password.';
  }

  if (!confirmPassword) {
    fieldErrors.confirmPassword = 'Confirm password is required.';
  } else if (newPassword && newPassword !== confirmPassword) {
    fieldErrors.confirmPassword = 'New password and confirm password do not match.';
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
