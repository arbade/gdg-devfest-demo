import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWaitlistEntryDto, UpdateWaitlistEntryDto, WaitlistEntryDto, WaitlistStatus } from './dto';
import { KafkaService } from '../kafka/kafka.service';
import { ReservationWebSocketGateway } from '../websocket/websocket.gateway';
import {
  createWaitlistEntryAddedEvent,
  createWaitlistEntryUpdatedEvent,
  createWaitlistEntryRemovedEvent,
  createWaitlistEntrySeatedEvent,
  createWaitlistSmsNotificationEvent,
} from '../kafka/events/waitlist-events';

@Injectable()
export class WaitlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kafka: KafkaService,
    private readonly webSocketGateway: ReservationWebSocketGateway,
  ) {}

  /**
   * Notify WebSocket service for real-time dashboard updates
   */
  private async notifyWebSocketService(event: string, data: any): Promise<void> {
    try {
      // Emit event to WebSocket gateway
      this.webSocketGateway.server?.emit(event, data);
    } catch (error) {
      // Log but don't fail the operation - WebSocket notifications are not critical
      console.error(`Failed to emit WebSocket event ${event}:`, error);
    }
  }

  /**
   * Add a guest to the waitlist
   */
  async addToWaitlist(
    restaurantId: string,
    dto: CreateWaitlistEntryDto,
    staffId?: string,
  ): Promise<WaitlistEntryDto> {
    const { guestName, partySize, phoneNumber, email, notes } = dto;

    // Calculate position and estimated wait time
    const currentWaitlist = await this.prisma.waitlistEntry.findMany({
      where: {
        restaurantId,
        status: { in: ['waiting', 'notified'] },
      },
      orderBy: { position: 'asc' },
    });

    const position = currentWaitlist.length + 1;
    const estimatedWaitMinutes = await this.calculateEstimatedWaitTime(restaurantId, position);

    // Create waitlist entry
    const entry = await this.prisma.waitlistEntry.create({
      data: {
        restaurantId,
        guestName,
        partySize,
        phoneNumber,
        email,
        estimatedWaitMinutes,
        position,
        notes,
        addedById: staffId,
      },
      include: {
        addedBy: { select: { name: true } },
      },
    });

    // Publish event
    await this.kafka.publishWaitlistEntryAdded(
      createWaitlistEntryAddedEvent({
        entryId: entry.id,
        restaurantId,
        guestName,
        partySize,
        position,
        estimatedWaitMinutes,
      }),
    );

    // Notify WebSocket service for real-time updates
    await this.notifyWebSocketService('waitlist_entry_added', {
      id: entry.id,
      restaurantId,
      guestName,
      partySize,
      position,
      estimatedWaitMinutes,
      status: entry.status,
      addedAt: entry.addedAt,
    });

    return this.mapToDto(entry);
  }

  /**
   * Get waitlist for a restaurant
   */
  async getWaitlist(restaurantId: string): Promise<WaitlistEntryDto[]> {
    const entries = await this.prisma.waitlistEntry.findMany({
      where: { restaurantId },
      orderBy: [
        { status: 'asc' }, // waiting first, then notified, seated, left
        { position: 'asc' },
        { addedAt: 'asc' },
      ],
      include: {
        addedBy: { select: { name: true } },
        notifiedBy: { select: { name: true } },
        seatedBy: { select: { name: true } },
      },
    });

    return entries.map(entry => this.mapToDto(entry));
  }

  /**
   * Update waitlist entry
   */
  async updateWaitlistEntry(
    entryId: string,
    restaurantId: string,
    dto: UpdateWaitlistEntryDto,
    staffId?: string,
  ): Promise<WaitlistEntryDto> {
    const entry = await this.prisma.waitlistEntry.findUnique({
      where: { id: entryId },
    });

    if (!entry || entry.restaurantId !== restaurantId) {
      throw new NotFoundException('Waitlist entry not found');
    }

    // Handle status changes
    let updateData: any = { ...dto };

    if (dto.status === WaitlistStatus.NOTIFIED && entry.status === WaitlistStatus.WAITING) {
      updateData.notifiedAt = new Date();
      updateData.notifiedById = staffId;
    } else if (dto.status === WaitlistStatus.SEATED && entry.status !== WaitlistStatus.SEATED) {
      updateData.seatedAt = new Date();
      updateData.seatedById = staffId;
    } else if (dto.status === WaitlistStatus.LEFT && entry.status !== WaitlistStatus.LEFT) {
      updateData.leftAt = new Date();
    }

    const updatedEntry = await this.prisma.waitlistEntry.update({
      where: { id: entryId },
      data: updateData,
      include: {
        addedBy: { select: { name: true } },
        notifiedBy: { select: { name: true } },
        seatedBy: { select: { name: true } },
      },
    });

    // Recalculate positions if needed
    if (dto.status === WaitlistStatus.LEFT || dto.status === WaitlistStatus.SEATED) {
      await this.recalculatePositions(restaurantId);
    }

    // Publish event
    await this.kafka.publishWaitlistEntryUpdated(
      createWaitlistEntryUpdatedEvent({
        entryId: updatedEntry.id,
        restaurantId,
        oldStatus: entry.status,
        newStatus: updatedEntry.status,
        position: updatedEntry.position,
      }),
    );

    // Notify WebSocket service for real-time updates
    await this.notifyWebSocketService('waitlist_entry_updated', {
      id: updatedEntry.id,
      restaurantId,
      oldStatus: entry.status,
      newStatus: updatedEntry.status,
      position: updatedEntry.position,
      estimatedWaitMinutes: updatedEntry.estimatedWaitMinutes,
    });

    return this.mapToDto(updatedEntry);
  }

  /**
   * Remove entry from waitlist
   */
  async removeFromWaitlist(entryId: string, restaurantId: string): Promise<void> {
    const entry = await this.prisma.waitlistEntry.findUnique({
      where: { id: entryId },
    });

    if (!entry || entry.restaurantId !== restaurantId) {
      throw new NotFoundException('Waitlist entry not found');
    }

    await this.prisma.waitlistEntry.update({
      where: { id: entryId },
      data: {
        status: WaitlistStatus.LEFT,
        leftAt: new Date(),
      },
    });

    // Recalculate positions
    await this.recalculatePositions(restaurantId);

    // Publish event
    await this.kafka.publishWaitlistEntryRemoved(
      createWaitlistEntryRemovedEvent({
        entryId,
        restaurantId,
      }),
    );

    // Notify WebSocket service for real-time updates
    await this.notifyWebSocketService('waitlist_entry_removed', {
      id: entryId,
      restaurantId,
    });
  }

  /**
   * Assign waitlist entry to a table (seat the guest)
   */
  async seatFromWaitlist(
    entryId: string,
    tableId: string,
    restaurantId: string,
    staffId?: string,
  ): Promise<{ waitlistEntry: WaitlistEntryDto; tableAssignment: any }> {
    return await this.prisma.$transaction(async (tx) => {
      // Get and validate waitlist entry
      const entry = await tx.waitlistEntry.findUnique({
        where: { id: entryId },
        include: { restaurant: true },
      });

      if (!entry || entry.restaurantId !== restaurantId) {
        throw new NotFoundException('Waitlist entry not found');
      }

      if (entry.status === WaitlistStatus.SEATED) {
        throw new ConflictException('Guest is already seated');
      }

      // Validate table ID is provided
      if (!tableId || tableId.trim() === '') {
        throw new BadRequestException('Table ID is required to seat a guest');
      }

      // Get and validate table
      const table = await tx.table.findUnique({
        where: { id: tableId },
      });

      if (!table || table.restaurantId !== restaurantId) {
        throw new NotFoundException('Table not found');
      }

      if (table.status !== 'available') {
        throw new ConflictException('Table is not available');
      }

      if (entry.partySize > table.capacity) {
        throw new ConflictException('Party size exceeds table capacity');
      }

      // Update waitlist entry
      const updatedEntry = await tx.waitlistEntry.update({
        where: { id: entryId },
        data: {
          status: WaitlistStatus.SEATED,
          seatedAt: new Date(),
          seatedById: staffId,
        },
        include: {
          addedBy: { select: { name: true } },
          notifiedBy: { select: { name: true } },
          seatedBy: { select: { name: true } },
        },
      });

      // Update table status
      const updatedTable = await tx.table.update({
        where: { id: tableId },
        data: {
          status: 'occupied',
        },
      });

      // Recalculate positions
      await this.recalculatePositions(restaurantId);

      // Send SMS notification if phone number provided
      if (updatedEntry.phoneNumber) {
        try {
          // Publish SMS notification event for notification service
          await this.kafka.publishWaitlistSmsNotification(
            createWaitlistSmsNotificationEvent({
              entryId: updatedEntry.id,
              phoneNumber: updatedEntry.phoneNumber,
              guestName: updatedEntry.guestName,
              tableName: updatedTable.name,
              message: `Hi ${updatedEntry.guestName}, your table for ${updatedEntry.partySize} is ready! Please come to the host stand.`,
            }),
          );
        } catch (error) {
          // Log SMS failure but don't fail the seating operation
          console.error('Failed to send SMS notification:', error);
        }
      }

      // Publish seating event
      await this.kafka.publishWaitlistEntrySeated(
        createWaitlistEntrySeatedEvent({
          entryId: updatedEntry.id,
          tableId,
          restaurantId,
          guestName: updatedEntry.guestName,
          partySize: updatedEntry.partySize,
          staffId: staffId || '',
        }),
      );

      // Notify WebSocket service for real-time updates
      await this.notifyWebSocketService('waitlist_entry_seated', {
        id: updatedEntry.id,
        tableId,
        restaurantId,
        guestName: updatedEntry.guestName,
        partySize: updatedEntry.partySize,
        seatedAt: updatedEntry.seatedAt,
      });

      return {
        waitlistEntry: this.mapToDto(updatedEntry),
        tableAssignment: {
          tableId: updatedTable.id,
          tableName: updatedTable.name,
          status: updatedTable.status,
        },
      };
    });
  }

  /**
   * Calculate estimated wait time based on historical data
   */
  private async calculateEstimatedWaitTime(restaurantId: string, position: number): Promise<number> {
    // Get average table turnover time from recent seating analytics
    const recentSeating = await this.prisma.seatingAnalytics.findMany({
      where: {
        restaurantId,
        seatedAt: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
        },
      },
      select: {
        seatingDurationMinutes: true,
      },
      orderBy: {
        seatedAt: 'desc',
      },
      take: 100,
    });

    if (recentSeating.length === 0) {
      // Default estimate: 20 minutes per position
      return position * 20;
    }

    const avgTurnoverTime = recentSeating.reduce((sum, record) =>
      sum + (record.seatingDurationMinutes || 30), 0
    ) / recentSeating.length;

    return Math.round(position * avgTurnoverTime);
  }

  /**
   * Recalculate positions for active waitlist entries
   */
  private async recalculatePositions(restaurantId: string): Promise<void> {
    const activeEntries = await this.prisma.waitlistEntry.findMany({
      where: {
        restaurantId,
        status: { in: ['waiting', 'notified'] },
      },
      orderBy: { addedAt: 'asc' },
    });

    // Update positions in batch
    const updates = activeEntries.map((entry, index) =>
      this.prisma.waitlistEntry.update({
        where: { id: entry.id },
        data: {
          position: index + 1,
          estimatedWaitMinutes: Math.max(1, entry.estimatedWaitMinutes - 5), // Reduce by 5 minutes
        },
      })
    );

    await this.prisma.$transaction(updates);
  }

  /**
   * Map database entity to DTO
   */
  private mapToDto(entry: any): WaitlistEntryDto {
    return {
      id: entry.id,
      restaurantId: entry.restaurantId,
      guestName: entry.guestName,
      partySize: entry.partySize,
      phoneNumber: entry.phoneNumber,
      email: entry.email,
      addedAt: entry.addedAt.toISOString(),
      estimatedWaitMinutes: entry.estimatedWaitMinutes,
      position: entry.position,
      status: entry.status,
      notifiedAt: entry.notifiedAt?.toISOString(),
      seatedAt: entry.seatedAt?.toISOString(),
      leftAt: entry.leftAt?.toISOString(),
      notes: entry.notes,
      addedBy: entry.addedBy?.name,
      notifiedBy: entry.notifiedBy?.name,
      seatedBy: entry.seatedBy?.name,
    };
  }
}
