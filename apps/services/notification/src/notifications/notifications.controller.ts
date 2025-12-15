import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import {
  UpdateStatusWebhookDto,
  UpdateNotificationStatusDto,
  NotificationResponseDto,
  UnsubscribeWebhookDto,
} from './dto';
import { UserPreferencesService } from '../preferences/user-preferences.service';
import { Notification, NotificationStatus } from '@prisma/client';

/**
 * Notifications controller
 * Provides endpoints for notification status webhooks and querying
 */
@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  private readonly logger = new Logger(NotificationsController.name);
  private readonly authServiceUrl: string;

  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly userPreferencesService: UserPreferencesService,
    private readonly configService: ConfigService,
  ) {
    this.authServiceUrl = this.configService.get<string>(
      'auth.serviceUrl',
      'http://localhost:3001',
    );
  }

  /**
   * Get notification by ID
   */
  @Get(':id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get notification by ID' })
  @ApiParam({ name: 'id', description: 'Notification UUID' })
  @ApiResponse({ status: 200, description: 'Notification found', type: NotificationResponseDto })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  async getNotification(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<NotificationResponseDto> {
    const notification = await this.notificationsService.getNotification(id);
    return this.mapToResponseDto(notification);
  }

  /**
   * Get notifications for a reservation
   */
  @Get('reservation/:reservationId')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all notifications for a reservation' })
  @ApiParam({ name: 'reservationId', description: 'Reservation UUID' })
  @ApiResponse({
    status: 200,
    description: 'List of notifications',
    type: [NotificationResponseDto],
  })
  async getNotificationsForReservation(
    @Param('reservationId', ParseUUIDPipe) reservationId: string,
  ): Promise<NotificationResponseDto[]> {
    const notifications =
      await this.notificationsService.getNotificationsForReservation(
        reservationId,
      );
    return notifications.map((n) => this.mapToResponseDto(n));
  }

  /**
   * Update notification status (internal use)
   */
  @Patch(':id/status')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update notification status' })
  @ApiParam({ name: 'id', description: 'Notification UUID' })
  @ApiResponse({ status: 200, description: 'Status updated', type: NotificationResponseDto })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateNotificationStatusDto,
  ): Promise<NotificationResponseDto> {
    const notification = await this.notificationsService.updateStatus(
      id,
      dto.status,
      dto.errorMessage,
    );
    return this.mapToResponseDto(notification);
  }

  /**
   * Webhook endpoint for email provider status updates (SendGrid)
   * AC5: Delivery status tracking via webhook
   */
  @Post('webhooks/email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Email provider webhook for status updates' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async emailWebhook(@Body() dto: UpdateStatusWebhookDto): Promise<{ received: boolean }> {
    this.logger.log(`Received email webhook: ${dto.messageId} -> ${dto.status}`);

    try {
      // TODO: Look up notification by provider message ID
      // For now, just log the webhook
      this.logger.debug('Email webhook payload', {
        messageId: dto.messageId,
        status: dto.status,
        errorMessage: dto.errorMessage,
        errorCode: dto.errorCode,
        timestamp: dto.timestamp,
      });

      return { received: true };
    } catch (error) {
      this.logger.error(
        `Error processing email webhook for ${dto.messageId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      // Return success anyway to prevent webhook retries
      return { received: true };
    }
  }

  /**
   * Webhook endpoint for SMS provider status updates (Twilio)
   * AC5: Delivery status tracking via webhook
   */
  @Post('webhooks/sms')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'SMS provider webhook for status updates' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async smsWebhook(@Body() dto: UpdateStatusWebhookDto): Promise<{ received: boolean }> {
    this.logger.log(`Received SMS webhook: ${dto.messageId} -> ${dto.status}`);

    try {
      // TODO: Look up notification by provider message ID
      // For now, just log the webhook
      this.logger.debug('SMS webhook payload', {
        messageId: dto.messageId,
        status: dto.status,
        errorMessage: dto.errorMessage,
        errorCode: dto.errorCode,
        timestamp: dto.timestamp,
      });

      return { received: true };
    } catch (error) {
      this.logger.error(
        `Error processing SMS webhook for ${dto.messageId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      // Return success anyway to prevent webhook retries
      return { received: true };
    }
  }

  /**
   * Webhook endpoint for unsubscribe events from email provider
   * Story 5.6: AC5 - Global Unsubscribe Respected
   *
   * When a user clicks unsubscribe in an email, the email provider
   * (SendGrid, etc.) sends a webhook to this endpoint.
   * We then call the Auth Service to update the user's preferences.
   *
   * Security: Rate limited to 5 requests per minute per IP to prevent abuse.
   * In production, webhook signature verification should be enabled.
   */
  @Post('webhooks/unsubscribe')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // H1: Rate limit to prevent abuse
  @ApiOperation({ summary: 'Unsubscribe webhook for email opt-out' })
  @ApiResponse({ status: 200, description: 'Unsubscribe processed' })
  @ApiResponse({ status: 400, description: 'Invalid request' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  async unsubscribeWebhook(
    @Body() dto: UnsubscribeWebhookDto,
  ): Promise<{ received: boolean; updated: boolean }> {
    this.logger.log(`Received unsubscribe webhook for user ${dto.userId}`);

    try {
      // TODO: Verify webhook signature in production
      // SendGrid: https://docs.sendgrid.com/for-developers/tracking-events/getting-started-event-webhook-security-features
      // For now, log the signature if provided for debugging
      if (dto.signature) {
        this.logger.debug(`Webhook signature provided: ${dto.signature.substring(0, 20)}...`);
      } else {
        this.logger.warn('Unsubscribe webhook received without signature - signature verification should be enabled in production');
      }

      // H2: Use ConfigService instead of process.env
      // Call Auth Service internal endpoint to update user preferences
      // Note: Using internal service-to-service endpoint that accepts userId
      const url = `${this.authServiceUrl}/api/internal/users/${dto.userId}/preferences`;

      const response = await fetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          // TODO: Add service-to-service auth token in production
          'X-Service-Name': 'notification-service',
        },
        body: JSON.stringify({
          notifications: {
            email: false,
          },
        }),
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        this.logger.warn(
          `Failed to update preferences for user ${dto.userId}: ${response.status}`,
        );
        return { received: true, updated: false };
      }

      // Invalidate the cached preferences
      await this.userPreferencesService.invalidateCache(dto.userId);

      this.logger.log(
        `Successfully disabled email notifications for user ${dto.userId}`,
      );

      return { received: true, updated: true };
    } catch (error) {
      this.logger.error(
        `Error processing unsubscribe webhook for ${dto.userId}`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      // Return success to prevent webhook retries
      return { received: true, updated: false };
    }
  }

  /**
   * Map notification entity to response DTO
   */
  private mapToResponseDto(notification: Notification): NotificationResponseDto {
    return {
      id: notification.id,
      userId: notification.userId,
      reservationId: notification.reservationId,
      type: notification.type,
      channel: notification.channel,
      status: notification.status,
      recipient: notification.recipient,
      sentAt: notification.sentAt?.toISOString() ?? null,
      deliveredAt: notification.deliveredAt?.toISOString() ?? null,
      errorMessage: notification.errorMessage,
      retryCount: notification.retryCount,
      createdAt: notification.createdAt.toISOString(),
      updatedAt: notification.updatedAt.toISOString(),
    };
  }
}
