import { UserRole } from './user.types';

/**
 * Helper function to check if a role is any type of financial advisor
 */
export function isFinancialAdvisorRole(role: string | UserRole): boolean {
  return [
    UserRole.FINANCE_ADVISOR,
    UserRole.PREMIUM_FINANCE_ADVISOR,
    UserRole.FREE_FINANCE_ADVISOR,
    UserRole.AGENCY_FINANCE_ADVISOR,
  ].includes(role as UserRole);
}

/**
 * Helper function to check if a role has admin-level permissions
 */
export function isAdminRole(role: string | UserRole): boolean {
  return [UserRole.ADMIN, UserRole.CO_ADMIN].includes(role as UserRole);
}

/**
 * Helper function to check if a role has management permissions
 */
export function hasManagementPermissions(role: string | UserRole): boolean {
  return [UserRole.ADMIN, UserRole.CO_ADMIN, UserRole.MANAGER].includes(
    role as UserRole,
  );
}

/**
 * Get all financial advisor role types
 */
export function getAllAdvisorRoles(): UserRole[] {
  return [
    UserRole.FINANCE_ADVISOR,
    UserRole.PREMIUM_FINANCE_ADVISOR,
    UserRole.FREE_FINANCE_ADVISOR,
    UserRole.AGENCY_FINANCE_ADVISOR,
  ];
}
