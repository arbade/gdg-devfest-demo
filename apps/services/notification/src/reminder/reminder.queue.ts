import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue, Job } from 'bull';

/**
 * Reminder job data structure
 * AC1: Contains all necessary reservation details for reminder notifications
 */
export interface ReminderJobData {
  reservationId: string;
  userId?: string;
  guestInfo: {
    name: string;
    email: string;
    phone?: string;
  };
  reservationDetails: {
    restaurantName: string;
    restaurantAddress?: string;
    restaurantPhone?: string;
    slotStart: string; // ISO 8601
    partySize: number;
    confirmationCode: string;
  };
  scheduledAt: string; // When job was scheduled (ISO 8601)
}

/**
 * 24 hours in milliseconds
 */
export const REMINDER_HOURS_BEFORE = 24;
export const REMINDER_DELAY_MS = REMINDER_HOURS_BEFORE * 60 * 60 * 1000;

/**
 * Calculate delay for reminder (24 hours before reservation)
 * AC1: Schedule reminder 24 hours before reservation
 * AC6: Return null if reservation is less than 24 hours away
 *
 * @param reservationTime UTC timestamp of reservation
 * @returns Delay in milliseconds, or null if within 24 hours
 */
export function calculateReminderDelay(reservationTime: Date | string): number | null {
  const slotTime = typeof reservationTime === 'string'
    ? new Date(reservationTime)
    : reservationTime;
  const now = new Date();

  // Calculate when the reminder should be sent (24 hours before)
  const reminderTime = new Date(slotTime.getTime() - REMINDER_DELAY_MS);

  // Calculate delay from now until reminder time
  const delay = reminderTime.getTime() - now.getTime();

  // If reminder time has already passed (reservation is less than 24h away), don't schedule
  if (delay <= 0) {
    return null;
  }

  return delay;
}

/**
 * Reminder queue service for scheduling and cancelling reservation reminders
 * AC1: Schedule reminders 24 hours before reservation
 * AC5: Cancel reminders when reservation is cancelled
 * AC6: Skip scheduling for reservations less than 24 hours away
 */
@Injectable()
export class ReminderQueueService {
  private readonly logger = new Logger(ReminderQueueService.name);

  constructor(
    @InjectQueue('reservation-reminder')
    private readonly reminderQueue: Queue<ReminderJobData>,
  ) {}

  /**
   * Schedule a reminder for a reservation
   * AC1: Schedule reminder 24 hours before reservation time
   * AC6: Returns null if reservation is less than 24 hours away
   *
   * @param data Reminder job data with reservation details
   * @returns The created job, or null if reservation is too soon
   */
  async scheduleReminder(data: ReminderJobData): Promise<Job<ReminderJobData> | null> {
    const delay = calculateReminderDelay(data.reservationDetails.slotStart);

    // AC6: Skip scheduling for imminent reservations
    if (delay === null) {
      this.logger.debug(
        `Skipping reminder for reservation ${data.reservationId} - less than ${REMINDER_HOURS_BEFORE} hours away`,
      );
      return null;
    }

    this.logger.log(
      `Scheduling reminder for reservation ${data.reservationId} ` +
      `(delay: ${Math.round(delay / 1000 / 60)} minutes)`,
    );

    const job = await this.reminderQueue.add(
      'send-reminder',
      {
        ...data,
        scheduledAt: new Date().toISOString(),
      },
      {
        delay,
        jobId: `reminder-${data.reservationId}`,
        removeOnComplete: true,
        removeOnFail: false, // Keep failed jobs for debugging
        attempts: 3, // Retry up to 3 times on failure
        backoff: {
          type: 'exponential',
          delay: 60000, // Start with 1 minute, then 2min, 4min
        },
      },
    );

    this.logger.debug(
      `Created reminder job ${job.id} for reservation ${data.reservationId}`,
    );

    return job;
  }

  /**
   * Cancel a pending reminder for a reservation
   * AC5: Removes pending reminder job when reservation is cancelled
   *
   * @param reservationId The reservation ID to cancel reminder for
   * @returns true if a job was cancelled, false if no job was found
   */
  async cancelReminder(reservationId: string): Promise<boolean> {
    const jobId = `reminder-${reservationId}`;

    try {
      // Try to find the job directly by ID
      const job = await this.reminderQueue.getJob(jobId);

      if (job) {
        const state = await job.getState();

        // Only remove if job is still waiting or delayed
        if (state === 'waiting' || state === 'delayed') {
          await job.remove();
          this.logger.log(
            `Cancelled reminder job ${jobId} for reservation ${reservationId}`,
          );
          return true;
        } else {
          this.logger.debug(
            `Reminder job ${jobId} is in state '${state}', cannot cancel`,
          );
          return false;
        }
      }

      // Job not found - may have already been processed or never scheduled
      this.logger.debug(
        `No pending reminder job found for reservation ${reservationId}`,
      );
      return false;
    } catch (error) {
      this.logger.error(
        `Error cancelling reminder for reservation ${reservationId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      return false;
    }
  }

  /**
   * Check if a reminder is scheduled for a reservation
   * Useful for testing and debugging
   *
   * @param reservationId The reservation ID to check
   * @returns true if a reminder is pending, false otherwise
   */
  async hasScheduledReminder(reservationId: string): Promise<boolean> {
    const jobId = `reminder-${reservationId}`;

    try {
      const job = await this.reminderQueue.getJob(jobId);

      if (!job) {
        return false;
      }

      const state = await job.getState();
      return state === 'waiting' || state === 'delayed';
    } catch (error) {
      this.logger.error(
        `Error checking reminder for reservation ${reservationId}`,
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
      this.reminderQueue.getWaitingCount(),
      this.reminderQueue.getActiveCount(),
      this.reminderQueue.getCompletedCount(),
      this.reminderQueue.getFailedCount(),
      this.reminderQueue.getDelayedCount(),
    ]);

    return { waiting, active, completed, failed, delayed };
  }

  /**
   * Get a pending reminder job for a reservation
   * Returns the job if it exists and is pending, null otherwise
   */
  async getPendingReminder(reservationId: string): Promise<Job<ReminderJobData> | null> {
    const jobId = `reminder-${reservationId}`;

    try {
      const job = await this.reminderQueue.getJob(jobId);

      if (!job) {
        return null;
      }

      const state = await job.getState();
      if (state === 'waiting' || state === 'delayed') {
        return job;
      }

      return null;
    } catch (error) {
      this.logger.error(
        `Error getting reminder for reservation ${reservationId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      return null;
    }
  }
}
