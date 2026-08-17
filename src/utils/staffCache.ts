import type { StaffProfile, StaffRole } from './adminAuth';

const CACHE_KEY = 'genztv_staff_cache_v1';
const MAX_AGE_MS = 1000 * 60 * 60 * 24;

type StaffCachePayload = {
  savedAt: number;
  staff: StaffProfile[];
};

function isStaffProfile(value: unknown): value is StaffProfile {
  if (!value || typeof value !== 'object') return false;
  const row = value as StaffProfile;
  const role: StaffRole | unknown = row.role;
  return (
    typeof row.userId === 'string' &&
    Boolean(row.userId) &&
    typeof row.email === 'string' &&
    typeof row.displayName === 'string' &&
    Boolean(row.displayName) &&
    (role === 'admin' || role === 'editor') &&
    typeof row.mustChangePassword === 'boolean'
  );
}

function isStaffList(value: unknown): value is StaffProfile[] {
  return Array.isArray(value) && value.every(isStaffProfile);
}

export function loadStaffCache(): StaffProfile[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffCachePayload;
    if (!parsed || !isStaffList(parsed.staff)) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    if (
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > MAX_AGE_MS
    ) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return parsed.staff;
  } catch {
    return null;
  }
}

export function saveStaffCache(staff: StaffProfile[]): void {
  if (!isStaffList(staff)) return;
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), staff })
    );
  } catch {
    // Quota / private mode — ignore
  }
}
