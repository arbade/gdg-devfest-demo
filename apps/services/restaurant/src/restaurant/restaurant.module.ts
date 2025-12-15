import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';

import { RestaurantController } from './restaurant.controller';
import { RestaurantService } from './restaurant.service';
import { AdminAuthGuard } from '@repo/auth';

/**
 * Restaurant module - handles all restaurant-related operations
 * Includes CRUD operations, search, and filtering
 */
@Module({
  controllers: [RestaurantController],
  providers: [
    RestaurantService,
    AdminAuthGuard,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
  exports: [RestaurantService],
})
export class RestaurantModule {}
