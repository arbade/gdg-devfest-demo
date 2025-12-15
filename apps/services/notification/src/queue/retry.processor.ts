import { Processor, Process, OnQueueFailed, OnQueueCompleted } from '@nestjs/bull';
import { Job } from 'bull';
import { Logger, Inject, forwardRef } from '@nestjs/common';
import { RetryJobData } from './retry.queue';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationStatus } from '@prisma/client';
import { MAX_NOTIFICATION_RETRIES } from '@repo/shared-types';

/**
 * Retry processor for handling failed notification retries
 * AC4: Processes retry jobs from Bull queue with exponential backoff
 */
@Processor('notification-retry')
export class RetryProcessor {
  private readonly logger = new Logger(RetryProcessor.name);

  constructor(
    @Inject(forwardRef(() => NotificationsService))
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Process a retry job
   * AC4: Retry up to 3 times with exponential backoff
   */
  @Process('retry-notification')
  async handleRetry(job: Job<RetryJobData>): Promise<void> {
    const { notificationId, attemptNumber, previousError } = job.data;

    this.logger.log(
      `Processing retry for notification ${notificationId} (attempt ${attemptNumber}/${MAX_NOTIFICATION_RETRIES})`,
    );

    try {
      // Get the notification
      const notification = await this.notificationsService.getNotification(
        notificationId,
      );

      // Check if already delivered - cancel retry
      if (notification.status === NotificationStatus.DELIVERED) {
        this.logger.log(
          `Notification ${notificationId} already delivered, skipping retry`,
        );
        return;
      }

      // Check if bounced - no more retries for permanent failures
      if (notification.status === NotificationStatus.BOUNCED) {
        this.logger.log(
          `Notification ${notificationId} bounced, skipping retry`,
        );
        return;
      }

      // TODO: Story 5.2/5.3 - Implement actual send logic
      // For now, simulate sending (stub implementation)
      await this.simulateSend(notificationId, notification.channel);

      this.logger.log(
        `Retry successful for notification ${notificationId}`,
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';

      this.logger.error(
        `Retry failed for notification ${notificationId}: ${errorMessage}`,
      );

      // Mark as failed with new error
      await this.notificationsService.markAsFailed(notificationId, errorMessage);

      // Re-throw to trigger onQueueFailed
      throw error;
    }
  }

  /**
   * Handle failed retry jobs
   * AC4: Marks as FAILED after max retries exhausted
   */
  @OnQueueFailed()
  async onFailed(job: Job<RetryJobData>, error: Error): Promise<void> {
    const { notificationId, attemptNumber } = job.data;

    this.logger.warn(
      `Retry job ${job.id} failed for notification ${notificationId} (attempt ${attemptNumber}): ${error.message}`,
    );

    // If max retries reached, mark as permanently failed
    if (attemptNumber >= MAX_NOTIFICATION_RETRIES) {
      this.logger.error(
        `Notification ${notificationId} permanently failed after ${MAX_NOTIFICATION_RETRIES} retries`,
      );

      try {
        // Update status to FAILED (already done by markAsFailed in handler)
        // Just log for observability
        this.logger.warn(
          `Notification ${notificationId} exhausted all retry attempts`,
        );
      } catch (updateError) {
        this.logger.error(
          `Failed to update notification ${notificationId} status`,
          updateError instanceof Error ? updateError.stack : 'Unknown error',
        );
      }
    }
  }

  /**
   * Handle completed retry jobs
   */
  @OnQueueCompleted()
  async onCompleted(job: Job<RetryJobData>): Promise<void> {
    const { notificationId, attemptNumber } = job.data;

    this.logger.log(
      `Retry job ${job.id} completed for notification ${notificationId} (attempt ${attemptNumber})`,
    );
  }

  /**
   * Simulate sending a notification
   * TODO: Story 5.2/5.3 - Replace with actual provider integration
   */
  private async simulateSend(
    notificationId: string,
    channel: string,
  ): Promise<void> {
    this.logger.debug(
      `Simulating send for notification ${notificationId} via ${channel}`,
    );

    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Simulate 80% success rate for testing
    if (Math.random() > 0.8) {
      throw new Error(`Simulated ${channel} send failure`);
    }

    // Mark as sent
    await this.notificationsService.markAsSent(notificationId);
  }
}
