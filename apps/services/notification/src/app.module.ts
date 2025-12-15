import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

import configuration from './config/configuration';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { KafkaModule } from './kafka/kafka.module';
import { NotificationsModule } from './notifications/notifications.module';
import { QueueModule } from './queue/queue.module';
import { EmailModule } from './email/email.module';
import { TemplateModule } from './templates/template.module';
import { SmsModule } from './sms/sms.module';
import { ReminderModule } from './reminder/reminder.module';
import { PreferencesModule } from './preferences/preferences.module';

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

    // Redis for Bull queue backing store
    RedisModule,

    // Kafka for event streaming
    KafkaModule,

    // Feature modules
    HealthModule,
    NotificationsModule,

    // Queue for retry processing
    QueueModule,

    // Email and Template modules for AC1-AC6
    TemplateModule,
    EmailModule,

    // SMS module for Twilio integration (Story 5.3)
    SmsModule,

    // Reminder module for scheduled reminders (Story 5.4)
    ReminderModule,

    // Preferences module for user notification preferences (Story 5.6)
    PreferencesModule,
  ],
})
export class AppModule {}
