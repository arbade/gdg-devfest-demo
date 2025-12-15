import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  Notification,
  NotificationType,
  NotificationChannel,
  NotificationStatus,
  Prisma,
} from '@prisma/client';

/**
 * Filter options for querying notifications
 */
export interface NotificationFilters {
  userId?: string;
  reservationId?: string;
  type?: NotificationType;
  channel?: NotificationChannel;
  status?: NotificationStatus;
  fromDate?: Date;
  toDate?: Date;
}

/**
 * Create notification input
 */
export interface CreateNotificationInput {
  userId?: string | null;
  reservationId: string;
  type: NotificationType;
  channel: NotificationChannel;
  recipient: string;
  content: Prisma.JsonValue;
}

/**
 * Update notification input
 */
export interface UpdateNotificationInput {
  status?: NotificationStatus;
  sentAt?: Date;
  deliveredAt?: Date;
  errorMessage?: string;
  retryCount?: number;
}

/**
 * Repository for notification database operations
 * Provides CRUD operations with proper typing and error handling
 */
@Injectable()
export class NotificationsRepository {
  private readonly logger = new Logger(NotificationsRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new notification
   * @param data Notification data
   * @returns Created notification
   */
  async create(data: CreateNotificationInput): Promise<Notification> {
    this.logger.debug(`Creating notification for reservation ${data.reservationId}`);

    return this.prisma.notification.create({
      data: {
        userId: data.userId,
        reservationId: data.reservationId,
        type: data.type,
        channel: data.channel,
        recipient: data.recipient,
        content: data.content as object,
        status: NotificationStatus.PENDING,
        retryCount: 0,
      },
    });
  }

  /**
   * Find notification by ID
   * @param id Notification UUID
   * @returns Notification or null
   */
  async findById(id: string): Promise<Notification | null> {
    return this.prisma.notification.findUnique({
      where: { id },
    });
  }

  /**
   * Find notifications with filters
   * @param filters Query filters
   * @param page Page number (1-indexed)
   * @param limit Items per page
   * @returns Notifications and total count
   */
  async findMany(
    filters: NotificationFilters,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: Notification[]; total: number }> {
    const skip = (page - 1) * limit;
    const where = this.buildWhereClause(filters);

    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return { data, total };
  }

  /**
   * Find notifications for a reservation
   * @param reservationId Reservation UUID
   * @returns Notifications for the reservation
   */
  async findByReservationId(reservationId: string): Promise<Notification[]> {
    return this.prisma.notification.findMany({
      where: { reservationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Find notifications for a user
   * @param userId User UUID
   * @param limit Max notifications to return
   * @returns User's notifications
   */
  async findByUserId(userId: string, limit: number = 50): Promise<Notification[]> {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /**
   * Find pending notifications for retry processing
   * @param maxRetryCount Maximum retry count to include
   * @param limit Max notifications to return
   * @returns Failed notifications eligible for retry
   */
  async findPendingRetries(
    maxRetryCount: number = 3,
    limit: number = 100,
  ): Promise<Notification[]> {
    return this.prisma.notification.findMany({
      where: {
        status: NotificationStatus.FAILED,
        retryCount: { lt: maxRetryCount },
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
  }

  /**
   * Update a notification
   * @param id Notification UUID
   * @param data Update data
   * @returns Updated notification
   */
  async update(id: string, data: UpdateNotificationInput): Promise<Notification> {
    this.logger.debug(`Updating notification ${id}`, { data });

    return this.prisma.notification.update({
      where: { id },
      data,
    });
  }

  /**
   * Update notification status
   * @param id Notification UUID
   * @param status New status
   * @param errorMessage Optional error message (for FAILED status)
   * @returns Updated notification
   */
  async updateStatus(
    id: string,
    status: NotificationStatus,
    errorMessage?: string,
  ): Promise<Notification> {
    const updateData: UpdateNotificationInput = { status };

    if (status === NotificationStatus.SENT) {
      updateData.sentAt = new Date();
    } else if (status === NotificationStatus.DELIVERED) {
      updateData.deliveredAt = new Date();
    } else if (status === NotificationStatus.FAILED && errorMessage) {
      updateData.errorMessage = errorMessage;
    }

    return this.update(id, updateData);
  }

  /**
   * Increment retry count for a notification
   * @param id Notification UUID
   * @returns Updated notification
   */
  async incrementRetryCount(id: string): Promise<Notification> {
    return this.prisma.notification.update({
      where: { id },
      data: {
        retryCount: { increment: 1 },
      },
    });
  }

  /**
   * Update provider message ID for a notification
   * AC4: Records the provider message ID for tracking
   * @param id Notification UUID
   * @param providerMessageId SendGrid/Twilio message ID
   * @returns Updated notification
   */
  async updateProviderMessageId(
    id: string,
    providerMessageId: string,
  ): Promise<Notification> {
    this.logger.debug(`Updating provider message ID for ${id}: ${providerMessageId}`);

    return this.prisma.notification.update({
      where: { id },
      data: { providerMessageId },
    });
  }

  /**
   * Find notification by provider message ID
   * Used for webhook processing
   * @param providerMessageId SendGrid/Twilio message ID
   * @returns Notification or null
   */
  async findByProviderMessageId(providerMessageId: string): Promise<Notification | null> {
    return this.prisma.notification.findFirst({
      where: { providerMessageId },
    });
  }

  /**
   * Delete a notification
   * @param id Notification UUID
   * @returns Deleted notification
   */
  async delete(id: string): Promise<Notification> {
    return this.prisma.notification.delete({
      where: { id },
    });
  }

  /**
   * Get notification statistics for a reservation
   * @param reservationId Reservation UUID
   * @returns Count by status
   */
  async getStatsByReservation(
    reservationId: string,
  ): Promise<Record<NotificationStatus, number>> {
    const results = await this.prisma.notification.groupBy({
      by: ['status'],
      where: { reservationId },
      _count: { status: true },
    });

    // Initialize all statuses to 0
    const stats: Record<NotificationStatus, number> = {
      [NotificationStatus.PENDING]: 0,
      [NotificationStatus.SENT]: 0,
      [NotificationStatus.DELIVERED]: 0,
      [NotificationStatus.FAILED]: 0,
      [NotificationStatus.BOUNCED]: 0,
    };

    // Fill in actual counts
    for (const result of results) {
      stats[result.status] = result._count.status;
    }

    return stats;
  }

  /**
   * Build Prisma where clause from filters
   */
  private buildWhereClause(filters: NotificationFilters): Prisma.NotificationWhereInput {
    const where: Prisma.NotificationWhereInput = {};

    if (filters.userId) {
      where.userId = filters.userId;
    }

    if (filters.reservationId) {
      where.reservationId = filters.reservationId;
    }

    if (filters.type) {
      where.type = filters.type;
    }

    if (filters.channel) {
      where.channel = filters.channel;
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.fromDate || filters.toDate) {
      where.createdAt = {};
      if (filters.fromDate) {
        where.createdAt.gte = filters.fromDate;
      }
      if (filters.toDate) {
        where.createdAt.lte = filters.toDate;
      }
    }

    return where;
  }
}
