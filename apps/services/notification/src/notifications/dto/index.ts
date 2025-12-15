import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  NotificationType,
  NotificationChannel,
  NotificationStatus,
} from '@prisma/client';

/**
 * DTO for webhook status updates from providers
 */
export class UpdateStatusWebhookDto {
  @ApiProperty({ description: 'External message ID from provider' })
  @IsString()
  messageId!: string;

  @ApiProperty({
    description: 'New delivery status',
    enum: ['sent', 'delivered', 'failed', 'bounced'],
  })
  @IsString()
  status!: 'sent' | 'delivered' | 'failed' | 'bounced';

  @ApiPropertyOptional({ description: 'Error message if failed' })
  @IsOptional()
  @IsString()
  errorMessage?: string;

  @ApiPropertyOptional({ description: 'Provider-specific error code' })
  @IsOptional()
  @IsString()
  errorCode?: string;

  @ApiPropertyOptional({ description: 'Timestamp of the status change' })
  @IsOptional()
  @IsString()
  timestamp?: string;

  @ApiPropertyOptional({ description: 'Recipient address (email or phone) from provider' })
  @IsOptional()
  @IsString()
  recipient?: string;
}

/**
 * DTO for notification status update
 */
export class UpdateNotificationStatusDto {
  @ApiProperty({ description: 'New notification status', enum: NotificationStatus })
  @IsEnum(NotificationStatus)
  status!: NotificationStatus;

  @ApiPropertyOptional({ description: 'Error message if failed' })
  @IsOptional()
  @IsString()
  errorMessage?: string;
}

/**
 * DTO for notification query parameters
 */
export class NotificationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by reservation ID' })
  @IsOptional()
  @IsUUID()
  reservationId?: string;

  @ApiPropertyOptional({ description: 'Filter by user ID' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ description: 'Filter by notification type', enum: NotificationType })
  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;

  @ApiPropertyOptional({ description: 'Filter by channel', enum: NotificationChannel })
  @IsOptional()
  @IsEnum(NotificationChannel)
  channel?: NotificationChannel;

  @ApiPropertyOptional({ description: 'Filter by status', enum: NotificationStatus })
  @IsOptional()
  @IsEnum(NotificationStatus)
  status?: NotificationStatus;
}

/**
 * DTO for unsubscribe webhook from email provider
 * Story 5.6: AC5 - Global Unsubscribe Respected
 */
export class UnsubscribeWebhookDto {
  @ApiProperty({ description: 'User ID to unsubscribe' })
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({ description: 'Email address being unsubscribed' })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({ description: 'Timestamp of unsubscribe event' })
  @IsOptional()
  @IsString()
  timestamp?: string;

  @ApiPropertyOptional({ description: 'Reason for unsubscribe (if provided)' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ description: 'Webhook signature for verification' })
  @IsOptional()
  @IsString()
  signature?: string;
}

/**
 * Response DTO for notification
 */
export class NotificationResponseDto {
  @ApiProperty({ description: 'Notification ID' })
  id!: string;

  @ApiPropertyOptional({ description: 'User ID (null for guest bookings)' })
  userId?: string | null;

  @ApiProperty({ description: 'Reservation ID' })
  reservationId!: string;

  @ApiProperty({ description: 'Notification type', enum: NotificationType })
  type!: NotificationType;

  @ApiProperty({ description: 'Delivery channel', enum: NotificationChannel })
  channel!: NotificationChannel;

  @ApiProperty({ description: 'Current status', enum: NotificationStatus })
  status!: NotificationStatus;

  @ApiProperty({ description: 'Recipient address (email or phone)' })
  recipient!: string;

  @ApiPropertyOptional({ description: 'Timestamp when sent' })
  sentAt?: string | null;

  @ApiPropertyOptional({ description: 'Timestamp when delivered' })
  deliveredAt?: string | null;

  @ApiPropertyOptional({ description: 'Error message if failed' })
  errorMessage?: string | null;

  @ApiProperty({ description: 'Number of retry attempts' })
  retryCount!: number;

  @ApiProperty({ description: 'Creation timestamp' })
  createdAt!: string;

  @ApiProperty({ description: 'Last update timestamp' })
  updatedAt!: string;
}
