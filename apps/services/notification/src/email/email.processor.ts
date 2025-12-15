import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { Notification, NotificationChannel, NotificationStatus } from '@prisma/client';
import { EmailService } from './email.service';
import { TemplateService } from '../templates/template.service';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * Email content from notification
 */
interface NotificationContent {
  subject?: string;
  templateId?: string;
  variables: Record<string, unknown>;
}

/**
 * Email processor for handling email notification delivery
 * AC1: Email Sent on Reservation Created
 * AC5: Error Handling and Retry
 */
@Injectable()
export class EmailProcessor {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly templateService: TemplateService,
    @Inject(forwardRef(() => NotificationsService))
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Process a pending email notification
   * AC1: Sends email and updates status to SENT
   */
  async processEmailNotification(notification: Notification): Promise<void> {
    // Validate this is an email notification
    if (notification.channel !== NotificationChannel.EMAIL) {
      this.logger.warn(
        `Skipping non-email notification ${notification.id} (channel: ${notification.channel})`,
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
      `Processing email notification ${notification.id} to ${notification.recipient}`,
    );

    try {
      // Parse notification content
      const content = notification.content as unknown as NotificationContent;

      // Render email template
      // AC3: Handlebars templating
      const templateId = content.templateId || 'reservation-confirmation';
      let html: string;

      try {
        html = await this.templateService.render(templateId, {
          ...content.variables,
          reservationId: notification.reservationId,
        });
      } catch (templateError) {
        // Template errors are NOT retryable - the data/template won't magically fix itself
        const templateErrorMessage = templateError instanceof Error
          ? templateError.message
          : 'Template rendering failed';
        this.logger.error(
          `Template rendering failed for ${notification.id}: ${templateErrorMessage}`,
          templateError instanceof Error ? templateError.stack : undefined,
        );
        await this.handleSendFailure(notification, templateErrorMessage, { isRetryable: false });
        return;
      }

      // Send email via SendGrid
      // AC4: SendGrid Integration
      const response = await this.emailService.send({
        to: notification.recipient,
        subject: content.subject || 'Reservation Confirmation',
        html,
      });

      if (response.success) {
        // AC1: Update status to SENT and record sentAt
        await this.notificationsService.markAsSent(notification.id);

        // AC4: Record provider message ID for tracking
        if (response.messageId) {
          await this.notificationsService.updateProviderMessageId(
            notification.id,
            response.messageId,
          );
        }

        this.logger.log(
          `Email sent successfully: ${notification.id} (messageId: ${response.messageId})`,
        );
      } else {
        // Handle send failure
        await this.handleSendFailure(notification, response.error || 'Unknown error', response);
      }
    } catch (error) {
      // Handle unexpected errors (network issues, etc.) - these ARE retryable
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Unexpected error processing email ${notification.id}: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );

      await this.handleSendFailure(notification, errorMessage, { isRetryable: true });
    }
  }

  /**
   * Handle email send failure
   * AC5: Error Handling and Retry
   */
  private async handleSendFailure(
    notification: Notification,
    errorMessage: string,
    response: { isRateLimited?: boolean; isRetryable?: boolean },
  ): Promise<void> {
    this.logger.error(
      `Email send failed for ${notification.id}: ${errorMessage}`,
    );

    // AC5: Mark as FAILED with error message
    await this.notificationsService.markAsFailed(notification.id, errorMessage);

    // AC5: Schedule retry if retryable and under max retries
    if (response.isRetryable || response.isRateLimited) {
      const scheduled = await this.notificationsService.scheduleRetry(
        notification.id,
        errorMessage,
      );

      if (scheduled) {
        this.logger.log(`Retry scheduled for notification ${notification.id}`);
      } else {
        this.logger.warn(
          `Could not schedule retry for ${notification.id} - max retries exceeded`,
        );
      }
    }
  }

  /**
   * Process multiple pending email notifications
   * Used for batch processing
   */
  async processPendingEmails(notifications: Notification[]): Promise<{
    processed: number;
    succeeded: number;
    failed: number;
  }> {
    const emailNotifications = notifications.filter(
      (n) => n.channel === NotificationChannel.EMAIL,
    );

    let succeeded = 0;
    let failed = 0;

    for (const notification of emailNotifications) {
      try {
        await this.processEmailNotification(notification);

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
          `Error processing notification ${notification.id}:`,
          error,
        );
      }
    }

    return {
      processed: emailNotifications.length,
      succeeded,
      failed,
    };
  }
}
