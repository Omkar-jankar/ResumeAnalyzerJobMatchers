import { describe, expect, it } from 'vitest';
import {
  validateLoginForm,
  validatePasswordChangeForm,
  validateProfileForm,
  validateRegisterForm,
} from '../utils/validators';
import { parseApiError } from '../utils/errorParser';

describe('Frontend form validation', () => {
  it('validates login inputs cleanly', () => {
    const invalid = validateLoginForm({ email: 'bad', password: '' });
    expect(invalid.isValid).toBe(false);
    expect(invalid.fieldErrors.email).toBeDefined();
    expect(invalid.fieldErrors.password).toBeDefined();

    const valid = validateLoginForm({
      email: 'jane@example.com',
      password: 'Password@123',
    });
    expect(valid.isValid).toBe(true);
  });

  it('validates registration inputs and password confirmation', () => {
    const invalid = validateRegisterForm({
      fullName: 'A',
      email: 'invalid',
      mobileNumber: '123',
      password: 'weak',
      confirmPassword: 'other',
    });
    expect(invalid.isValid).toBe(false);
    expect(Object.keys(invalid.fieldErrors).length).toBe(5);

    const valid = validateRegisterForm({
      fullName: 'Jane Doe',
      email: 'JANE@example.com',
      mobileNumber: '+91 98765-43210',
      password: 'StrongPass@123',
      confirmPassword: 'StrongPass@123',
    });
    expect(valid.isValid).toBe(true);
    expect(valid.cleaned.email).toBe('jane@example.com');
    expect(valid.cleaned.mobile_number).toBe('+919876543210');
  });

  it('validates profile and password change rules', () => {
    const badProfile = validateProfileForm({
      fullName: 'J',
      mobileNumber: '123',
      totalExperienceYears: -1,
    });
    expect(badProfile.isValid).toBe(false);

    const badPw = validatePasswordChangeForm({
      currentPassword: 'Password@123',
      newPassword: 'Password@123',
      confirmPassword: 'Password@123',
    });
    expect(badPw.isValid).toBe(false);
    expect(badPw.fieldErrors.newPassword).toMatch(/different/i);
  });

  it('parses HTTP status codes and network errors consistently', () => {
    expect(parseApiError(null).status).toBeNull();
    expect(parseApiError({}).message).toMatch(/Network error/i);
    expect(
      parseApiError({
        response: { status: 409, data: { message: 'Email exists', errors: ['Email exists'] } },
      }).message
    ).toBe('Email exists');
  });
});
