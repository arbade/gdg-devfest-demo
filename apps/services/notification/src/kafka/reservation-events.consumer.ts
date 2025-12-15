import { Injectable, OnModuleInit, Logger, Inject, forwardRef } from '@nestjs/common';
import { NotificationChannel } from '@prisma/client';
import { KafkaConsumerService, MessageHandler } from './kafka-consumer.service';
import {
  isReservationCreatedEvent,
  isReservationCancelledEvent,
  isReservationUpdatedEvent,
  ReservationCreatedEvent,
  ReservationCancelledEvent,
  ReservationUpdatedEvent,
} from './events';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailProcessor } from '../email/email.processor';
import { SmsProcessor } from '../sms/sms.processor';
import { ReminderQueueService } from '../reminder/reminder.queue';

/**
 * Consumer for reservation events from the reservation service
 * Triggers notification creation when reservations are created or cancelled
 */
@Injectable()
export class ReservationEventsConsumer implements OnModuleInit {
  private readonly logger = new Logger(ReservationEventsConsumer.name);

  constructor(
    private readonly kafkaConsumer: KafkaConsumerService,
    @Inject(forwardRef(() => NotificationsService))
    private readonly notificationsService: NotificationsService,
    @Inject(forwardRef(() => EmailProcessor))
    private readonly emailProcessor: EmailProcessor,
    @Inject(forwardRef(() => SmsProcessor))
    private readonly smsProcessor: SmsProcessor,
    @Inject(forwardRef(() => ReminderQueueService))
    private readonly reminderQueue: ReminderQueueService,
  ) {}

  onModuleInit() {
    // Register handlers for reservation events
    this.kafkaConsumer.registerHandler(
      KafkaConsumerService.CONSUMED_TOPICS.RESERVATION_CREATED,
      this.handleReservationCreated.bind(this) as MessageHandler,
    );

    this.kafkaConsumer.registerHandler(
      KafkaConsumerService.CONSUMED_TOPICS.RESERVATION_CANCELLED,
      this.handleReservationCancelled.bind(this) as MessageHandler,
    );

    // Story 6.1: Register handler for reservation updated events
    this.kafkaConsumer.registerHandler(
      KafkaConsumerService.CONSUMED_TOPICS.RESERVATION_UPDATED,
      this.handleReservationUpdated.bind(this) as MessageHandler,
    );

    this.logger.log('Registered handlers for reservation events');
  }

  /**
   * Handle ReservationCreated event
   * Creates confirmation notifications for the guest
   */
  private async handleReservationCreated(
    topic: string,
    partition: number,
    message: {
      key: string | null;
      value: unknown;
      headers: Record<string, string | undefined>;
      timestamp: string;
      offset: string;
    },
  ): Promise<void> {
    const correlationId = message.headers['correlation-id'] || 'unknown';

    if (!isReservationCreatedEvent(message.value)) {
      this.logger.warn(
        `Invalid ReservationCreated event structure [correlationId: ${correlationId}]`,
        { value: message.value },
      );
      return;
    }

    const event = message.value as ReservationCreatedEvent;
    const { payload } = event;

    this.logger.log(
      `Processing ReservationCreated event for reservation ${payload.reservationId} [correlationId: ${correlationId}]`,
    );

    try {
      await this.processReservationCreated(payload);

      this.logger.log(
        `Successfully processed ReservationCreated for ${payload.reservationId} [correlationId: ${correlationId}]`,
      );
    } catch (error) {
      this.logger.error(
        `Error processing ReservationCreated for ${payload.reservationId} [correlationId: ${correlationId}]`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      throw error; // Re-throw to trigger retry logic
    }
  }

  /**
   * Handle ReservationCancelled event
   * Creates cancellation notifications for the guest
   */
  private async handleReservationCancelled(
    topic: string,
    partition: number,
    message: {
      key: string | null;
      value: unknown;
      headers: Record<string, string | undefined>;
      timestamp: string;
      offset: string;
    },
  ): Promise<void> {
    const correlationId = message.headers['correlation-id'] || 'unknown';

    if (!isReservationCancelledEvent(message.value)) {
      this.logger.warn(
        `Invalid ReservationCancelled event structure [correlationId: ${correlationId}]`,
        { value: message.value },
      );
      return;
    }

    const event = message.value as ReservationCancelledEvent;
    const { payload } = event;

    this.logger.log(
      `Processing ReservationCancelled event for reservation ${payload.reservationId} [correlationId: ${correlationId}]`,
    );

    try {
      await this.processReservationCancelled(payload);

      this.logger.log(
        `Successfully processed ReservationCancelled for ${payload.reservationId} [correlationId: ${correlationId}]`,
      );
    } catch (error) {
      this.logger.error(
        `Error processing ReservationCancelled for ${payload.reservationId} [correlationId: ${correlationId}]`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      throw error; // Re-throw to trigger retry logic
    }
  }

  /**
   * Story 6.1: Handle ReservationUpdated event
   * Creates modification notifications for the guest
   */
  private async handleReservationUpdated(
    topic: string,
    partition: number,
    message: {
      key: string | null;
      value: unknown;
      headers: Record<string, string | undefined>;
      timestamp: string;
      offset: string;
    },
  ): Promise<void> {
    const correlationId = message.headers['correlation-id'] || 'unknown';

    if (!isReservationUpdatedEvent(message.value)) {
      this.logger.warn(
        `Invalid ReservationUpdated event structure [correlationId: ${correlationId}]`,
        { value: message.value },
      );
      return;
    }

    const event = message.value as ReservationUpdatedEvent;
    const { payload } = event;

    this.logger.log(
      `Processing ReservationUpdated event for reservation ${payload.reservationId} [correlationId: ${correlationId}]`,
    );

    try {
      await this.processReservationUpdated(payload);

      this.logger.log(
        `Successfully processed ReservationUpdated for ${payload.reservationId} [correlationId: ${correlationId}]`,
      );
    } catch (error) {
      this.logger.error(
        `Error processing ReservationUpdated for ${payload.reservationId} [correlationId: ${correlationId}]`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      throw error; // Re-throw to trigger retry logic
    }
  }

  /**
   * Process reservation created - creates confirmation notifications and sends emails
   * AC1: Email Sent on Reservation Created
   */
  private async processReservationCreated(
    payload: ReservationCreatedEvent['payload'],
  ): Promise<void> {
    // Use restaurantName if provided, otherwise fall back to restaurantId with warning
    const restaurantName = payload.restaurantName || payload.restaurantId;
    if (!payload.restaurantName) {
      this.logger.warn(
        `Restaurant name not provided in event for ${payload.reservationId}, using restaurantId as fallback`,
      );
    }

    this.logger.debug('Creating confirmation notifications', {
      reservationId: payload.reservationId,
      restaurantId: payload.restaurantId,
      restaurantName,
      confirmationCode: payload.confirmationCode,
    });

    const notifications = await this.notificationsService.createConfirmationNotifications(
      payload.reservationId,
      payload.userId,
      {
        name: payload.guestInfo.name,
        email: payload.guestInfo.email,
        phone: payload.guestInfo.phone,
      },
      {
        confirmationCode: payload.confirmationCode,
        restaurantName,
        restaurantAddress: payload.restaurantAddress,
        restaurantPhone: payload.restaurantPhone,
        slotStart: payload.slotStart,
        partySize: payload.partySize,
      },
    );

    this.logger.log(
      `Created ${notifications.length} confirmation notification(s) for reservation ${payload.reservationId}`,
    );

    // AC1: Send email and SMS notifications immediately after creation
    for (const notification of notifications) {
      try {
        if (notification.channel === NotificationChannel.EMAIL) {
          await this.emailProcessor.processEmailNotification(notification);
        } else if (notification.channel === NotificationChannel.SMS) {
          // AC1 (Story 5.3): Send SMS confirmation
          await this.smsProcessor.processSmsNotification(notification);
        }
      } catch (error) {
        // Error is logged in processor, continue with other notifications
        this.logger.warn(
          `Failed to process ${notification.channel} for notification ${notification.id}, will be retried`,
        );
      }
    }

    // Story 5.4: Schedule reminder 24 hours before reservation (AC1)
    await this.scheduleReminder(payload, restaurantName);
  }

  /**
   * Schedule a reminder for the reservation
   * AC1: Schedule reminder 24 hours before reservation time
   * AC6: Skip scheduling for reservations less than 24 hours away
   */
  private async scheduleReminder(
    payload: ReservationCreatedEvent['payload'],
    restaurantName: string,
  ): Promise<void> {
    try {
      const job = await this.reminderQueue.scheduleReminder({
        reservationId: payload.reservationId,
        userId: payload.userId,
        guestInfo: {
          name: payload.guestInfo.name,
          email: payload.guestInfo.email,
          phone: payload.guestInfo.phone,
        },
        reservationDetails: {
          restaurantName,
          restaurantAddress: payload.restaurantAddress,
          restaurantPhone: payload.restaurantPhone,
          slotStart: payload.slotStart,
          partySize: payload.partySize,
          confirmationCode: payload.confirmationCode,
        },
        scheduledAt: new Date().toISOString(),
      });

      if (job) {
        this.logger.log(
          `Scheduled reminder for reservation ${payload.reservationId} (job ${job.id})`,
        );
      } else {
        // AC6: Reservation is less than 24 hours away
        this.logger.debug(
          `Reminder not scheduled for reservation ${payload.reservationId} - reservation is less than 24 hours away`,
        );
      }
    } catch (error) {
      // Log error but don't fail the event processing
      this.logger.error(
        `Failed to schedule reminder for reservation ${payload.reservationId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
    }
  }

  /**
   * Story 6.1 AC3: Process reservation updated - creates modification notifications
   * Also handles reminder rescheduling if time changed (AC6)
   */
  private async processReservationUpdated(
    payload: ReservationUpdatedEvent['payload'],
  ): Promise<void> {
    // Use restaurantName if provided, otherwise fall back to restaurantId with warning
    const restaurantName = payload.restaurantName || payload.restaurantId;
    if (!payload.restaurantName) {
      this.logger.warn(
        `Restaurant name not provided in event for ${payload.reservationId}, using restaurantId as fallback`,
      );
    }

    this.logger.debug('Creating modification notifications', {
      reservationId: payload.reservationId,
      restaurantName,
      changes: payload.changes,
    });

    const notifications = await this.notificationsService.createModificationNotifications(
      payload.reservationId,
      payload.userId,
      {
        name: payload.guestInfo.name,
        email: payload.guestInfo.email,
        phone: payload.guestInfo.phone,
      },
      {
        restaurantName,
        confirmationCode: payload.confirmationCode,
        slotStart: payload.slotStart,
        partySize: payload.partySize,
        changes: payload.changes,
      },
    );

    this.logger.log(
      `Created ${notifications.length} modification notification(s) for reservation ${payload.reservationId}`,
    );

    // Send email and SMS notifications immediately after creation
    for (const notification of notifications) {
      try {
        if (notification.channel === NotificationChannel.EMAIL) {
          await this.emailProcessor.processEmailNotification(notification);
        } else if (notification.channel === NotificationChannel.SMS) {
          await this.smsProcessor.processSmsNotification(notification);
        }
      } catch (error) {
        // Error is logged in processor, continue with other notifications
        this.logger.warn(
          `Failed to process ${notification.channel} for notification ${notification.id}, will be retried`,
        );
      }
    }

    // Story 6.1 AC6: Reschedule reminder if slot time changed
    const slotChanged = payload.changes.some((c) => c.field === 'slotStart');
    if (slotChanged) {
      await this.rescheduleReminder(payload, restaurantName);
    }
  }

  /**
   * Story 6.1 AC6: Reschedule reminder when reservation time changes
   * Cancels old reminder and schedules new one for updated slot time
   */
  private async rescheduleReminder(
    payload: ReservationUpdatedEvent['payload'],
    restaurantName: string,
  ): Promise<void> {
    try {
      // First, cancel any existing reminder
      await this.cancelReminder(payload.reservationId);

      // Then, schedule a new reminder for the updated slot time
      const job = await this.reminderQueue.scheduleReminder({
        reservationId: payload.reservationId,
        userId: payload.userId,
        guestInfo: {
          name: payload.guestInfo.name,
          email: payload.guestInfo.email,
          phone: payload.guestInfo.phone,
        },
        reservationDetails: {
          restaurantName,
          slotStart: payload.slotStart,
          partySize: payload.partySize,
          confirmationCode: payload.confirmationCode,
        },
        scheduledAt: new Date().toISOString(),
      });

      if (job) {
        this.logger.log(
          `Rescheduled reminder for reservation ${payload.reservationId} (job ${job.id}) - new time: ${payload.slotStart}`,
        );
      } else {
        // Reservation is less than 24 hours away - no reminder needed
        this.logger.debug(
          `Reminder not rescheduled for reservation ${payload.reservationId} - updated time is less than 24 hours away`,
        );
      }
    } catch (error) {
      // Log error but don't fail the event processing
      this.logger.error(
        `Failed to reschedule reminder for reservation ${payload.reservationId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
    }
  }

  /**
   * Process reservation cancelled - creates cancellation notifications and sends emails
   */
  private async processReservationCancelled(
    payload: ReservationCancelledEvent['payload'],
  ): Promise<void> {
    // Use restaurantName if provided, otherwise fall back to restaurantId with warning
    const restaurantName = payload.restaurantName || payload.restaurantId;
    if (!payload.restaurantName) {
      this.logger.warn(
        `Restaurant name not provided in event for ${payload.reservationId}, using restaurantId as fallback`,
      );
    }

    this.logger.debug('Creating cancellation notifications', {
      reservationId: payload.reservationId,
      restaurantName,
      partySize: payload.partySize,
      cancelledAt: payload.cancelledAt,
      cancelReason: payload.cancelReason,
    });

    const notifications = await this.notificationsService.createCancellationNotifications(
      payload.reservationId,
      payload.userId,
      {
        name: payload.guestInfo.name,
        email: payload.guestInfo.email,
        phone: payload.guestInfo.phone,
      },
      {
        restaurantName,
        slotStart: payload.slotStart,
        cancelReason: payload.cancelReason,
      },
    );

    this.logger.log(
      `Created ${notifications.length} cancellation notification(s) for reservation ${payload.reservationId}`,
    );

    // Send email and SMS notifications immediately after creation
    for (const notification of notifications) {
      try {
        if (notification.channel === NotificationChannel.EMAIL) {
          await this.emailProcessor.processEmailNotification(notification);
        } else if (notification.channel === NotificationChannel.SMS) {
          // Story 5.3: Send SMS cancellation notification
          await this.smsProcessor.processSmsNotification(notification);
        }
      } catch (error) {
        // Error is logged in processor, continue with other notifications
        this.logger.warn(
          `Failed to process ${notification.channel} for notification ${notification.id}, will be retried`,
        );
      }
    }

    // Story 5.4: Cancel any pending reminder (AC5)
    await this.cancelReminder(payload.reservationId);
  }

  /**
   * Cancel a pending reminder for a reservation
   * AC5: Cancellation removes pending reminder job
   */
  private async cancelReminder(reservationId: string): Promise<void> {
    try {
      const cancelled = await this.reminderQueue.cancelReminder(reservationId);

      if (cancelled) {
        this.logger.log(
          `Cancelled pending reminder for reservation ${reservationId}`,
        );
      } else {
        this.logger.debug(
          `No pending reminder to cancel for reservation ${reservationId}`,
        );
      }
    } catch (error) {
      // Log error but don't fail the event processing
      this.logger.error(
        `Failed to cancel reminder for reservation ${reservationId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
    }
  }
}
