import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient, RestaurantStaff } from '@prisma/client';

import { UsersService } from '../../users/users.service';
import { RoleService, StaffRole } from './role.service';

export interface StaffJwtPayload {
  sub: string;
  email: string;
  role: StaffRole;
  restaurantId: string;
  restaurantIds: string[];
  iat?: number;
  exp?: number;
  jti?: string;
}

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  role: StaffRole;
  restaurantId: string;
  restaurantIds: string[];
  restaurants: Array<{
    id: string;
    name: string;
    role: StaffRole;
  }>;
}

@Injectable()
export class StaffAuthService {
  private prisma: PrismaClient;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly roleService: RoleService
  ) {
    this.prisma = new PrismaClient();
  }

  /**
   * Authenticate a staff user and return staff context
   */
  async authenticateStaff(userId: string): Promise<StaffUser> {
    // Get full user details
    const fullUser = await this.usersService.findById(userId);

    if (!fullUser) {
      throw new UnauthorizedException('User not found');
    }

    // Check if user account is active (not soft deleted)
    if (fullUser.deletedAt) {
      throw new UnauthorizedException('Account deactivated');
    }

    // Get active staff roles for this user
    const staffRoles = await this.prisma.restaurantStaff.findMany({
      where: {
        userId: userId,
        isActive: true,
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Check if user has any active staff roles
    if (staffRoles.length === 0) {
      throw new UnauthorizedException('Not a staff member');
    }

    // Determine primary role (highest priority)
    const roles = staffRoles.map((sr) => sr.role);
    const primaryRole = this.roleService.getHighestRole(roles);
    const primaryRoleRecord = staffRoles.find((sr) => sr.role === primaryRole)!;

    // Collect all restaurant IDs for multi-restaurant staff
    const restaurantIds = staffRoles.map((sr) => sr.restaurantId);

    return {
      id: fullUser.id,
      email: fullUser.email,
      name: fullUser.name,
      emailVerified: fullUser.emailVerified,
      role: primaryRole,
      restaurantId: primaryRoleRecord.restaurantId,
      restaurantIds: restaurantIds,
      restaurants: staffRoles.map((sr) => ({
        id: sr.restaurantId,
        name: sr.restaurant.name,
        role: sr.role,
      })),
    };
  }

  /**
   * Generate JWT tokens for staff authentication
   */
  async generateStaffTokens(staffUser: StaffUser) {
    const payload: StaffJwtPayload = {
      sub: staffUser.id,
      email: staffUser.email,
      role: staffUser.role,
      restaurantId: staffUser.restaurantId,
      restaurantIds: staffUser.restaurantIds,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    // Store refresh token in database
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: staffUser.id,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  /**
   * Validate staff access to a specific restaurant
   */
  async validateRestaurantAccess(
    staffUserId: string,
    restaurantId: string
  ): Promise<RestaurantStaff | null> {
    // Admin can access all restaurants
    if (staffUserId === 'admin') {
      // For admin, we don't need to check restaurant staff table
      // This would be handled by role checking in the guard
      return null;
    }

    const staffAccess = await this.prisma.restaurantStaff.findFirst({
      where: {
        userId: staffUserId,
        restaurantId: restaurantId,
        isActive: true,
      },
    });

    return staffAccess;
  }
}
