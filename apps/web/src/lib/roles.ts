import type { AppRole } from './session';

export function isStaffRole(role: AppRole): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function isSuperAdmin(role: AppRole): boolean {
  return role === 'super_admin';
}