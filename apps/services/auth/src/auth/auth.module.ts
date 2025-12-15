import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';

import { UsersModule } from '../users/users.module';
import { RedisService } from '../common/services/redis.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LocalStrategy } from './strategies/local.strategy';
import { StaffAuthGuard } from '../common/guards/staff-auth.guard';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { RestaurantAccessGuard } from '../common/guards/restaurant-access.guard';
import { StaffLocalAuthGuard } from '../common/guards/staff-local-auth.guard';
import { StaffAuthService } from '../common/services/staff-auth.service';
import { RoleService } from '../common/services/role.service';

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET', 'your-secret-key-change-in-production'),
        signOptions: {
          expiresIn: configService.get<string>('JWT_EXPIRY', '15m'),
        },
      }),
      inject: [ConfigService],
    }),
    // Rate limiting configuration (Story 2.12)
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000, // 1 minute in milliseconds
        limit: 60, // 60 requests per minute (general)
      },
      {
        name: 'guest',
        ttl: 60000, // 1 minute in milliseconds
        limit: 10, // 10 requests per minute (guest endpoints)
      },
    ]),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    LocalStrategy,
    JwtStrategy,
    RedisService,
    StaffAuthGuard,
    AdminAuthGuard,
    RestaurantAccessGuard,
    StaffLocalAuthGuard,
    StaffAuthService,
    RoleService,
  ],
  exports: [
    AuthService,
    JwtModule,
    RedisService,
    StaffAuthGuard,
    AdminAuthGuard,
    RestaurantAccessGuard,
  ],
})
export class AuthModule {}
