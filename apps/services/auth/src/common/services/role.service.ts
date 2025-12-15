import { Injectable } from '@nestjs/common';

export type StaffRole = 'staff' | 'manager' | 'admin';

@Injectable()
export class RoleService {
  private readonly ROLE_HIERARCHY: Record<StaffRole, number> = {
    staff: 1,
    manager: 2,
    admin: 3,
  };

  private readonly VALID_ROLES = new Set<StaffRole>(['staff', 'manager', 'admin']);

  /**
   * Check if a role is valid
   */
  isValidRole(role: string): role is StaffRole {
    return this.VALID_ROLES.has(role as StaffRole);
  }

  /**
   * Get role priority for hierarchy comparison
   */
  getRolePriority(role: StaffRole): number {
    return this.ROLE_HIERARCHY[role];
  }

  /**
   * Compare two roles to see which has higher priority
   */
  compareRoles(roleA: StaffRole, roleB: StaffRole): number {
    return this.getRolePriority(roleA) - this.getRolePriority(roleB);
  }

  /**
   * Get the highest priority role from a list
   */
  getHighestRole(roles: StaffRole[]): StaffRole {
    if (roles.length === 0) {
      throw new Error('Cannot get highest role from empty array');
    }

    return roles.reduce((highest, current) => {
      return this.compareRoles(current, highest) > 0 ? current : highest;
    });
  }

  /**
   * Check if a role has sufficient permission level
   */
  hasPermission(userRole: StaffRole, requiredRole: StaffRole): boolean {
    return this.getRolePriority(userRole) >= this.getRolePriority(requiredRole);
  }

  /**
   * Get all valid roles
   */
  getValidRoles(): StaffRole[] {
    return Array.from(this.VALID_ROLES);
  }

  /**
   * Check if role meets minimum requirements
   */
  meetsMinimumRole(userRole: StaffRole, minimumRole: StaffRole): boolean {
    return this.hasPermission(userRole, minimumRole);
  }
}
