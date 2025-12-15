import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

interface StaffUser {
  id: string;
  email: string;
  role: 'staff' | 'manager' | 'admin';
  restaurantId?: string;
  restaurantIds?: string[];
}

@Injectable()
export class RestaurantAccessGuard implements CanActivate {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user: StaffUser = request.user;
    const restaurantId = this.extractRestaurantId(request);

    if (!user || !restaurantId) {
      throw new ForbiddenException('Restaurant access denied');
    }

    // Admin can access all restaurants
    if (user.role === 'admin') {
      return true;
    }

    // Check if staff member has access to this restaurant
    const staffAccess = await this.prisma.restaurantStaff.findFirst({
      where: {
        userId: user.id,
        restaurantId: restaurantId,
        isActive: true,
      },
    });

    if (!staffAccess) {
      throw new ForbiddenException('No access to this restaurant');
    }

    // Attach restaurant context to request
    request.restaurantAccess = staffAccess;

    return true;
  }

  private extractRestaurantId(request: any): string | null {
    // Direct property access with fallbacks (most efficient order)
    return (
      request.params?.restaurantId ||
      request.params?.id ||
      request.body?.restaurantId ||
      request.query?.restaurantId ||
      null
    );
  }
}
