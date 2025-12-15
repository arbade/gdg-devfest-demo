import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ReminderQueueService } from './reminder.queue';
import { ReminderProcessor } from './reminder.processor';
import { NotificationsModule } from '../notifications/notifications.module';
import { EmailModule } from '../email/email.module';
import { SmsModule } from '../sms/sms.module';

/**
 * Reminder module for scheduling and processing reservation reminders
 * AC1: Schedule reminders 24 hours before reservation
 * AC2: Process reminders and send email/SMS notifications
 * AC5: Cancel reminders when reservation is cancelled
 */
@Module({
  imports: [
    // Register the reminder queue (uses Bull root config from QueueModule)
    BullModule.registerQueue({
      name: 'reservation-reminder',
    }),

    // Import modules for notification creation and sending
    forwardRef(() => NotificationsModule),
    forwardRef(() => EmailModule),
    forwardRef(() => SmsModule),
  ],
  providers: [ReminderQueueService, ReminderProcessor],
  exports: [ReminderQueueService],
})
export class ReminderModule {}
