import { Injectable, Logger, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { NotificationsRepository } from './notifications.repository';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { createNotificationStatusChangedEvent } from '../kafka/events';
import { RetryQueueService } from '../queue/retry.queue';
import {
  UserPreferencesService,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '../preferences/user-preferences.service';
import {
  Notification,
  NotificationType,
  NotificationChannel,
  NotificationStatus,
  Prisma,
} from '@prisma/client';
import {
  NotificationType as SharedNotificationType,
  NotificationChannel as SharedNotificationChannel,
  NotificationStatus as SharedNotificationStatus,
  MAX_NOTIFICATION_RETRIES,
} from '@repo/shared-types';

/**
 * Input for creating a notification
 */
export interface CreateNotificationInput {
  userId?: string | null;
  reservationId: string;
  type: NotificationType;
  channel: NotificationChannel;
  recipient: string;
  content: {
    subject?: string;
    templateId?: string;
    variables: Record<string, unknown>;
  };
}

/**
 * Notification service - core business logic for notifications
 * Handles creation, status updates, and retry scheduling
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly repository: NotificationsRepository,
    private readonly kafkaProducer: KafkaProducerService,
    @Inject(forwardRef(() => RetryQueueService))
    private readonly retryQueue: RetryQueueService,
    private readonly userPreferencesService: UserPreferencesService,
  ) {}

  /**
   * Create a new notification
   * AC3: Notification entity with all required fields
   */
  async createNotification(
    input: CreateNotificationInput,
  ): Promise<Notification> {
    this.logger.log(
      `Creating ${input.type} notification for reservation ${input.reservationId}`,
    );

    const notification = await this.repository.create({
      userId: input.userId,
      reservationId: input.reservationId,
      type: input.type,
      channel: input.channel,
      recipient: input.recipient,
      content: input.content as Prisma.JsonValue,
    });

    this.logger.log(
      `Created notification ${notification.id} (${notification.type})`,
    );

    return notification;
  }

  /**
   * Create confirmation notifications for a reservation
   * Called when ReservationCreated event is received
   * Story 5.6: AC2 - Respects user notification preferences
   * Story 5.6: AC4 - Guest users always receive notifications
   */
  async createConfirmationNotifications(
    reservationId: string,
    userId: string | undefined,
    guestInfo: { name: string; email: string; phone?: string },
    reservationDetails: {
      confirmationCode: string;
      restaurantName?: string;
      restaurantAddress?: string; // AC2: Restaurant address
      restaurantPhone?: string; // AC2: Restaurant contact
      slotStart: string;
      partySize: number;
    },
  ): Promise<Notification[]> {
    const notifications: Notification[] = [];

    // Story 5.6: AC2/AC4 - Check user preferences (null = guest, bypass)
    const prefs = await this.userPreferencesService.getNotificationPreferences(userId);
    const emailEnabled = prefs === null ? true : prefs.email;
    const smsEnabled = prefs === null ? true : prefs.sms;

    // Create email confirmation if enabled
    if (emailEnabled) {
      const emailNotification = await this.createNotification({
        userId: userId || null,
        reservationId,
        type: NotificationType.EMAIL_CONFIRMATION,
        channel: NotificationChannel.EMAIL,
        recipient: guestInfo.email,
        content: {
          subject: `Reservation Confirmed - ${reservationDetails.confirmationCode}`,
          templateId: 'reservation-confirmation',
          variables: {
            guestName: guestInfo.name,
            confirmationCode: reservationDetails.confirmationCode,
            restaurantName: reservationDetails.restaurantName,
            restaurantAddress: reservationDetails.restaurantAddress, // AC2
            restaurantPhone: reservationDetails.restaurantPhone, // AC2
            slotStart: reservationDetails.slotStart,
            partySize: reservationDetails.partySize,
          },
        },
      });
      notifications.push(emailNotification);
    } else {
      this.logger.debug(
        `Skipping email confirmation for user ${userId} (disabled in preferences)`,
      );
    }

    // Create SMS confirmation if phone provided AND SMS enabled
    if (guestInfo.phone && smsEnabled) {
      const smsNotification = await this.createNotification({
        userId: userId || null,
        reservationId,
        type: NotificationType.SMS_CONFIRMATION,
        channel: NotificationChannel.SMS,
        recipient: guestInfo.phone,
        content: {
          templateId: 'reservation-confirmation-sms',
          variables: {
            confirmationCode: reservationDetails.confirmationCode,
            restaurantName: reservationDetails.restaurantName,
            slotStart: reservationDetails.slotStart,
          },
        },
      });
      notifications.push(smsNotification);
    } else if (guestInfo.phone && !smsEnabled) {
      this.logger.debug(
        `Skipping SMS confirmation for user ${userId} (disabled in preferences)`,
      );
    }

    return notifications;
  }

  /**
   * Create cancellation notifications for a reservation
   * Called when ReservationCancelled event is received
   * Story 5.6: AC2 - Respects user notification preferences
   * Story 5.6: AC4 - Guest users always receive notifications
   */
  async createCancellationNotifications(
    reservationId: string,
    userId: string | undefined,
    guestInfo: { name: string; email: string; phone?: string },
    cancellationDetails: {
      restaurantName?: string;
      slotStart: string;
      cancelReason?: string;
    },
  ): Promise<Notification[]> {
    const notifications: Notification[] = [];

    // Story 5.6: AC2/AC4 - Check user preferences (null = guest, bypass)
    const prefs = await this.userPreferencesService.getNotificationPreferences(userId);
    const emailEnabled = prefs === null ? true : prefs.email;
    const smsEnabled = prefs === null ? true : prefs.sms;

    // Create email cancellation notice if enabled
    if (emailEnabled) {
      const emailNotification = await this.createNotification({
        userId: userId || null,
        reservationId,
        type: NotificationType.CANCELLATION,
        channel: NotificationChannel.EMAIL,
        recipient: guestInfo.email,
        content: {
          subject: 'Reservation Cancelled',
          templateId: 'reservation-cancellation',
          variables: {
            guestName: guestInfo.name,
            restaurantName: cancellationDetails.restaurantName,
            slotStart: cancellationDetails.slotStart,
            cancelReason: cancellationDetails.cancelReason,
            // Required for URL generation in template service (Story 5.5)
            reservationId,
          },
        },
      });
      notifications.push(emailNotification);
    } else {
      this.logger.debug(
        `Skipping email cancellation for user ${userId} (disabled in preferences)`,
      );
    }

    // Create SMS cancellation notice if phone provided AND SMS enabled
    if (guestInfo.phone && smsEnabled) {
      const smsNotification = await this.createNotification({
        userId: userId || null,
        reservationId,
        type: NotificationType.CANCELLATION,
        channel: NotificationChannel.SMS,
        recipient: guestInfo.phone,
        content: {
          templateId: 'reservation-cancellation-sms',
          variables: {
            restaurantName: cancellationDetails.restaurantName,
            slotStart: cancellationDetails.slotStart,
          },
        },
      });
      notifications.push(smsNotification);
    } else if (guestInfo.phone && !smsEnabled) {
      this.logger.debug(
        `Skipping SMS cancellation for user ${userId} (disabled in preferences)`,
      );
    }

    return notifications;
  }

  /**
   * Create modification notifications for a reservation
   * Story 6.1 AC3: Called when ReservationUpdated event is received
   * Sends email showing old vs new details
   */
  async createModificationNotifications(
    reservationId: string,
    userId: string | undefined,
    guestInfo: { name: string; email: string; phone?: string },
    modificationDetails: {
      restaurantName?: string;
      confirmationCode: string;
      slotStart: string;
      partySize: number;
      changes: { field: string; oldValue: unknown; newValue: unknown }[];
    },
  ): Promise<Notification[]> {
    const notifications: Notification[] = [];

    // Story 5.6: AC2/AC4 - Check user preferences (null = guest, bypass)
    const prefs = await this.userPreferencesService.getNotificationPreferences(userId);
    const emailEnabled = prefs === null ? true : prefs.email;
    const smsEnabled = prefs === null ? true : prefs.sms;

    // Create email modification notice if enabled
    if (emailEnabled) {
      const emailNotification = await this.createNotification({
        userId: userId || null,
        reservationId,
        type: NotificationType.MODIFICATION,
        channel: NotificationChannel.EMAIL,
        recipient: guestInfo.email,
        content: {
          subject: `Reservation Updated - ${modificationDetails.confirmationCode}`,
          templateId: 'reservation-modification',
          variables: {
            guestName: guestInfo.name,
            confirmationCode: modificationDetails.confirmationCode,
            restaurantName: modificationDetails.restaurantName,
            slotStart: modificationDetails.slotStart,
            partySize: modificationDetails.partySize,
            changes: modificationDetails.changes,
            reservationId,
          },
        },
      });
      notifications.push(emailNotification);
    } else {
      this.logger.debug(
        `Skipping email modification for user ${userId} (disabled in preferences)`,
      );
    }

    // Create SMS modification notice if phone provided AND SMS enabled
    if (guestInfo.phone && smsEnabled) {
      const smsNotification = await this.createNotification({
        userId: userId || null,
        reservationId,
        type: NotificationType.MODIFICATION,
        channel: NotificationChannel.SMS,
        recipient: guestInfo.phone,
        content: {
          templateId: 'reservation-modification-sms',
          variables: {
            confirmationCode: modificationDetails.confirmationCode,
            restaurantName: modificationDetails.restaurantName,
            slotStart: modificationDetails.slotStart,
          },
        },
      });
      notifications.push(smsNotification);
    } else if (guestInfo.phone && !smsEnabled) {
      this.logger.debug(
        `Skipping SMS modification for user ${userId} (disabled in preferences)`,
      );
    }

    this.logger.log(
      `Created ${notifications.length} modification notification(s) for reservation ${reservationId}`,
    );

    return notifications;
  }

  /**
   * Create reminder notifications for a reservation
   * AC2: Called when reminder job executes (24 hours before reservation)
   * Story 5.4: Reservation Reminder
   * Story 5.6: AC2 - Respects user notification preferences
   * Story 5.6: AC4 - Guest users always receive notifications
   */
  async createReminderNotifications(
    reservationId: string,
    userId: string | undefined,
    guestInfo: { name: string; email: string; phone?: string },
    reservationDetails: {
      restaurantName: string;
      restaurantAddress?: string;
      restaurantPhone?: string;
      slotStart: string;
      partySize: number;
      confirmationCode: string;
    },
  ): Promise<Notification[]> {
    const notifications: Notification[] = [];

    // Story 5.6: AC2/AC4 - Check user preferences (null = guest, bypass)
    const prefs = await this.userPreferencesService.getNotificationPreferences(userId);
    const emailEnabled = prefs === null ? true : prefs.email;
    const smsEnabled = prefs === null ? true : prefs.sms;

    // AC3: Create email reminder if enabled
    if (emailEnabled) {
      const emailNotification = await this.createNotification({
        userId: userId || null,
        reservationId,
        type: NotificationType.EMAIL_REMINDER,
        channel: NotificationChannel.EMAIL,
        recipient: guestInfo.email,
        content: {
          subject: `Reminder: Your reservation tomorrow at ${reservationDetails.restaurantName}`,
          templateId: 'reservation-reminder',
          variables: {
            guestName: guestInfo.name,
            confirmationCode: reservationDetails.confirmationCode,
            restaurantName: reservationDetails.restaurantName,
            restaurantAddress: reservationDetails.restaurantAddress,
            restaurantPhone: reservationDetails.restaurantPhone,
            slotStart: reservationDetails.slotStart,
            partySize: reservationDetails.partySize,
            // Required for URL generation in template service
            reservationId,
          },
        },
      });
      notifications.push(emailNotification);
    } else {
      this.logger.debug(
        `Skipping email reminder for user ${userId} (disabled in preferences)`,
      );
    }

    // AC4: Create SMS reminder if phone provided AND SMS enabled
    if (guestInfo.phone && smsEnabled) {
      const smsNotification = await this.createNotification({
        userId: userId || null,
        reservationId,
        type: NotificationType.SMS_REMINDER,
        channel: NotificationChannel.SMS,
        recipient: guestInfo.phone,
        content: {
          templateId: 'reservation-reminder-sms',
          variables: {
            confirmationCode: reservationDetails.confirmationCode,
            restaurantName: reservationDetails.restaurantName,
            slotStart: reservationDetails.slotStart,
            partySize: reservationDetails.partySize,
          },
        },
      });
      notifications.push(smsNotification);
    } else if (guestInfo.phone && !smsEnabled) {
      this.logger.debug(
        `Skipping SMS reminder for user ${userId} (disabled in preferences)`,
      );
    }

    this.logger.log(
      `Created ${notifications.length} reminder notification(s) for reservation ${reservationId}`,
    );

    return notifications;
  }

  /**
   * Get a notification by ID
   */
  async getNotification(id: string): Promise<Notification> {
    const notification = await this.repository.findById(id);

    if (!notification) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'NOTIFICATION_NOT_FOUND',
        message: `Notification with ID ${id} not found`,
      });
    }

    return notification;
  }

  /**
   * Get notifications for a reservation
   */
  async getNotificationsForReservation(
    reservationId: string,
  ): Promise<Notification[]> {
    return this.repository.findByReservationId(reservationId);
  }

  /**
   * Update notification status
   * AC5: Delivery status tracking
   */
  async updateStatus(
    id: string,
    newStatus: NotificationStatus,
    errorMessage?: string,
  ): Promise<Notification> {
    const notification = await this.getNotification(id);
    const previousStatus = notification.status;

    // No change needed
    if (previousStatus === newStatus) {
      return notification;
    }

    this.logger.log(
      `Updating notification ${id} status: ${previousStatus} → ${newStatus}`,
    );

    const updated = await this.repository.updateStatus(id, newStatus, errorMessage);

    // Publish status change event
    await this.publishStatusChangedEvent(
      updated,
      previousStatus as unknown as SharedNotificationStatus,
    );

    return updated;
  }

  /**
   * Mark notification as sent
   * Called when provider accepts the message
   */
  async markAsSent(id: string): Promise<Notification> {
    return this.updateStatus(id, NotificationStatus.SENT);
  }

  /**
   * Mark notification as delivered
   * Called when delivery is confirmed (webhook)
   */
  async markAsDelivered(id: string): Promise<Notification> {
    return this.updateStatus(id, NotificationStatus.DELIVERED);
  }

  /**
   * Mark notification as failed
   * AC4: Records error message
   */
  async markAsFailed(id: string, errorMessage: string): Promise<Notification> {
    const notification = await this.getNotification(id);

    // Increment retry count
    await this.repository.incrementRetryCount(id);

    // Check if max retries exceeded
    if (notification.retryCount + 1 >= MAX_NOTIFICATION_RETRIES) {
      this.logger.warn(
        `Notification ${id} exceeded max retries (${MAX_NOTIFICATION_RETRIES})`,
      );
    }

    return this.updateStatus(id, NotificationStatus.FAILED, errorMessage);
  }

  /**
   * Mark notification as bounced
   * Called for permanent delivery failures
   */
  async markAsBounced(id: string, errorMessage: string): Promise<Notification> {
    return this.updateStatus(id, NotificationStatus.BOUNCED, errorMessage);
  }

  /**
   * Update provider message ID
   * AC4: Records the provider message ID for tracking
   */
  async updateProviderMessageId(id: string, providerMessageId: string): Promise<Notification> {
    this.logger.log(`Updating provider message ID for ${id}: ${providerMessageId}`);
    return this.repository.updateProviderMessageId(id, providerMessageId);
  }

  /**
   * Find notification by provider message ID
   * Used for webhook processing
   */
  async findByProviderMessageId(providerMessageId: string): Promise<Notification | null> {
    return this.repository.findByProviderMessageId(providerMessageId);
  }

  /**
   * Schedule a notification for retry
   * AC4: Retry mechanism with exponential backoff (1min, 5min, 30min)
   */
  async scheduleRetry(id: string, errorMessage?: string): Promise<boolean> {
    const notification = await this.getNotification(id);

    if (notification.retryCount >= MAX_NOTIFICATION_RETRIES) {
      this.logger.warn(
        `Cannot schedule retry for ${id} - max retries (${MAX_NOTIFICATION_RETRIES}) exceeded`,
      );
      return false;
    }

    this.logger.log(
      `Scheduling retry for notification ${id} (attempt ${notification.retryCount + 1})`,
    );

    const job = await this.retryQueue.scheduleRetry(
      id,
      notification.retryCount,
      errorMessage,
    );

    return job !== null;
  }

  /**
   * Get notifications eligible for retry
   * AC4: Find failed notifications under max retry count
   */
  async getPendingRetries(): Promise<Notification[]> {
    return this.repository.findPendingRetries(MAX_NOTIFICATION_RETRIES);
  }

  /**
   * Publish notification status changed event
   * AC5: Emits notifications.notification.status-changed event
   */
  private async publishStatusChangedEvent(
    notification: Notification,
    previousStatus: SharedNotificationStatus,
  ): Promise<void> {
    const event = createNotificationStatusChangedEvent({
      notificationId: notification.id,
      reservationId: notification.reservationId,
      type: notification.type as unknown as SharedNotificationType,
      channel: notification.channel as unknown as SharedNotificationChannel,
      previousStatus,
      newStatus: notification.status as unknown as SharedNotificationStatus,
      errorMessage: notification.errorMessage || undefined,
    });

    await this.kafkaProducer.publishNotificationStatusChanged(event);

    this.logger.debug(
      `Published status change event for notification ${notification.id}`,
    );
  }
}
