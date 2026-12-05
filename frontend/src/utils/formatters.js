export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const parsed = new Date(isoString.endsWith('Z') ? isoString : `${isoString}Z`);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  const parsed = new Date(isoString.endsWith('Z') ? isoString : `${isoString}Z`);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function calculateProfileCompletion(user) {
  if (!user) return { percent: 0, missingFields: [] };
  const profile = user.profile || {};
  const checks = [
    { label: 'Full Name', done: Boolean(user.full_name?.trim()) },
    { label: 'Email', done: Boolean(user.email?.trim()) },
    { label: 'Mobile Number', done: Boolean((profile.mobile_number || profile.phone)?.trim()) },
    { label: 'Location', done: Boolean(profile.location?.trim()) },
    { label: 'Professional Headline', done: Boolean(profile.headline?.trim()) },
    { label: 'Career Summary', done: Boolean(profile.summary?.trim()) },
  ];
  const completedCount = checks.filter((c) => c.done).length;
  const percent = Math.round((completedCount / checks.length) * 100);
  const missingFields = checks.filter((c) => !c.done).map((c) => c.label);
  return { percent, missingFields };
}

export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 B';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}
