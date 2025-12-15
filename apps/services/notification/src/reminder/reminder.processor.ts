import { Processor, Process, OnQueueFailed, OnQueueCompleted } from '@nestjs/bull';
import { Job } from 'bull';
import { Logger, Inject, forwardRef } from '@nestjs/common';
import { ReminderJobData } from './reminder.queue';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailProcessor } from '../email/email.processor';
import { SmsProcessor } from '../sms/sms.processor';
import { NotificationChannel } from '@prisma/client';

/**
 * Reminder processor for handling scheduled reminder jobs
 * AC2: Processes reminder jobs and sends email/SMS notifications
 */
@Processor('reservation-reminder')
export class ReminderProcessor {
  private readonly logger = new Logger(ReminderProcessor.name);

  constructor(
    @Inject(forwardRef(() => NotificationsService))
    private readonly notificationsService: NotificationsService,
    @Inject(forwardRef(() => EmailProcessor))
    private readonly emailProcessor: EmailProcessor,
    @Inject(forwardRef(() => SmsProcessor))
    private readonly smsProcessor: SmsProcessor,
  ) {}

  /**
   * Process a reminder job
   * AC2: Creates reminder notifications and sends them immediately
   */
  @Process('send-reminder')
  async handleReminder(job: Job<ReminderJobData>): Promise<void> {
    const { reservationId, guestInfo, reservationDetails, userId } = job.data;

    this.logger.log(
      `Processing reminder for reservation ${reservationId} (${reservationDetails.restaurantName})`,
    );

    try {
      // AC2: Create reminder notifications (email and SMS if phone provided)
      const notifications = await this.notificationsService.createReminderNotifications(
        reservationId,
        userId,
        guestInfo,
        reservationDetails,
      );

      this.logger.log(
        `Created ${notifications.length} reminder notification(s) for reservation ${reservationId}`,
      );

      // AC2: Process each notification immediately
      for (const notification of notifications) {
        try {
          if (notification.channel === NotificationChannel.EMAIL) {
            await this.emailProcessor.processEmailNotification(notification);
          } else if (notification.channel === NotificationChannel.SMS) {
            await this.smsProcessor.processSmsNotification(notification);
          }
        } catch (sendError) {
          // Log the error but continue processing other notifications
          // AC2.5: Handle processor errors gracefully
          const errorMessage = sendError instanceof Error ? sendError.message : 'Unknown error';
          this.logger.error(
            `Failed to send ${notification.channel} reminder ${notification.id}: ${errorMessage}`,
            sendError instanceof Error ? sendError.stack : undefined,
          );
        }
      }

      this.logger.log(
        `Completed reminder processing for reservation ${reservationId}`,
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Error processing reminder for reservation ${reservationId}: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );

      // Determine if error is retryable (network, database) vs non-retryable (validation)
      // Re-throw only for retryable errors to trigger Bull's retry mechanism
      const isRetryableError = this.isRetryableError(error);
      if (isRetryableError) {
        throw error; // Triggers Bull retry with exponential backoff
      }
      // Non-retryable errors are logged but not re-thrown
      // This prevents wasted retry attempts for validation/config errors
    }
  }

  /**
   * Determine if an error is retryable
   * Network/database errors are retryable, validation errors are not
   */
  private isRetryableError(error: unknown): boolean {
    if (!(error instanceof Error)) {
      return true; // Unknown errors default to retryable
    }

    const message = error.message.toLowerCase();
    const nonRetryablePatterns = [
      'not found',
      'invalid',
      'validation',
      'missing required',
      'unsupported',
      'template not found',
    ];

    return !nonRetryablePatterns.some((pattern) => message.includes(pattern));
  }

  /**
   * Handle failed reminder jobs
   */
  @OnQueueFailed()
  async onFailed(job: Job<ReminderJobData>, error: Error): Promise<void> {
    const { reservationId } = job.data;

    this.logger.error(
      `Reminder job ${job.id} failed for reservation ${reservationId}: ${error.message}`,
      error.stack,
    );
  }

  /**
   * Handle completed reminder jobs
   */
  @OnQueueCompleted()
  async onCompleted(job: Job<ReminderJobData>): Promise<void> {
    const { reservationId, reservationDetails } = job.data;

    this.logger.log(
      `Reminder job ${job.id} completed for reservation ${reservationId} ` +
      `(${reservationDetails.restaurantName})`,
    );
  }
}
