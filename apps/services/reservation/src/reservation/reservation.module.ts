import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';

import { MetricsModule } from '../common/metrics';
import { JwtStrategy } from '../common/strategies/jwt.strategy';
import { KafkaModule } from '../kafka/kafka.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { WebSocketModule } from '../websocket/websocket.module';

import { ReservationController } from './reservation.controller';
import { ReservationService } from './reservation.service';
import { WaitlistService } from './waitlist.service';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    KafkaModule,
    WebSocketModule,
    ConfigModule,
    MetricsModule,
    HttpModule,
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
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => [
        {
          name: 'write',
          ttl: configService.get<number>('throttle.ttl', 60000),
          limit: configService.get<number>('throttle.limitWrite', 30),
        },
      ],
      inject: [ConfigService],
    }),
  ],
  controllers: [ReservationController],
  providers: [ReservationService, WaitlistService, JwtStrategy],
  exports: [ReservationService, WaitlistService],
})
export class ReservationModule {}
