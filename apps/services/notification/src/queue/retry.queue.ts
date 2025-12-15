import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue, Job } from 'bull';
import { NOTIFICATION_RETRY_DELAYS, MAX_NOTIFICATION_RETRIES } from '@repo/shared-types';

/**
 * Retry job data structure
 */
export interface RetryJobData {
  notificationId: string;
  attemptNumber: number;
  previousError?: string;
}

/**
 * Retry queue service for scheduling failed notification retries
 * AC4: Exponential backoff retry mechanism (1min, 5min, 30min)
 */
@Injectable()
export class RetryQueueService {
  private readonly logger = new Logger(RetryQueueService.name);

  constructor(
    @InjectQueue('notification-retry')
    private readonly retryQueue: Queue<RetryJobData>,
  ) {}

  /**
   * Schedule a notification for retry
   * @param notificationId The notification ID to retry
   * @param attemptNumber Current attempt number (0-indexed)
   * @param previousError Error message from previous attempt
   * @returns The created job or null if max retries exceeded
   */
  async scheduleRetry(
    notificationId: string,
    attemptNumber: number,
    previousError?: string,
  ): Promise<Job<RetryJobData> | null> {
    // Check if max retries exceeded
    if (attemptNumber >= MAX_NOTIFICATION_RETRIES) {
      this.logger.warn(
        `Max retries (${MAX_NOTIFICATION_RETRIES}) exceeded for notification ${notificationId}`,
      );
      return null;
    }

    // Get delay for this attempt
    const delay = NOTIFICATION_RETRY_DELAYS[attemptNumber] || NOTIFICATION_RETRY_DELAYS[2];

    this.logger.log(
      `Scheduling retry for notification ${notificationId} (attempt ${attemptNumber + 1}/${MAX_NOTIFICATION_RETRIES}, delay: ${delay}ms)`,
    );

    const job = await this.retryQueue.add(
      'retry-notification',
      {
        notificationId,
        attemptNumber: attemptNumber + 1,
        previousError,
      },
      {
        delay,
        attempts: 1, // No auto-retry at Bull level - we manage retries ourselves
        jobId: `retry-${notificationId}-${attemptNumber + 1}`,
        removeOnComplete: true,
        removeOnFail: false, // Keep failed jobs for debugging
      },
    );

    this.logger.debug(
      `Created retry job ${job.id} for notification ${notificationId}`,
    );

    return job;
  }

  /**
   * Cancel pending retry for a notification
   * Used when notification is successfully delivered before retry
   */
  async cancelRetry(notificationId: string): Promise<boolean> {
    try {
      // Find all pending jobs for this notification
      const waiting = await this.retryQueue.getJobs(['waiting', 'delayed']);
      const jobsToRemove = waiting.filter(
        (job) => job.data.notificationId === notificationId,
      );

      for (const job of jobsToRemove) {
        await job.remove();
        this.logger.debug(
          `Cancelled retry job ${job.id} for notification ${notificationId}`,
        );
      }

      return jobsToRemove.length > 0;
    } catch (error) {
      this.logger.error(
        `Error cancelling retry for notification ${notificationId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      return false;
    }
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  }> {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.retryQueue.getWaitingCount(),
      this.retryQueue.getActiveCount(),
      this.retryQueue.getCompletedCount(),
      this.retryQueue.getFailedCount(),
      this.retryQueue.getDelayedCount(),
    ]);

    return { waiting, active, completed, failed, delayed };
  }

  /**
   * Get pending retries for a notification
   */
  async getPendingRetries(notificationId: string): Promise<Job<RetryJobData>[]> {
    const jobs = await this.retryQueue.getJobs(['waiting', 'delayed']);
    return jobs.filter((job) => job.data.notificationId === notificationId);
  }

  /**
   * Clean up old completed and failed jobs
   * Called periodically to prevent queue bloat
   */
  async cleanOldJobs(olderThanMs: number = 24 * 60 * 60 * 1000): Promise<void> {
    const cutoff = Date.now() - olderThanMs;

    await this.retryQueue.clean(cutoff, 'completed');
    await this.retryQueue.clean(cutoff, 'failed');

    this.logger.debug(`Cleaned jobs older than ${olderThanMs}ms`);
  }
}
