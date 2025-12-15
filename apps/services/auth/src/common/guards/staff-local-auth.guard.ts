import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { StaffAuthService } from '../services/staff-auth.service';

@Injectable()
export class StaffLocalAuthGuard extends AuthGuard('local') {
  constructor(private readonly staffAuthService: StaffAuthService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // First, perform regular local authentication
    const canActivate = await super.canActivate(context);
    if (!canActivate) {
      return false;
    }

    // If authentication succeeded, validate staff status
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.id) {
      throw new UnauthorizedException('Authentication failed');
    }

    try {
      // This will throw if user is not a valid active staff member
      await this.staffAuthService.authenticateStaff(user.id);
      return true;
    } catch (error) {
      // Staff validation failed
      throw new UnauthorizedException('Not authorized for staff access');
    }
  }
}
