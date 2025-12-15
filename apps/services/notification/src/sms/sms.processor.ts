import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { Notification, NotificationChannel, NotificationStatus, NotificationType } from '@prisma/client';
import { SmsService } from './sms.service';
import { NotificationsService } from '../notifications/notifications.service';
import { validatePhone, maskPhone } from './validators/phone.validator';
import {
  formatConfirmationSms,
  formatCancellationSms,
  formatReminderSms,
  formatModificationSms,
  ConfirmationSmsData,
  CancellationSmsData,
  ReminderSmsData,
  ModificationSmsData,
  isWithinSmsLimit,
} from './formatters/sms-message.formatter';

/**
 * SMS notification content structure
 */
interface SmsNotificationContent {
  variables: {
    guestName?: string;
    confirmationCode?: string;
    restaurantName?: string;
    slotStart?: string;
    partySize?: number;
    cancelReason?: string;
  };
}

/**
 * SMS processor for handling SMS notification delivery
 * AC1: SMS Sent on Reservation Created
 * AC4: Error Handling and Retry
 * AC5: Phone Number Validation
 */
@Injectable()
export class SmsProcessor {
  private readonly logger = new Logger(SmsProcessor.name);

  constructor(
    private readonly smsService: SmsService,
    @Inject(forwardRef(() => NotificationsService))
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Process a pending SMS notification
   * AC1: Sends SMS and updates status to SENT
   * AC5: Validates phone number before sending
   */
  async processSmsNotification(notification: Notification): Promise<void> {
    // Validate this is an SMS notification
    if (notification.channel !== NotificationChannel.SMS) {
      this.logger.warn(
        `Skipping non-SMS notification ${notification.id} (channel: ${notification.channel})`,
      );
      return;
    }

    // Skip if already sent or delivered
    if (
      notification.status === NotificationStatus.SENT ||
      notification.status === NotificationStatus.DELIVERED
    ) {
      this.logger.debug(
        `Skipping notification ${notification.id} - already ${notification.status}`,
      );
      return;
    }

    this.logger.log(
      `Processing SMS notification ${notification.id} to ${maskPhone(notification.recipient)}`,
    );

    try {
      // AC5: Validate phone number before sending
      const phoneValidation = validatePhone(notification.recipient);
      if (!phoneValidation.isValid) {
        // Non-retryable error - invalid phone format
        this.logger.warn(
          `Invalid phone format for notification ${notification.id}: ${phoneValidation.error}`,
        );
        await this.handleSendFailure(notification, `Invalid phone format: ${phoneValidation.error}`, {
          isRetryable: false,
        });
        return;
      }

      // Parse notification content
      const content = notification.content as unknown as SmsNotificationContent;

      // Format SMS message based on notification type
      let smsBody: string;
      try {
        smsBody = this.formatSmsBody(notification.type, content);
      } catch (formatError) {
        const errorMessage = formatError instanceof Error
          ? formatError.message
          : 'SMS formatting failed';
        this.logger.error(
          `SMS formatting failed for ${notification.id}: ${errorMessage}`,
        );
        await this.handleSendFailure(notification, errorMessage, { isRetryable: false });
        return;
      }

      // Verify message is within SMS limit
      if (!isWithinSmsLimit(smsBody)) {
        this.logger.error(
          `SMS message exceeds 160 characters for ${notification.id}: ${smsBody.length} chars`,
        );
        await this.handleSendFailure(notification, 'SMS message exceeds 160 character limit', {
          isRetryable: false,
        });
        return;
      }

      // Send SMS via Twilio
      // AC3: Twilio Integration
      const response = await this.smsService.send({
        to: phoneValidation.normalizedPhone!,
        body: smsBody,
      });

      if (response.success) {
        // AC1: Update status to SENT and record sentAt
        await this.notificationsService.markAsSent(notification.id);

        // AC3: Record provider message SID for tracking
        if (response.messageSid) {
          await this.notificationsService.updateProviderMessageId(
            notification.id,
            response.messageSid,
          );
        }

        this.logger.log(
          `SMS sent successfully: ${notification.id} (SID: ${response.messageSid})`,
        );
      } else {
        // Handle send failure
        await this.handleSendFailure(notification, response.error || 'Unknown error', response);
      }
    } catch (error) {
      // Handle unexpected errors (network issues, etc.) - these ARE retryable
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Unexpected error processing SMS ${notification.id}: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );

      await this.handleSendFailure(notification, errorMessage, { isRetryable: true });
    }
  }

  /**
   * Format SMS message body based on notification type
   */
  private formatSmsBody(
    type: NotificationType,
    content: SmsNotificationContent,
  ): string {
    const { variables } = content;

    switch (type) {
      case NotificationType.SMS_CONFIRMATION: {
        const missingFields: string[] = [];
        if (!variables.restaurantName) missingFields.push('restaurantName');
        if (!variables.slotStart) missingFields.push('slotStart');
        if (!variables.confirmationCode) missingFields.push('confirmationCode');
        if (missingFields.length > 0) {
          throw new Error(`Missing required fields for confirmation SMS: ${missingFields.join(', ')}`);
        }
        const confirmationData: ConfirmationSmsData = {
          restaurantName: variables.restaurantName!,
          date: variables.slotStart!,
          partySize: variables.partySize || 2,
          confirmationCode: variables.confirmationCode!,
        };
        return formatConfirmationSms(confirmationData);
      }

      case NotificationType.CANCELLATION: {
        const missingFields: string[] = [];
        if (!variables.restaurantName) missingFields.push('restaurantName');
        if (!variables.slotStart) missingFields.push('slotStart');
        if (missingFields.length > 0) {
          throw new Error(`Missing required fields for cancellation SMS: ${missingFields.join(', ')}`);
        }
        const cancellationData: CancellationSmsData = {
          restaurantName: variables.restaurantName!,
          date: variables.slotStart!,
          cancelReason: variables.cancelReason,
        };
        return formatCancellationSms(cancellationData);
      }

      case NotificationType.SMS_REMINDER: {
        const missingFields: string[] = [];
        if (!variables.restaurantName) missingFields.push('restaurantName');
        if (!variables.slotStart) missingFields.push('slotStart');
        if (!variables.confirmationCode) missingFields.push('confirmationCode');
        if (missingFields.length > 0) {
          throw new Error(`Missing required fields for reminder SMS: ${missingFields.join(', ')}`);
        }
        const reminderData: ReminderSmsData = {
          restaurantName: variables.restaurantName!,
          date: variables.slotStart!,
          confirmationCode: variables.confirmationCode!,
        };
        return formatReminderSms(reminderData);
      }

      // Story 6.1: Modification SMS
      case NotificationType.MODIFICATION: {
        const missingFields: string[] = [];
        if (!variables.restaurantName) missingFields.push('restaurantName');
        if (!variables.slotStart) missingFields.push('slotStart');
        if (!variables.confirmationCode) missingFields.push('confirmationCode');
        if (missingFields.length > 0) {
          throw new Error(`Missing required fields for modification SMS: ${missingFields.join(', ')}`);
        }
        const modificationData: ModificationSmsData = {
          restaurantName: variables.restaurantName!,
          date: variables.slotStart!,
          confirmationCode: variables.confirmationCode!,
        };
        return formatModificationSms(modificationData);
      }

      default:
        throw new Error(`Unsupported SMS notification type: ${type}`);
    }
  }

  /**
   * Handle SMS send failure
   * AC4: Error Handling and Retry
   */
  private async handleSendFailure(
    notification: Notification,
    errorMessage: string,
    response: { isRateLimited?: boolean; isRetryable?: boolean },
  ): Promise<void> {
    this.logger.error(
      `SMS send failed for ${notification.id}: ${errorMessage}`,
    );

    // AC4: Mark as FAILED with error message
    await this.notificationsService.markAsFailed(notification.id, errorMessage);

    // AC4: Schedule retry if retryable and under max retries
    // AC5: Does NOT retry for validation failures (isRetryable = false)
    if (response.isRetryable || response.isRateLimited) {
      const scheduled = await this.notificationsService.scheduleRetry(
        notification.id,
        errorMessage,
      );

      if (scheduled) {
        this.logger.log(`Retry scheduled for SMS notification ${notification.id}`);
      } else {
        this.logger.warn(
          `Could not schedule retry for ${notification.id} - max retries exceeded`,
        );
      }
    } else {
      // AC4: Non-retryable errors (invalid number, auth failure, etc.)
      this.logger.warn(
        `SMS notification ${notification.id} failed with non-retryable error - no retry scheduled`,
      );
    }
  }

  /**
   * Process multiple pending SMS notifications
   * Used for batch processing
   */
  async processPendingSms(notifications: Notification[]): Promise<{
    processed: number;
    succeeded: number;
    failed: number;
  }> {
    const smsNotifications = notifications.filter(
      (n) => n.channel === NotificationChannel.SMS,
    );

    let succeeded = 0;
    let failed = 0;

    for (const notification of smsNotifications) {
      try {
        await this.processSmsNotification(notification);

        // Re-fetch to check status
        const updated = await this.notificationsService.getNotification(
          notification.id,
        );
        if (
          updated.status === NotificationStatus.SENT ||
          updated.status === NotificationStatus.DELIVERED
        ) {
          succeeded++;
        } else {
          failed++;
        }
      } catch (error) {
        failed++;
        this.logger.error(
          `Error processing SMS notification ${notification.id}:`,
          error,
        );
      }
    }

    return {
      processed: smsNotifications.length,
      succeeded,
      failed,
    };
  }
}
