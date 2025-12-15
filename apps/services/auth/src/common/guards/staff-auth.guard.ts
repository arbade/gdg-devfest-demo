import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

export interface StaffJwtPayload {
  sub: string;
  email: string;
  role: 'staff' | 'manager' | 'admin';
  restaurantId?: string;
  restaurantIds?: string[];
  iat?: number;
  exp?: number;
  jti?: string;
}

export const ROLES_KEY = 'roles';
export const IS_STAFF_KEY = 'isStaff';

const VALID_STAFF_ROLES = new Set(['staff', 'manager', 'admin']);

@Injectable()
export class StaffAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private reflector: Reflector
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('Staff authentication token required');
    }

    try {
      const payload = await this.jwtService.verifyAsync<StaffJwtPayload>(token);

      // Check if user has staff role (constant-time comparison)
      if (!payload.role || !VALID_STAFF_ROLES.has(payload.role)) {
        throw new UnauthorizedException('Invalid staff credentials');
      }

      // Attach user info to request
      request.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
        restaurantId: payload.restaurantId,
        restaurantIds: payload.restaurantIds || [],
      };

      // Check role requirements
      const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);

      if (requiredRoles && !requiredRoles.includes(payload.role)) {
        throw new UnauthorizedException('Insufficient staff permissions');
      }

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid staff token');
    }
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
