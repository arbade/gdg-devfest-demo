import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RetryProcessor } from './retry.processor';
import { RetryQueueService } from './retry.queue';
import { NotificationsModule } from '../notifications/notifications.module';

/**
 * Queue module for Bull-based notification retry processing
 * Provides exponential backoff retry logic for failed notifications
 */
@Module({
  imports: [
    // Configure Bull queue with Redis connection
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        redis: {
          host: configService.get<string>('redis.host', 'localhost'),
          port: configService.get<number>('redis.port', 6379),
          password: configService.get<string>('redis.password') || undefined,
        },
        defaultJobOptions: {
          removeOnComplete: 100, // Keep last 100 completed jobs
          removeOnFail: 1000, // Keep last 1000 failed jobs
        },
      }),
      inject: [ConfigService],
    }),

    // Register the retry queue
    BullModule.registerQueue({
      name: 'notification-retry',
    }),

    // Import NotificationsModule for service access (with forwardRef to handle circular dependency)
    forwardRef(() => NotificationsModule),
  ],
  providers: [RetryQueueService, RetryProcessor],
  exports: [RetryQueueService],
})
export class QueueModule {}
