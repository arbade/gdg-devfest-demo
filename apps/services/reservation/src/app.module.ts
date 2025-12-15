import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

import configuration from './config/configuration';
import { HealthModule } from './health/health.module';
import { KafkaModule } from './kafka/kafka.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { ReservationModule } from './reservation/reservation.module';
import { WebSocketModule } from './websocket/websocket.module';

@Module({
  imports: [
    // Configuration module with validation
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env.local', '.env'],
    }),

    // Rate limiting configuration
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => [
        {
          name: 'read',
          ttl: configService.get<number>('throttle.ttl', 60000),
          limit: configService.get<number>('throttle.limitRead', 60),
        },
        {
          name: 'write',
          ttl: configService.get<number>('throttle.ttl', 60000),
          limit: configService.get<number>('throttle.limitWrite', 30),
        },
      ],
      inject: [ConfigService],
    }),

    // Database
    PrismaModule,

    // Redis for distributed locking
    RedisModule,

    // Kafka for event publishing
    KafkaModule,

    // Feature modules
    HealthModule,
    ReservationModule,
    WebSocketModule,
  ],
})
export class AppModule {}
