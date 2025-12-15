import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { HttpService } from '@nestjs/axios';
import { Reservation, ReservationStatus } from '@prisma/client';

import { MetricsService } from '../common/metrics';
import { UpdateReservationStatusDto } from './dto';
import {
  createReservationCreatedEvent,
  createReservationUpdatedEvent,
  createReservationCancelledEvent,
  createReservationSeatedEvent,
} from '../kafka/events';
import { createTableStatusChangedEvent } from '../kafka/events/table-status-changed.event';
import { KafkaService } from '../kafka/kafka.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ReservationWebSocketGateway } from '../websocket/websocket.gateway';

import {
  CreateReservationDto,
  CreateStaffReservationDto,
  UpdateReservationDto,
  CancelReservationDto,
  ReservationResponseDto,
  UserReservationListQueryDto,
  RestaurantReservationListQueryDto,
  TimeRangeFilter,
  DashboardOverviewResponse,
  UpcomingReservationDto,
  DashboardMetricsDto,
  DashboardAlertDto,
  CreateWalkInReservationDto,
  WalkInReservationResponseDto,
  TableSelectionQueryDto,
  TableAvailabilityDto,
} from './dto';



/**
 * Reservation service - handles CRUD operations for reservations
 * with transactional integrity and event publishing
 */
@Injectable()
export class ReservationService {
  private readonly logger = new Logger(ReservationService.name);

  // Confirmation code characters - excludes confusing chars (O/0, I/1)
  private readonly CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  // Default reservation duration in minutes (configurable via env)
  private readonly defaultDurationMinutes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly kafka: KafkaService,
    private readonly configService: ConfigService,
    private readonly metrics: MetricsService,
    private readonly jwtService: JwtService,
    private readonly httpService: HttpService,
    private readonly webSocketGateway: ReservationWebSocketGateway,
  ) {
    this.defaultDurationMinutes = this.configService.get<number>(
      'reservation.defaultDurationMinutes',
      90,
    );
  }

  /**
   * Check if a token is a valid guest token format (without full verification)
   * @param token - Token to check
   * @returns true if token appears to be a guest token
   */
  isGuestTokenFormat(token: string): boolean {
    try {
      const decoded = this.jwtService.decode(token) as any;
      return decoded?.sub === 'guest';
    } catch {
      return false;
    }
  }

  /**
   * Notify WebSocket service for real-time dashboard updates
   * Story 7.12: Real-time WebSocket Updates
   */
  private async notifyWebSocketService(event: string, data: any): Promise<void> {
    try {
      // Emit event to WebSocket gateway
      this.webSocketGateway.server?.emit(event, data);
      this.logger.debug(`WebSocket event emitted: ${event}`);
    } catch (error) {
      this.logger.error(`Failed to emit WebSocket event ${event}:`, error);
    }
  }

  /**
   * Validate a guest token and return the reservation ID if valid
   * @param token - Guest token to validate
   * @param expectedReservationId - Expected reservation ID for ownership verification
   * @returns Reservation ID if token is valid and matches, null otherwise
   */
  validateGuestToken(token: string, expectedReservationId: string): string | null {
    try {
      const payload = this.jwtService.verify(token);

      // Verify this is actually a guest token
      if (payload.sub !== 'guest') {
        this.logger.warn('Token validation failed: not a guest token');
        return null;
      }

      // Check if the reservation exists and matches
      const reservationId = payload.reservationId;
      if (!reservationId) {
        this.logger.warn('Guest token missing reservationId');
        return null;
      }

      // CRITICAL: Verify ownership - token must be for the specific reservation
      if (reservationId !== expectedReservationId) {
        this.logger.warn(`Guest token ownership mismatch: token=${reservationId}, expected=${expectedReservationId}`);
        return null;
      }

      return reservationId;
    } catch (error) {
      this.logger.warn(`Guest token validation failed: ${error}`);
      return null;
    }
  }

  /**
   * Create a new reservation
   * AC2: Create Reservation API
   */
  async createReservation(
    dto: CreateReservationDto,
    userId?: string,
  ): Promise<ReservationResponseDto> {
    const slotStart = new Date(dto.slotStart);

    // Validate slot is in the future
    if (slotStart <= new Date()) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        code: 'SLOT_IN_PAST',
        message: 'Cannot create reservation for a past time slot',
      });
    }

    // Get restaurant
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: dto.restaurantId },
    });

    if (!restaurant) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESTAURANT_NOT_FOUND',
        message: `Restaurant with ID ${dto.restaurantId} not found`,
      });
    }

    // Calculate slot end based on default duration
    const slotEnd = new Date(slotStart);
    slotEnd.setMinutes(slotEnd.getMinutes() + this.defaultDurationMinutes);

    // ═══════════════════════════════════════════════════════════════════════════
    // STORY 4.12: Double-Check Locking Pattern for Zero Double-Booking
    // ═══════════════════════════════════════════════════════════════════════════
    // This implementation uses a THREE-LAYER protection against double-booking:
    //
    // LAYER 1: Redis Distributed Lock (Application-level)
    //   - Prevents concurrent requests from processing the same slot simultaneously
    //   - Lock key: lock:reservation:{restaurantId}:{slotStart}
    //   - TTL: 30 seconds (auto-release if process crashes)
    //   - RETRY: Uses exponential backoff (100ms, 200ms, 400ms) with max 3 retries
    //
    // LAYER 2: Availability Check INSIDE Transaction (Pessimistic)
    //   - Even with lock held, verify slot availability inside DB transaction
    //   - Protects against lock expiration edge cases
    //
    // LAYER 3: PostgreSQL Exclusion Constraint (Database-level)
    //   - Ultimate safety net if application logic fails
    //   - Constraint: no_overlapping_reservations on tstzrange(slot_start, slot_end)
    //   - Error code: 23P01 (exclusion_violation)
    // ═══════════════════════════════════════════════════════════════════════════

    // LAYER 1: Acquire distributed lock for this slot with retry logic
    // Story 4.12 Task 5: Exponential backoff (100ms, 200ms, 400ms), max 3 retries
    const lockAcquired = await this.acquireLockWithRetry(
      dto.restaurantId,
      dto.slotStart,
      30, // 30 second lock TTL
    );

    if (!lockAcquired) {
      // Story 4.12 AC5: Log conflict with full context and increment metrics
      // All retries failed - log and return 409
      this.metrics.logConflict({
        restaurantId: dto.restaurantId,
        slotStart: dto.slotStart,
        partySize: dto.partySize,
        conflictType: 'lock_contention',
        userId: userId,
      });

      // Find alternative slots to help the user
      const alternatives = await this.findAlternativeSlots(
        dto.restaurantId,
        slotStart,
        dto.partySize,
        5,
      );

      throw new ConflictException({
        statusCode: 409,
        code: 'SLOT_ALREADY_HELD',
        message: 'This time slot is currently being booked by another user',
        alternatives,
      });
    }

    // Track that lock is held for safety assertions
    let lockHeld = true;

    try {
      // Pre-transaction availability check (optimization - avoid transaction if clearly unavailable)
      const isAvailable = await this.verifySlotAvailability(
        dto.restaurantId,
        slotStart,
        dto.partySize,
      );

      if (!isAvailable) {
        // Story 4.12 AC5: Log conflict with full context and increment metrics
        this.metrics.logConflict({
          restaurantId: dto.restaurantId,
          slotStart: dto.slotStart,
          partySize: dto.partySize,
          conflictType: 'slot_unavailable',
          userId: userId,
        });

        // Find alternative slots to help the user
        const alternatives = await this.findAlternativeSlots(
          dto.restaurantId,
          slotStart,
          dto.partySize,
          5,
        );

        throw new ConflictException({
          statusCode: 409,
          code: 'SLOT_NOT_AVAILABLE',
          message: 'The requested time slot is no longer available',
          alternatives,
        });
      }

      // Generate unique confirmation code
      const confirmationCode = await this.generateConfirmationCode();

      // Determine initial status based on restaurant settings
      const settings = restaurant.settings as Record<string, unknown> | null;
      const autoConfirm = settings?.autoConfirm !== false;
      const status: ReservationStatus = autoConfirm ? 'confirmed' : 'pending';

      // LAYER 2 & 3: Create reservation in database transaction with double-check
      // Story 4.12: Wrapped in try-catch to handle database exclusion constraint (23P01)
      let reservation;
      try {
        // Safety assertion: Verify lock is still held before entering transaction
        // This guards against programming errors where lock might be released early
        if (!lockHeld) {
          this.logger.error(
            'CRITICAL: Attempting database insert without lock held',
            {
              restaurantId: dto.restaurantId,
              slotStart: dto.slotStart,
            },
          );
          throw new Error(
            'Internal error: Cannot create reservation without holding lock',
          );
        }

        reservation = await this.prisma.$transaction(async (tx) => {
          // LAYER 2: Double-check availability within transaction (pessimistic locking pattern)
          // This check runs AFTER acquiring the distributed lock and INSIDE the transaction
          // It protects against edge cases where lock expires between acquisition and insert
          const overlappingCount = await tx.reservation.count({
            where: {
              restaurantId: dto.restaurantId,
              status: { in: ['pending', 'confirmed', 'seated'] },
              AND: [
                { slotStart: { lt: slotEnd } },
                { slotEnd: { gt: slotStart } },
              ],
            },
          });

          // Get table count from restaurant
          const tableCount = await tx.table.count({
            where: {
              restaurantId: dto.restaurantId,
              isActive: true,
              minCapacity: { lte: dto.partySize },
              capacity: { gte: dto.partySize },
            },
          });

          if (overlappingCount >= tableCount) {
            throw new ConflictException({
              statusCode: 409,
              code: 'SLOT_NOT_AVAILABLE',
              message: 'The requested time slot is no longer available',
            });
          }

          // Insert reservation - LAYER 3 (PostgreSQL exclusion constraint) provides
          // database-level protection if this insert somehow bypasses LAYER 1 & 2
          return tx.reservation.create({
            data: {
              restaurantId: dto.restaurantId,
              userId: userId || null,
              guestName: dto.guestInfo.name,
              guestEmail: dto.guestInfo.email,
              guestPhone: dto.guestInfo.phone,
              partySize: dto.partySize,
              slotStart,
              slotEnd,
              status,
              specialRequests: dto.specialRequests || null,
              source: 'web',
              confirmationCode,
            },
            include: {
              restaurant: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          });
        });
      } catch (error) {
        // LAYER 3 FALLBACK: Handle PostgreSQL exclusion constraint violation (23P01)
        // This is the database-level safety net when application-level checks fail
        if (this.isExclusionViolation(error)) {
          // Story 4.12 AC5: Log conflict with full context and increment metrics
          this.metrics.logConflict({
            restaurantId: dto.restaurantId,
            slotStart: dto.slotStart,
            partySize: dto.partySize,
            conflictType: 'db_constraint',
            userId: userId,
          });

          // Find alternative slots to help the user
          const alternatives = await this.findAlternativeSlots(
            dto.restaurantId,
            slotStart,
            dto.partySize,
            5,
          );

          throw new ConflictException({
            statusCode: 409,
            code: 'SLOT_NOT_AVAILABLE',
            message: 'The requested time slot is no longer available',
            alternatives,
          });
        }
        throw error;
      }

      // Invalidate availability cache for this restaurant and date
      // Note: Cache invalidation is outside transaction - acceptable for eventual consistency
      await this.invalidateAvailabilityCache(
        dto.restaurantId,
        slotStart.toISOString().split('T')[0],
      );

      // Publish ReservationCreated event (non-blocking - reservation succeeds even if publish fails)
      await this.kafka.publishReservationCreated(
        createReservationCreatedEvent({
          reservationId: reservation.id,
          restaurantId: reservation.restaurantId,
          userId: reservation.userId || undefined,
          confirmationCode: reservation.confirmationCode,
          guestInfo: {
            name: reservation.guestName,
            email: reservation.guestEmail,
            phone: reservation.guestPhone,
          },
          slotStart: reservation.slotStart.toISOString(),
          slotEnd: reservation.slotEnd.toISOString(),
          partySize: reservation.partySize,
          status: reservation.status,
          specialRequests: reservation.specialRequests || undefined,
          source: reservation.source,
        }),
      );

    // Notify WebSocket service for real-time dashboard updates (AC2)
    await this.notifyWebSocketService('reservation_created', {
      reservationId: reservation.id,
      restaurantId: reservation.restaurantId,
      reservation,
    });

      return this.mapToResponseDto(reservation);
    } finally {
      // Always release the lock and update tracking flag
      lockHeld = false;
      await this.redis.releaseReservationLock(dto.restaurantId, dto.slotStart);
    }
  }

  /**
   * Create a reservation by staff (manual booking) (Story 7.11)
   */
  async createStaffReservation(
    dto: CreateStaffReservationDto,
    staffId: string,
  ): Promise<ReservationResponseDto> {
    const slotStart = new Date(dto.slotStart);

    // Validate slot is in the future
    if (slotStart <= new Date()) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        code: 'SLOT_IN_PAST',
        message: 'Cannot create reservation for a past time slot',
      });
    }

    // Get restaurant
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: dto.restaurantId },
    });

    if (!restaurant) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESTAURANT_NOT_FOUND',
        message: `Restaurant with ID ${dto.restaurantId} not found`,
      });
    }

    // Calculate slot end based on default duration
    const slotEnd = new Date(slotStart);
    slotEnd.setMinutes(slotEnd.getMinutes() + this.defaultDurationMinutes);

    // Validate table assignment if provided
    if (dto.tableId) {
      const table = await this.prisma.table.findUnique({
        where: { id: dto.tableId },
      });

      if (!table) {
        throw new NotFoundException({
          statusCode: 404,
          code: 'TABLE_NOT_FOUND',
          message: `Table with ID ${dto.tableId} not found`,
        });
      }

      if (table.restaurantId !== dto.restaurantId) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'TABLE_NOT_IN_RESTAURANT',
          message: 'Table does not belong to this restaurant',
        });
      }
    }

    // Generate unique confirmation code
    const confirmationCode = this.generateConfirmationCode();

    // Check for slot conflicts before creating reservation
    const conflictingReservations = await this.prisma.reservation.count({
      where: {
        restaurantId: dto.restaurantId,
        status: { in: [ReservationStatus.CONFIRMED, ReservationStatus.SEATED] },
        OR: [
          {
            AND: [
              { slotStart: { lte: slotStart } },
              { slotEnd: { gt: slotStart } },
            ],
          },
          {
            AND: [
              { slotStart: { lt: slotEnd } },
              { slotEnd: { gte: slotEnd } },
            ],
          },
        ],
      },
    });

    if (conflictingReservations > 0) {
      throw new ConflictException({
        statusCode: 409,
        code: 'SLOT_NOT_AVAILABLE',
        message: 'The selected time slot is no longer available',
      });
    }

    // Create reservation with staff context
    const reservation = await this.prisma.reservation.create({
      data: {
        restaurantId: dto.restaurantId,
        tableId: dto.tableId,
        userId: null, // Staff-created reservations don't have a user account
        guestName: dto.guestName,
        guestEmail: dto.guestEmail,
        guestPhone: dto.guestPhone,
        partySize: dto.partySize,
        slotStart,
        slotEnd,
        status: ReservationStatus.CONFIRMED, // Staff-created reservations start as confirmed
        specialRequests: dto.specialRequests,
        source: dto.source || ReservationSource.PHONE, // Default to phone for staff bookings
        confirmationCode,
        // Note: Staff-created reservations don't need audit logging in ReservationAuditLog
        // as they are already tracked through the creation process
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            address: true,
            timezone: true,
          },
        },
        table: {
          select: {
            id: true,
            name: true,
            capacity: true,
            minCapacity: true,
            location: true,
          },
        },
      },
    });

    // Publish reservation created event
    await this.kafka.publishReservationCreated(
      createReservationCreatedEvent({
        reservationId: reservation.id,
        restaurantId: reservation.restaurantId,
        userId: undefined, // No user for staff-created reservations
        confirmationCode: reservation.confirmationCode,
        guestInfo: {
          name: reservation.guestName,
          email: reservation.guestEmail,
          phone: reservation.guestPhone,
        },
        slotStart: reservation.slotStart.toISOString(),
        slotEnd: reservation.slotEnd.toISOString(),
        partySize: reservation.partySize,
        status: reservation.status,
        specialRequests: reservation.specialRequests || undefined,
        source: reservation.source,
        createdBy: 'staff',
        staffId,
      }),
    );

    // Notify WebSocket service for real-time dashboard updates
    await this.notifyWebSocketService('reservation_created', {
      reservationId: reservation.id,
      restaurantId: reservation.restaurantId,
      reservation,
    });

    // Update table status if assigned
    if (dto.tableId) {
      await this.updateTableStatus(dto.restaurantId, dto.tableId, ReservationStatus.CONFIRMED, staffId, reservation.id);
    }

    // Create audit log entry for staff action
    await this.prisma.reservationAuditLog.create({
      data: {
        reservationId: reservation.id,
        staffId,
        restaurantId: dto.restaurantId,
        previousStatus: null, // New reservation
        newStatus: ReservationStatus.CONFIRMED,
        action: 'created',
        reason: 'Staff manual booking creation',
        metadata: {
          source: dto.source || ReservationSource.PHONE,
          partySize: dto.partySize,
          createdByStaff: true,
        },
      },
    });

    return this.mapToResponseDto(reservation);
  }

  /**
   * Create a walk-in reservation (from waitlist)
   * Story 7.10: Seat from Waitlist - AC4
   */
  async createWalkInReservation(
    dto: CreateWalkInReservationDto,
    staffId?: string,
  ): Promise<WalkInReservationResponseDto> {
    const now = new Date();

    // Generate confirmation code for walk-in
    const confirmationCode = `WALKIN-${this.generateConfirmationCode()}`;

    // Create the walk-in reservation
    const reservation = await this.prisma.reservation.create({
      data: {
        restaurantId: dto.restaurantId,
        tableId: dto.tableId,
        userId: null, // No user account for walk-ins
        guestName: dto.guestName,
        guestEmail: dto.guestEmail,
        guestPhone: dto.guestPhone,
        partySize: dto.partySize,
        slotStart: now, // Current time for walk-in seating
        slotEnd: new Date(now.getTime() + (this.configService.get<number>('WALK_IN_DURATION_MINUTES', 120) * 60 * 1000)), // Configurable default 2 hours
        specialRequests: dto.specialRequests,
        source: 'walk-in',
        confirmationCode,
        status: 'confirmed', // Walk-ins are immediately confirmed
        createdByStaffId: dto.createdByStaffId || staffId,
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
        table: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Update table status to occupied
    await this.prisma.table.update({
      where: { id: dto.tableId },
      data: { status: 'occupied' },
    });

    // Publish reservation created event
    await this.kafka.publishReservationCreated(
      createReservationCreatedEvent({
        reservationId: reservation.id,
        restaurantId: reservation.restaurantId,
        userId: undefined, // No user for walk-ins
        confirmationCode: reservation.confirmationCode,
        guestInfo: {
          name: reservation.guestName!,
          email: reservation.guestEmail,
          phone: reservation.guestPhone,
          partySize: reservation.partySize,
        },
        slotStart: reservation.slotStart.toISOString(),
        slotEnd: reservation.slotEnd.toISOString(),
        specialRequests: reservation.specialRequests,
        source: reservation.source as any,
      }),
    );

    // Publish table status changed event
    await this.kafka.publishTableStatusChanged(
      createTableStatusChangedEvent({
        tableId: dto.tableId,
        restaurantId: dto.restaurantId,
        oldStatus: 'available',
        newStatus: 'occupied',
        changedBy: staffId,
        reason: 'walk-in_seating',
        reservationId: reservation.id,
      }),
    );

    // Record seating analytics
    await this.prisma.seatingAnalytics.create({
      data: {
        reservationId: reservation.id,
        restaurantId: dto.restaurantId,
        staffId: dto.createdByStaffId || staffId || 'system',
        tableId: dto.tableId,
        partySize: dto.partySize,
        seatedAt: reservation.slotStart, // Walk-ins are seated immediately
        seatingDelayMinutes: 0, // No delay for walk-ins from waitlist
      },
    });

    // Notify WebSocket clients
    await this.notifyWebSocketService('reservation_created', {
      reservationId: reservation.id,
      restaurantId: reservation.restaurantId,
      reservation,
    });
    await this.notifyWebSocketService('table_status_changed', {
      tableId: dto.tableId,
      restaurantId: dto.restaurantId,
      oldStatus: 'available',
      newStatus: 'occupied',
      changedBy: staffId,
      reservationId: reservation.id,
    });

    return {
      id: reservation.id,
      confirmationCode: reservation.confirmationCode,
      status: reservation.status,
      source: reservation.source as any,
      tableName: reservation.table?.name || 'Unknown Table',
      slotStart: reservation.slotStart.toISOString(),
      guestName: reservation.guestName!,
      partySize: reservation.partySize,
      createdAt: reservation.createdAt.toISOString(),
    };
  }

  /**
   * Get available tables for restaurant (staff dashboard)
   * Story 7.10: Seat from Waitlist - Table Selection
   */
  async getAvailableTables(
    restaurantId: string,
    query: TableSelectionQueryDto,
  ): Promise<TableAvailabilityDto[]> {
    // Get all tables for the restaurant
    const tables = await this.prisma.table.findMany({
      where: {
        restaurantId,
        isActive: true,
      },
      include: {
        reservations: {
          where: {
            status: { in: ['confirmed', 'seated'] },
            // Only check future reservations if time parameters provided
            ...(query.checkFrom && {
              OR: [
                {
                  slotStart: { lte: new Date(query.checkFrom) },
                  slotEnd: { gt: new Date(query.checkFrom) },
                },
                {
                  slotStart: {
                    gte: new Date(query.checkFrom),
                    lt: new Date(new Date(query.checkFrom).getTime() + (query.durationMinutes || 120) * 60 * 1000),
                  },
                },
              ],
            }),
          },
          select: {
            id: true,
            slotStart: true,
            slotEnd: true,
            status: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    // Convert to response format with availability checking
    return tables.map((table) => {
      let isAvailable = table.status === 'available';
      let unavailableReason: string | undefined;

      if (isAvailable && query.checkFrom) {
        // Check for time conflicts
        const checkStart = new Date(query.checkFrom);
        const checkEnd = new Date(checkStart.getTime() + (query.durationMinutes || 120) * 60 * 1000);

        for (const reservation of table.reservations) {
          if (reservation.status === 'seated') {
            // Seated reservations block the table
            isAvailable = false;
            unavailableReason = 'Table currently occupied';
            break;
          }

          // Check for time overlap with confirmed reservations
          const resStart = new Date(reservation.slotStart);
          const resEnd = new Date(reservation.slotEnd);

          if (checkStart < resEnd && checkEnd > resStart) {
            isAvailable = false;
            unavailableReason = 'Time conflict with existing reservation';
            break;
          }
        }
      }

      // Apply party size filter if specified
      if (query.partySize && table.capacity < query.partySize) {
        isAvailable = false;
        unavailableReason = `Capacity ${table.capacity} too small for party of ${query.partySize}`;
      }

      return {
        id: table.id,
        name: table.name,
        capacity: table.capacity,
        minCapacity: table.minCapacity || 1,
        location: table.location || undefined,
        status: table.status,
        isAvailable,
        unavailableReason,
      };
    });
  }

  /**
   * Get a reservation by ID
   * AC3: Read Reservation API
   */
  async getReservation(
    id: string,
    userId?: string,
    isStaff: boolean = false,
  ): Promise<ReservationResponseDto> {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!reservation) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESERVATION_NOT_FOUND',
        message: `Reservation with ID ${id} not found`,
      });
    }

    // Check authorization - user must own the reservation or be staff
    // Note: Guest reservations (userId === null) can ONLY be accessed via confirmation code
    // endpoint (getReservationByConfirmationCode). This is by design for security.
    if (!isStaff && reservation.userId !== userId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'ACCESS_DENIED',
        message: 'You do not have permission to view this reservation',
      });
    }

    return this.mapToResponseDto(reservation);
  }

  /**
   * Get a reservation by confirmation code
   * AC3: Read Reservation API (guest access)
   */
  async getReservationByConfirmationCode(
    code: string,
  ): Promise<ReservationResponseDto> {
    const reservation = await this.prisma.reservation.findUnique({
      where: { confirmationCode: code.toUpperCase() },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!reservation) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESERVATION_NOT_FOUND',
        message: 'No reservation found with this confirmation code',
      });
    }

    return this.mapToResponseDto(reservation);
  }

  /**
   * Update reservation by confirmation code (guest access)
   * Story 6.1 AC4: Guest Access via Confirmation Code
   */
  async updateReservationByCode(
    code: string,
    dto: UpdateReservationDto,
  ): Promise<ReservationResponseDto> {
    // Find reservation by confirmation code
    const reservation = await this.prisma.reservation.findUnique({
      where: { confirmationCode: code.toUpperCase() },
    });

    if (!reservation) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESERVATION_NOT_FOUND',
        message: 'No reservation found with this confirmation code',
      });
    }

    // Delegate to updateReservation with byConfirmationCode flag
    // This bypasses ownership check since guest proved access via code
    return this.updateReservation(reservation.id, dto, undefined, false, true);
  }

  /**
   * Update an existing reservation
   * AC4: Update Reservation API
   * @param byConfirmationCode Story 6.1: When true, bypass ownership check (guest access via code)
   */
  async updateReservation(
    id: string,
    dto: UpdateReservationDto,
    userId?: string,
    isStaff: boolean = false,
    byConfirmationCode: boolean = false,
  ): Promise<ReservationResponseDto> {
    const existing = await this.prisma.reservation.findUnique({
      where: { id },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESERVATION_NOT_FOUND',
        message: `Reservation with ID ${id} not found`,
      });
    }

    // Check authorization - guest reservations require confirmation code for updates
    // Story 6.1: byConfirmationCode bypasses ownership check (guest proved access via code)
    if (!isStaff && !byConfirmationCode && existing.userId !== userId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'ACCESS_DENIED',
        message: 'You do not have permission to update this reservation',
      });
    }

    // Story 6.1 AC5: Can't update cancelled, completed, or no-show reservations
    const nonEditableStatuses = ['cancelled', 'completed', 'no_show'];
    if (nonEditableStatuses.includes(existing.status)) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        code: 'RESERVATION_NOT_EDITABLE',
        message: `Cannot update a reservation with status: ${existing.status}`,
      });
    }

    // Track changes for event
    const changes: { field: string; oldValue: unknown; newValue: unknown }[] = [];
    const updateData: Partial<Reservation> = {};

    // Story 6.1 AC2: Handle slot/party size changes with distributed locking
    // Uses same locking mechanism as create to prevent race conditions
    let lockAcquired = false;
    let slotTimeChanged = false;

    if (dto.slotStart || dto.partySize) {
      const newSlotStart = dto.slotStart
        ? new Date(dto.slotStart)
        : existing.slotStart;
      const newPartySize = dto.partySize || existing.partySize;
      slotTimeChanged = dto.slotStart !== undefined &&
        newSlotStart.getTime() !== existing.slotStart.getTime();

      // Validate new slot is in future
      if (newSlotStart <= new Date()) {
        throw new UnprocessableEntityException({
          statusCode: 422,
          code: 'SLOT_IN_PAST',
          message: 'Cannot update reservation to a past time slot',
        });
      }

      // Story 6.1 AC2: Acquire distributed lock when changing time slot
      if (slotTimeChanged) {
        lockAcquired = await this.acquireLockWithRetry(
          existing.restaurantId,
          newSlotStart.toISOString(),
          30, // 30 second lock TTL
        );

        if (!lockAcquired) {
          // Find alternative slots to help the user
          const alternatives = await this.findAlternativeSlots(
            existing.restaurantId,
            newSlotStart,
            newPartySize,
            5,
          );

          throw new ConflictException({
            statusCode: 409,
            code: 'SLOT_ALREADY_HELD',
            message: 'This time slot is currently being booked by another user',
            alternatives,
          });
        }
      }

      try {
        // Check availability for new slot/party size
        const isAvailable = await this.verifySlotAvailability(
          existing.restaurantId,
          newSlotStart,
          newPartySize,
          id, // Exclude current reservation from check
        );

        if (!isAvailable) {
          // Story 6.1 AC2: Find alternative slots on 409
          const alternatives = await this.findAlternativeSlots(
            existing.restaurantId,
            newSlotStart,
            newPartySize,
            5,
          );

          throw new ConflictException({
            statusCode: 409,
            code: 'SLOT_NOT_AVAILABLE',
            message: 'The requested time slot is not available for this party size',
            alternatives,
          });
        }

        if (dto.slotStart) {
          changes.push({
            field: 'slotStart',
            oldValue: existing.slotStart.toISOString(),
            newValue: dto.slotStart,
          });
          updateData.slotStart = newSlotStart;

          // Recalculate slot end
          const newSlotEnd = new Date(newSlotStart);
          newSlotEnd.setMinutes(newSlotEnd.getMinutes() + this.defaultDurationMinutes);
          updateData.slotEnd = newSlotEnd;
        }

        if (dto.partySize) {
          changes.push({
            field: 'partySize',
            oldValue: existing.partySize,
            newValue: dto.partySize,
          });
          updateData.partySize = dto.partySize;
        }
      } catch (error) {
        // Story 6.1 Task 3.3: Release lock on any error during availability check
        if (lockAcquired && slotTimeChanged) {
          await this.redis.releaseReservationLock(
            existing.restaurantId,
            (dto.slotStart ? new Date(dto.slotStart) : existing.slotStart).toISOString(),
          );
        }
        throw error;
      }
    }

    // Handle other fields
    if (dto.specialRequests !== undefined) {
      changes.push({
        field: 'specialRequests',
        oldValue: existing.specialRequests,
        newValue: dto.specialRequests,
      });
      updateData.specialRequests = dto.specialRequests || null;
    }

    if (dto.guestPhone) {
      changes.push({
        field: 'guestPhone',
        oldValue: existing.guestPhone,
        newValue: dto.guestPhone,
      });
      updateData.guestPhone = dto.guestPhone;
    }

    // Story 6.1: Handle guest name changes
    if (dto.guestName) {
      changes.push({
        field: 'guestName',
        oldValue: existing.guestName,
        newValue: dto.guestName,
      });
      updateData.guestName = dto.guestName;
    }

    // No changes to make
    if (changes.length === 0) {
      // Release lock if acquired but no changes (edge case)
      if (lockAcquired && slotTimeChanged && dto.slotStart) {
        await this.redis.releaseReservationLock(
          existing.restaurantId,
          new Date(dto.slotStart).toISOString(),
        );
      }
      return this.mapToResponseDto(existing);
    }

    // Story 6.1 Task 3.3: Wrap DB update in try-finally for lock cleanup
    try {
      // Update reservation
      const updated = await this.prisma.reservation.update({
        where: { id },
        data: updateData,
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      // Invalidate availability cache if slot changed
      if (dto.slotStart || dto.partySize) {
        await this.invalidateAvailabilityCache(
          existing.restaurantId,
          (updateData.slotStart || existing.slotStart).toISOString().split('T')[0],
        );
        // Also invalidate old date if different
        const oldDate = existing.slotStart.toISOString().split('T')[0];
        const newDate = (updateData.slotStart || existing.slotStart).toISOString().split('T')[0];
        if (oldDate !== newDate) {
          await this.invalidateAvailabilityCache(existing.restaurantId, oldDate);
        }
      }

      // Publish ReservationUpdated event (Story 6.1: Added guestInfo for notification service)
      await this.kafka.publishReservationUpdated(
        createReservationUpdatedEvent({
          reservationId: updated.id,
          restaurantId: updated.restaurantId,
          restaurantName: updated.restaurant.name,
          userId: updated.userId || undefined,
          confirmationCode: updated.confirmationCode,
          guestInfo: {
            name: updated.guestName,
            email: updated.guestEmail,
            phone: updated.guestPhone || undefined,
          },
          changes,
          slotStart: updated.slotStart.toISOString(),
          slotEnd: updated.slotEnd.toISOString(),
          partySize: updated.partySize,
          status: updated.status,
          specialRequests: updated.specialRequests || undefined,
        }),
      );

      // Notify WebSocket service for real-time dashboard updates (AC2)
      await this.notifyWebSocketService('reservation_updated', {
        reservationId: updated.id,
        restaurantId: updated.restaurantId,
        reservation: updated,
        changes,
      });

      return this.mapToResponseDto(updated);
    } finally {
      // Story 6.1 Task 3.3: Always release the lock after DB update attempt
      if (lockAcquired && slotTimeChanged && dto.slotStart) {
        await this.redis.releaseReservationLock(
          existing.restaurantId,
          new Date(dto.slotStart).toISOString(),
        );
      }
    }
  }

  /**
   * Cancel a reservation
   * AC5: Cancel Reservation API
   */
  async cancelReservation(
    id: string,
    dto: CancelReservationDto,
    userId?: string,
    isStaff: boolean = false,
    guestToken?: string,
    expectedReservationId?: string,
  ): Promise<ReservationResponseDto> {
    const existing = await this.prisma.reservation.findUnique({
      where: { id },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESERVATION_NOT_FOUND',
        message: `Reservation with ID ${id} not found`,
      });
    }

    // Check authorization
    const hasUserAccess = userId && (isStaff || existing.userId === userId);
    const hasGuestAccess = guestToken && this.validateGuestToken(guestToken, expectedReservationId || id) === id;

    if (!hasUserAccess && !hasGuestAccess) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'ACCESS_DENIED',
        message: 'You do not have permission to cancel this reservation',
      });
    }

    // Can't cancel already cancelled reservations
    if (existing.status === 'cancelled') {
      throw new UnprocessableEntityException({
        statusCode: 422,
        code: 'ALREADY_CANCELLED',
        message: 'This reservation has already been cancelled',
      });
    }

    // Can't cancel completed or no-show reservations
    if (existing.status === 'completed' || existing.status === 'no_show') {
      throw new UnprocessableEntityException({
        statusCode: 422,
        code: 'CANNOT_CANCEL',
        message: `Cannot cancel a reservation with status: ${existing.status}`,
      });
    }

    // Update reservation
    const cancelled = await this.prisma.reservation.update({
      where: { id },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelReason: dto.reason || null,
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Invalidate availability cache - slot is now available again
    await this.invalidateAvailabilityCache(
      existing.restaurantId,
      existing.slotStart.toISOString().split('T')[0],
    );

    // Publish ReservationCancelled event
    await this.kafka.publishReservationCancelled(
      createReservationCancelledEvent({
        reservationId: cancelled.id,
        restaurantId: cancelled.restaurantId,
        userId: cancelled.userId || undefined,
        confirmationCode: cancelled.confirmationCode,
        guestInfo: {
          name: cancelled.guestName,
          email: cancelled.guestEmail,
          phone: cancelled.guestPhone,
        },
        slotStart: cancelled.slotStart.toISOString(),
        slotEnd: cancelled.slotEnd.toISOString(),
        partySize: cancelled.partySize,
        cancelledAt: cancelled.cancelledAt!.toISOString(),
        cancelReason: cancelled.cancelReason || undefined,
        cancelledBy: isStaff ? 'staff' : 'guest',
      }),
    );

    // Notify WebSocket service for real-time dashboard updates (AC2)
    await this.notifyWebSocketService('reservation_cancelled', {
      reservationId: cancelled.id,
      restaurantId: cancelled.restaurantId,
      reservation: cancelled,
    });

    return this.mapToResponseDto(cancelled);
  }

  /**
   * Get user's reservations with filters and pagination
   * AC6: List User Reservations API
   */
  async getUserReservations(
    userId: string,
    query: UserReservationListQueryDto,
  ): Promise<{ data: ReservationResponseDto[]; pagination: { page: number; limit: number; total: number; totalPages: number } }> {
    const { status, fromDate, toDate, page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      userId,
    };

    if (status) {
      where.status = status;
    }

    if (fromDate || toDate) {
      where.slotStart = {};
      if (fromDate) {
        (where.slotStart as Record<string, Date>).gte = new Date(fromDate);
      }
      if (toDate) {
        const endDate = new Date(toDate);
        endDate.setDate(endDate.getDate() + 1);
        (where.slotStart as Record<string, Date>).lt = endDate;
      }
    }

    const [reservations, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          slotStart: 'desc',
        },
        skip,
        take: limit,
      }),
      this.prisma.reservation.count({ where }),
    ]);

    return {
      data: reservations.map((r) => this.mapToResponseDto(r)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get restaurant's reservations (staff view)
   * AC7: List Restaurant Reservations API
   */
  async getRestaurantReservations(
    restaurantId: string,
    query: RestaurantReservationListQueryDto,
  ): Promise<{ data: ReservationResponseDto[]; pagination: { page: number; limit: number; total: number; totalPages: number } }> {
    const { date, status, timeRange, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    // Verify restaurant exists
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESTAURANT_NOT_FOUND',
        message: `Restaurant with ID ${restaurantId} not found`,
      });
    }

    const where: Record<string, unknown> = {
      restaurantId,
    };

    if (date) {
      const startOfDay = new Date(date);
      const endOfDay = new Date(date);
      endOfDay.setDate(endOfDay.getDate() + 1);
      where.slotStart = {
        gte: startOfDay,
        lt: endOfDay,
      };
    }

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { guestName: { contains: search, mode: 'insensitive' } },
        { guestPhone: { contains: search } },
        { confirmationCode: { contains: search.toUpperCase() } },
      ];
    }

    // Time range filtering
    if (timeRange && timeRange !== 'all') {
      let startHour: number;
      let endHour: number;

      switch (timeRange) {
        case 'morning':
          startHour = 6;
          endHour = 12;
          break;
        case 'afternoon':
          startHour = 12;
          endHour = 18;
          break;
        case 'evening':
          startHour = 18;
          endHour = 24;
          break;
        default:
          // Should not reach here due to enum validation
          startHour = 0;
          endHour = 24;
      }

      // If slotStart already has date filtering, combine with time filtering
      if (where.slotStart && typeof where.slotStart === 'object' && 'gte' in where.slotStart) {
        const existingStart = where.slotStart as { gte: Date; lt: Date };
        const startTime = new Date(existingStart.gte);
        startTime.setHours(startHour, 0, 0, 0);
        const endTime = new Date(existingStart.lt);
        endTime.setHours(endHour, 0, 0, 0);

        where.slotStart = {
          gte: startTime,
          lt: endTime,
        };
      } else {
        // No date filter, apply time filter to current date
        const now = new Date();
        const startTime = new Date(now);
        startTime.setHours(startHour, 0, 0, 0);
        const endTime = new Date(now);
        endTime.setHours(endHour, 0, 0, 0);

        where.slotStart = {
          gte: startTime,
          lt: endTime,
        };
      }
    }

    const [reservations, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          slotStart: 'asc',
        },
        skip,
        take: limit,
      }),
      this.prisma.reservation.count({ where }),
    ]);

    return {
      data: reservations.map((r) => this.mapToResponseDto(r)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Generate a unique 6-character confirmation code
   * AC8: Confirmation Code Generation
   */
  async generateConfirmationCode(): Promise<string> {
    const maxRetries = 5;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const code = Array.from(
        { length: 6 },
        () => this.CODE_CHARS[Math.floor(Math.random() * this.CODE_CHARS.length)],
      ).join('');

      // Check uniqueness
      const existing = await this.prisma.reservation.findUnique({
        where: { confirmationCode: code },
      });

      if (!existing) {
        return code;
      }

      this.logger.debug(
        `Confirmation code collision on attempt ${attempt + 1}: ${code}`,
      );
    }

    throw new InternalServerErrorException({
      statusCode: 500,
      code: 'CODE_GENERATION_FAILED',
      message: 'Failed to generate unique confirmation code',
    });
  }

  /**
   * Verify slot availability
   * AC11: Transactional Integrity
   */
  async verifySlotAvailability(
    restaurantId: string,
    slotStart: Date,
    partySize: number,
    excludeReservationId?: string,
  ): Promise<boolean> {
    // Get restaurant with tables
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        tables: {
          where: {
            isActive: true,
            minCapacity: { lte: partySize },
            capacity: { gte: partySize },
          },
        },
      },
    });

    if (!restaurant || restaurant.tables.length === 0) {
      return false;
    }

    // Calculate slot end
    const slotEnd = new Date(slotStart);
    slotEnd.setMinutes(slotEnd.getMinutes() + this.defaultDurationMinutes);

    // Count overlapping reservations for eligible tables
    const overlappingCount = await this.prisma.reservation.count({
      where: {
        restaurantId,
        id: excludeReservationId ? { not: excludeReservationId } : undefined,
        status: {
          in: ['pending', 'confirmed', 'seated'],
        },
        AND: [
          { slotStart: { lt: slotEnd } },
          { slotEnd: { gt: slotStart } },
        ],
      },
    });

    // Slot is available if there are fewer reservations than eligible tables
    return overlappingCount < restaurant.tables.length;
  }

  /**
   * Acquire distributed lock with exponential backoff retry
   * Story 4.12 Task 5: Retry logic for lock acquisition
   *
   * @param restaurantId The restaurant ID
   * @param slotStart The slot start time
   * @param ttl Lock TTL in seconds
   * @param maxRetries Maximum number of retry attempts (default: 3)
   *        TODO: Make configurable via ConfigService for different environments
   * @param baseDelayMs Base delay in milliseconds for exponential backoff (default: 100)
   *        TODO: Make configurable via ConfigService for different environments
   * @returns true if lock was acquired, false if all retries failed
   */
  private async acquireLockWithRetry(
    restaurantId: string,
    slotStart: string,
    ttl: number,
    maxRetries: number = 3,
    baseDelayMs: number = 100,
  ): Promise<boolean> {
    // First attempt (no retry needed if successful)
    let lockAcquired = await this.redis.acquireReservationLock(
      restaurantId,
      slotStart,
      ttl,
    );

    if (lockAcquired) {
      return true;
    }

    // Retry with exponential backoff: 100ms, 200ms, 400ms
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const delayMs = baseDelayMs * Math.pow(2, attempt - 1);

      this.logger.debug(
        `Lock acquisition failed, retrying in ${delayMs}ms (attempt ${attempt}/${maxRetries})`,
        {
          restaurantId,
          slotStart,
          attempt,
          delayMs,
        },
      );

      // Wait with exponential backoff
      await this.sleep(delayMs);

      // Retry lock acquisition
      lockAcquired = await this.redis.acquireReservationLock(
        restaurantId,
        slotStart,
        ttl,
      );

      if (lockAcquired) {
        this.logger.debug(
          `Lock acquired on retry attempt ${attempt}`,
          { restaurantId, slotStart },
        );
        return true;
      }
    }

    // All retries exhausted
    this.logger.warn(
      `Lock acquisition failed after ${maxRetries} retries`,
      {
        restaurantId,
        slotStart,
        maxRetries,
      },
    );
    return false;
  }

  /**
   * Sleep utility for exponential backoff
   * @param ms Milliseconds to sleep
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Check if an error is a PostgreSQL exclusion constraint violation
   * Story 4.12: Database-level double-booking prevention
   * @param error The error to check
   * @returns true if the error is an exclusion violation (error code 23P01)
   */
  private isExclusionViolation(error: unknown): boolean {
    // Prisma wraps PostgreSQL errors - check for code 23P01 (exclusion_violation)
    if (error && typeof error === 'object') {
      const err = error as Record<string, unknown>;
      // Direct PostgreSQL error
      if (err.code === '23P01') {
        return true;
      }
      // Prisma-wrapped error
      if (err.meta && typeof err.meta === 'object') {
        const meta = err.meta as Record<string, unknown>;
        if (meta.code === '23P01') {
          return true;
        }
      }
      // Check message for exclusion violation
      if (typeof err.message === 'string' && err.message.includes('exclusion')) {
        return true;
      }
    }
    return false;
  }

  /**
   * Invalidate availability cache
   */
  private async invalidateAvailabilityCache(
    restaurantId: string,
    date: string,
  ): Promise<void> {
    await this.redis.invalidateAvailabilityCache(restaurantId, date);
    this.logger.debug(
      `Invalidated availability cache for ${restaurantId} on ${date}`,
    );
  }

  /**
   * Map Prisma reservation to response DTO
   */
  private mapToResponseDto(
    reservation: Reservation & {
      restaurant: { id: string; name: string };
    },
  ): ReservationResponseDto {
    return {
      id: reservation.id,
      confirmationCode: reservation.confirmationCode,
      status: reservation.status,
      restaurant: {
        id: reservation.restaurant.id,
        name: reservation.restaurant.name,
      },
      slotStart: reservation.slotStart.toISOString(),
      slotEnd: reservation.slotEnd.toISOString(),
      partySize: reservation.partySize,
      guestInfo: {
        name: reservation.guestName,
        email: reservation.guestEmail,
        phone: reservation.guestPhone,
      },
      specialRequests: reservation.specialRequests || undefined,
      source: reservation.source,
      createdAt: reservation.createdAt.toISOString(),
      cancelledAt: reservation.cancelledAt?.toISOString(),
      cancelReason: reservation.cancelReason || undefined,
    };
  }

  // ============================================
  // Slot Holding Methods (Story 4.4)
  // ============================================

  /**
   * Hold a time slot during checkout process
   * AC: Slot locked for 3 minutes (180 seconds)
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time
   * @param partySize Number of guests
   * @param sessionId Optional session identifier
   * @returns Hold details if successful
   */
  async holdSlot(
    restaurantId: string,
    slotStart: string,
    partySize: number,
    sessionId?: string,
  ): Promise<{
    restaurantId: string;
    slotStart: string;
    partySize: number;
    holdExpiresAt: string;
    holdDurationSeconds: number;
  }> {
    const HOLD_DURATION_SECONDS = 180; // 3 minutes per Story 4.4 requirements
    const slotDate = new Date(slotStart);

    // Validate slot is in the future
    if (slotDate <= new Date()) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        code: 'SLOT_IN_PAST',
        message: 'Cannot hold a slot in the past',
      });
    }

    // Verify restaurant exists
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        tables: {
          where: {
            isActive: true,
            minCapacity: { lte: partySize },
            capacity: { gte: partySize },
          },
        },
      },
    });

    if (!restaurant) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESTAURANT_NOT_FOUND',
        message: `Restaurant with ID ${restaurantId} not found`,
      });
    }

    // Check if there are tables that can accommodate this party size
    if (restaurant.tables.length === 0) {
      throw new ConflictException({
        statusCode: 409,
        code: 'NO_SUITABLE_TABLES',
        message: 'No tables available for this party size',
      });
    }

    // Verify slot availability before holding
    const isAvailable = await this.verifySlotAvailability(
      restaurantId,
      slotDate,
      partySize,
    );

    if (!isAvailable) {
      throw new ConflictException({
        statusCode: 409,
        code: 'SLOT_NOT_AVAILABLE',
        message: 'This time slot is not available',
      });
    }

    // Acquire the distributed lock
    const lockAcquired = await this.redis.acquireReservationLock(
      restaurantId,
      slotStart,
      HOLD_DURATION_SECONDS,
    );

    if (!lockAcquired) {
      throw new ConflictException({
        statusCode: 409,
        code: 'SLOT_ALREADY_HELD',
        message: 'This time slot is currently being booked by another user',
      });
    }

    // Store session info with the lock if provided
    if (sessionId) {
      const holdInfoKey = `hold:info:${restaurantId}:${slotStart}`;
      await this.redis.setJson(
        holdInfoKey,
        { sessionId, partySize, heldAt: new Date().toISOString() },
        HOLD_DURATION_SECONDS,
      );
    }

    const expiresAt = new Date(Date.now() + HOLD_DURATION_SECONDS * 1000);

    this.logger.log(`Slot held: ${restaurantId} at ${slotStart} for ${HOLD_DURATION_SECONDS}s`);

    return {
      restaurantId,
      slotStart,
      partySize,
      holdExpiresAt: expiresAt.toISOString(),
      holdDurationSeconds: HOLD_DURATION_SECONDS,
    };
  }

  /**
   * Release a held time slot
   * Verifies session ownership before releasing (security fix)
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time
   * @param sessionId Session that must own the hold
   * @returns true if released, false if not held
   * @throws ForbiddenException if session doesn't own the hold
   */
  async releaseSlot(
    restaurantId: string,
    slotStart: string,
    sessionId: string,
  ): Promise<boolean> {
    const holdInfoKey = `hold:info:${restaurantId}:${slotStart}`;

    // Verify session ownership before releasing
    const holdInfo = await this.redis.getJson<{ sessionId: string }>(holdInfoKey);

    if (holdInfo && holdInfo.sessionId !== sessionId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'NOT_HOLD_OWNER',
        message: 'You do not own this slot hold',
      });
    }

    // Release the lock
    const released = await this.redis.releaseReservationLock(restaurantId, slotStart);

    if (released) {
      // Also clean up hold info
      await this.redis.del(holdInfoKey);
      this.logger.log(`Slot released: ${restaurantId} at ${slotStart}`);
    }

    return released;
  }

  /**
   * Extend an existing slot hold
   * Used when user needs more time during checkout flow
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time
   * @param sessionId Session that must own the hold
   * @param additionalSeconds Additional seconds to add to current TTL
   * @returns true if extended, false if hold doesn't exist
   * @throws ForbiddenException if session doesn't own the hold
   */
  async extendSlotHold(
    restaurantId: string,
    slotStart: string,
    sessionId: string,
    additionalSeconds: number = 60,
  ): Promise<boolean> {
    const holdInfoKey = `hold:info:${restaurantId}:${slotStart}`;

    // Verify session ownership before extending
    const holdInfo = await this.redis.getJson<{ sessionId: string }>(holdInfoKey);

    if (!holdInfo) {
      return false; // No hold exists
    }

    if (holdInfo.sessionId !== sessionId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'NOT_HOLD_OWNER',
        message: 'You do not own this slot hold',
      });
    }

    // Extend the lock TTL
    const extended = await this.redis.extendReservationLock(
      restaurantId,
      slotStart,
      additionalSeconds,
    );

    if (extended) {
      // Also extend the hold info TTL
      const updatedHoldInfo = {
        ...holdInfo,
        extendedAt: new Date().toISOString(),
      };
      await this.redis.setJson(holdInfoKey, updatedHoldInfo, additionalSeconds);
      this.logger.log(`Extended slot hold: ${restaurantId} at ${slotStart} by ${additionalSeconds}s`);
    }

    return extended;
  }

  /**
   * Get the hold status of a time slot
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time
   * @param sessionId Optional session to check ownership
   * @returns Hold status information
   */
  async getSlotHoldStatus(
    restaurantId: string,
    slotStart: string,
    sessionId?: string,
  ): Promise<{
    isHeld: boolean;
    remainingSeconds?: number;
    expiresAt?: string;
    isOwnHold: boolean;
  }> {
    const lockKey = `lock:reservation:${restaurantId}:${slotStart}`;
    const holdInfoKey = `hold:info:${restaurantId}:${slotStart}`;

    // Check if slot is held
    const ttl = await this.redis.getClient().ttl(lockKey);
    const isHeld = ttl > 0;

    if (!isHeld) {
      return { isHeld: false, isOwnHold: false };
    }

    // Check if it's our hold
    let isOwnHold = false;
    if (sessionId) {
      const holdInfo = await this.redis.getJson<{ sessionId: string }>(holdInfoKey);
      isOwnHold = holdInfo?.sessionId === sessionId;
    }

    const expiresAt = new Date(Date.now() + ttl * 1000);

    return {
      isHeld: true,
      remainingSeconds: ttl,
      expiresAt: expiresAt.toISOString(),
      isOwnHold,
    };
  }

  /**
   * Find alternative available slots when requested slot is unavailable
   * Searches ±2 hours from requested time
   * Optimized: Single query for all reservations in window, then process in memory
   * @param restaurantId Restaurant UUID
   * @param requestedSlotStart Originally requested slot start time
   * @param partySize Number of guests
   * @param count Maximum number of alternatives to return (default 5)
   * @returns Array of alternative slots with availability info
   */
  async findAlternativeSlots(
    restaurantId: string,
    requestedSlotStart: Date,
    partySize: number,
    count: number = 5,
  ): Promise<Array<{ slotStart: string; slotEnd: string; availableTables: number }>> {
    // Get restaurant with tables
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        tables: {
          where: { isActive: true },
        },
      },
    });

    if (!restaurant) {
      return [];
    }

    // Filter tables that can accommodate this party size
    const suitableTables = restaurant.tables.filter(
      (t) => t.minCapacity <= partySize && t.capacity >= partySize,
    );

    if (suitableTables.length === 0) {
      return [];
    }

    // Search window: ±2 hours from requested time
    const windowStart = new Date(requestedSlotStart);
    windowStart.setHours(windowStart.getHours() - 2);

    const windowEnd = new Date(requestedSlotStart);
    windowEnd.setHours(windowEnd.getHours() + 2);

    // Calculate extended window end to account for slot duration overlap
    const extendedWindowEnd = new Date(windowEnd);
    extendedWindowEnd.setMinutes(extendedWindowEnd.getMinutes() + this.defaultDurationMinutes);

    // OPTIMIZED: Single query to fetch all reservations in the extended window
    // This replaces the N+1 pattern (was up to 8 queries, now 1)
    const existingReservations = await this.prisma.reservation.findMany({
      where: {
        restaurantId,
        status: { in: ['pending', 'confirmed', 'seated'] },
        AND: [
          { slotStart: { lt: extendedWindowEnd } },
          { slotEnd: { gt: windowStart } },
        ],
      },
      select: { slotStart: true, slotEnd: true },
    });

    const alternatives: Array<{ slotStart: string; slotEnd: string; availableTables: number }> = [];
    const slotDuration = this.defaultDurationMinutes;

    // Generate 30-minute slot candidates in the window
    const current = new Date(windowStart);

    while (current < windowEnd && alternatives.length < count) {
      // Skip slots in the past
      if (current > new Date()) {
        // Skip the originally requested slot
        if (current.getTime() !== requestedSlotStart.getTime()) {
          const slotEnd = new Date(current);
          slotEnd.setMinutes(slotEnd.getMinutes() + slotDuration);

          // Count overlapping reservations in memory (no DB query)
          const overlappingCount = existingReservations.filter(
            (r) => r.slotStart < slotEnd && r.slotEnd > current,
          ).length;

          const availableTables = suitableTables.length - overlappingCount;

          if (availableTables > 0) {
            alternatives.push({
              slotStart: current.toISOString(),
              slotEnd: slotEnd.toISOString(),
              availableTables,
            });
          }
        }
      }

      // Move to next 30-minute slot
      current.setMinutes(current.getMinutes() + 30);
    }

    return alternatives;
  }

  // Dashboard configuration constants
  private static readonly NEXT_ARRIVALS_HOURS = 2;
  private static readonly OVERDUE_MINUTES = 15;
  private static readonly MAX_NEXT_ARRIVALS = 10;
  private static readonly DASHBOARD_HIGH_PRIORITY_HOURS = 1;
  private static readonly DASHBOARD_MEDIUM_PRIORITY_HOURS = 4;


  /**
   * Get dashboard overview for a restaurant (Story 7.2)
   * Optimized to use single database query for better performance
   */
  async getDashboardOverview(
    restaurantId: string,
    staffRole?: string,
  ): Promise<DashboardOverviewResponse> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);

    const twoHoursFromNow = new Date(now.getTime() + ReservationService.NEXT_ARRIVALS_HOURS * 60 * 60 * 1000);
    const fifteenMinutesAgo = new Date(now.getTime() - ReservationService.OVERDUE_MINUTES * 60 * 1000);

    // Single optimized query using raw SQL for better performance
    const dashboardStats = await this.prisma.$queryRaw<
      Array<{
        current_covers: bigint;
        pending_reservations: bigint;
        overdue_reservations: bigint;
        total_reservations_today: bigint;
        avg_party_size_today: number | null;
        total_tables: bigint;
      }>
    >`
      SELECT
        COUNT(CASE WHEN r.status = 'seated' THEN 1 END) as current_covers,
        COUNT(CASE WHEN r.status = 'confirmed' AND r.slot_start > ${now} THEN 1 END) as pending_reservations,
        COUNT(CASE WHEN r.status = 'confirmed' AND r.slot_start < ${fifteenMinutesAgo} THEN 1 END) as overdue_reservations,
        COUNT(CASE WHEN r.slot_start >= ${todayStart} AND r.slot_start < ${todayEnd} AND r.status != 'cancelled' THEN 1 END) as total_reservations_today,
        AVG(CASE WHEN r.slot_start >= ${todayStart} AND r.slot_start < ${todayEnd} AND r.status != 'cancelled' THEN r.party_size END) as avg_party_size_today,
        (SELECT COUNT(*) FROM tables t WHERE t.restaurant_id = ${restaurantId} AND t.is_active = true) as total_tables
      FROM reservations r
      WHERE r.restaurant_id = ${restaurantId}
    `;

    const stats = dashboardStats[0];

    // Get next arrivals separately (needed for detailed data)
    const nextArrivals = await this.prisma.reservation.findMany({
      where: {
        restaurantId,
        status: 'confirmed',
        slotStart: {
          gte: now,
          lte: twoHoursFromNow,
        },
      },
      select: {
        id: true,
        slotStart: true,
        partySize: true,
        guestName: true,
        tableId: true,
        status: true,
      },
      orderBy: {
        slotStart: 'asc',
      },
      take: ReservationService.MAX_NEXT_ARRIVALS,
    });

    // Extract values from optimized query
    const currentCovers = Number(stats.current_covers);
    const pendingReservations = Number(stats.pending_reservations);
    const overdueReservations = Number(stats.overdue_reservations);
    const totalReservationsToday = Number(stats.total_reservations_today);
    const avgPartySizeToday = stats.avg_party_size_today ? Number(stats.avg_party_size_today) : 0;
    const totalTables = Number(stats.total_tables);

    // Calculate utilization rate
    const utilizationRate = totalTables > 0 ? Math.min((currentCovers / (totalTables * 4)) * 100, 100) : 0;

    // Format next arrivals with priority and overdue status
    const formattedNextArrivals: UpcomingReservationDto[] = nextArrivals.map(reservation => {
      const reservationTime = new Date(reservation.slotStart);
      const timeDiff = reservationTime.getTime() - now.getTime();
      const hoursDiff = timeDiff / (1000 * 60 * 60);

      let priority: 'high' | 'medium' | 'low';
      if (hoursDiff <= ReservationService.DASHBOARD_HIGH_PRIORITY_HOURS) {
        priority = 'high';
      } else if (hoursDiff <= ReservationService.DASHBOARD_MEDIUM_PRIORITY_HOURS) {
        priority = 'medium';
      } else {
        priority = 'low';
      }

      const isOverdue = reservationTime < fifteenMinutesAgo;

      return {
        id: reservation.id,
        time: reservation.slotStart.toISOString(),
        partySize: reservation.partySize,
        customerName: reservation.guestName,
        tableId: reservation.tableId || undefined,
        status: reservation.status,
        priority,
        isOverdue,
      };
    });

    // Create alerts
    const alerts: DashboardAlertDto[] = [];
    if (overdueReservations > 0) {
      alerts.push({
        id: `overdue-${restaurantId}`,
        type: 'overdue_checkin',
        message: `${overdueReservations} reservation(s) are overdue for check-in`,
        severity: 'high',
      });
    }

    // For managers/admins, add additional alerts
    if (staffRole === 'manager' || staffRole === 'admin') {
      if (utilizationRate > 90) {
        alerts.push({
          id: `capacity-${restaurantId}`,
          type: 'capacity_warning',
          message: 'Restaurant is near capacity',
          severity: 'medium',
        });
      }
    }

    const response: DashboardOverviewResponse = {
      currentCovers,
      pendingReservations,
      waitlistCount: 0, // Placeholder - would come from waitlist service
      nextArrivals: formattedNextArrivals,
      keyMetrics: {
        totalReservationsToday,
        averagePartySize: avgPartySizeToday,
        utilizationRate: Math.round(utilizationRate),
        noShowRate: 0, // Placeholder - would come from analytics service
      },
      alerts,
    };

    return response;
  }

  /**
   * Get reservation by ID (for access validation)
   */
  async getReservationById(id: string): Promise<{ restaurantId: string }> {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id },
      select: { restaurantId: true },
    });

    if (!reservation) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESERVATION_NOT_FOUND',
        message: `Reservation with ID ${id} not found`,
      });
    }

    return reservation;
  }

  /**
   * Update reservation status (staff dashboard)
   * Story 7.4: Confirm/Reject Reservation - AC1, AC2
   */
  async updateReservationStatus(
    reservationId: string,
    dto: UpdateReservationStatusDto,
    restaurantId: string,
    staffId: string,
    staffRole: string,
  ): Promise<ReservationResponseDto> {
    const { action, reason } = dto;

    // Find the reservation and verify it belongs to the restaurant
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        restaurant: {
          select: { id: true, name: true },
        },
      },
    });

    if (!reservation) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESERVATION_NOT_FOUND',
        message: `Reservation with ID ${reservationId} not found`,
      });
    }

    if (reservation.restaurantId !== restaurantId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'RESERVATION_ACCESS_DENIED',
        message: 'You do not have access to this reservation',
      });
    }

    // Validate current status - only pending reservations can be confirmed/rejected
    if (reservation.status !== 'pending') {
      throw new ConflictException({
        statusCode: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: `Cannot ${action} reservation with status '${reservation.status}'. Only pending reservations can be confirmed or rejected.`,
      });
    }

    // Determine new status
    let newStatus: ReservationStatus;
    let confirmedAt: Date | null = null;
    let cancelledAt: Date | null = null;
    let cancelReason: string | null = null;

    if (action === 'confirm') {
      newStatus = 'confirmed';
      confirmedAt = new Date();
    } else if (action === 'reject') {
      if (!reason || reason.trim().length === 0) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'REJECTION_REASON_REQUIRED',
          message: 'Rejection reason is required when rejecting a reservation',
        });
      }
      newStatus = 'cancelled';
      cancelledAt = new Date();
      cancelReason = reason.trim();
    } else {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_ACTION',
        message: 'Action must be either "confirm" or "reject"',
      });
    }

    // Update reservation in transaction
    const updatedReservation = await this.prisma.$transaction(async (tx) => {
      // Update the reservation
      const updated = await tx.reservation.update({
        where: { id: reservationId },
        data: {
          status: newStatus,
          confirmedAt,
          cancelledAt,
          cancelReason,
          updatedAt: new Date(),
        },
        include: {
          restaurant: {
            select: { id: true, name: true },
          },
        },
      });

      // Create audit log entry
      await tx.reservationAuditLog.create({
        data: {
          reservationId,
          staffId,
          previousStatus: reservation.status,
          newStatus,
          action: action as 'confirmed' | 'rejected',
          reason: cancelReason,
          restaurantId,
          metadata: {
            staffRole,
            timestamp: new Date().toISOString(),
            ipAddress: 'dashboard', // Would come from request context
            userAgent: 'dashboard', // Would come from request context
          },
        },
      });

      return updated;
    });

    // Publish event for real-time updates
    if (action === 'confirm') {
      await this.kafka.publishReservationConfirmed(
        createReservationConfirmedEvent({
          reservationId: updatedReservation.id,
          restaurantId: updatedReservation.restaurantId,
          userId: updatedReservation.userId || undefined,
          confirmationCode: updatedReservation.confirmationCode,
          guestInfo: {
            name: updatedReservation.guestName,
            email: updatedReservation.guestEmail,
            phone: updatedReservation.guestPhone,
          },
          slotStart: updatedReservation.slotStart.toISOString(),
          slotEnd: updatedReservation.slotEnd.toISOString(),
          partySize: updatedReservation.partySize,
          confirmedAt: updatedReservation.confirmedAt!.toISOString(),
          staffId,
        }),
      );

      // Notify WebSocket service
      await this.notifyWebSocketService('reservation_confirmed', {
        reservationId: updatedReservation.id,
        restaurantId: updatedReservation.restaurantId,
        reservation: updatedReservation,
        previousStatus: reservation.status,
        newStatus,
        staffId,
      });
    } else {
      await this.kafka.publishReservationCancelled(
        createReservationCancelledEvent({
          reservationId: updatedReservation.id,
          restaurantId: updatedReservation.restaurantId,
          userId: updatedReservation.userId || undefined,
          confirmationCode: updatedReservation.confirmationCode,
          guestInfo: {
            name: updatedReservation.guestName,
            email: updatedReservation.guestEmail,
            phone: updatedReservation.guestPhone,
          },
          slotStart: updatedReservation.slotStart.toISOString(),
          slotEnd: updatedReservation.slotEnd.toISOString(),
          partySize: updatedReservation.partySize,
          cancelledAt: updatedReservation.cancelledAt!.toISOString(),
          cancelReason,
          cancelledBy: 'staff',
        }),
      );

      // Notify WebSocket service
      await this.notifyWebSocketService('reservation_cancelled', {
        reservationId: updatedReservation.id,
        restaurantId: updatedReservation.restaurantId,
        reservation: updatedReservation,
        previousStatus: reservation.status,
        newStatus,
        staffId,
        reason: cancelReason,
      });
    }

    // Trigger guest notification via Notification Service
    try {
      const notificationPayload = {
        userId: updatedReservation.userId,
        reservationId: updatedReservation.id,
        type: action === 'confirm' ? 'CONFIRMATION' : 'CANCELLATION',
        channel: 'EMAIL', // Default to email, could be configurable
        recipient: updatedReservation.guestEmail,
        content: {
          subject: action === 'confirm'
            ? `Reservation Confirmed - ${updatedReservation.confirmationCode}`
            : `Reservation Cancelled - ${updatedReservation.confirmationCode}`,
          guestName: updatedReservation.guestName,
          restaurantName: updatedReservation.restaurant?.name || 'Restaurant',
          date: updatedReservation.slotStart.toISOString().split('T')[0],
          time: updatedReservation.slotStart.toISOString().split('T')[1].substring(0, 5),
          partySize: updatedReservation.partySize,
          confirmationCode: updatedReservation.confirmationCode,
          ...(action === 'reject' && cancelReason && { reason: cancelReason }),
        },
      };

      // Send notification asynchronously (don't block the response)
      setImmediate(async () => {
        try {
          await this.httpService.axiosRef.post(
            `${this.configService.get<string>('NOTIFICATION_SERVICE_URL') || 'http://localhost:3004'}/api/v1/notifications`,
            notificationPayload
          );
        } catch (notificationError) {
          this.logger.error(`Failed to send guest notification for reservation ${updatedReservation.id}:`, notificationError);
          // Don't fail the reservation update if notification fails
        }
      });
    } catch (error) {
      this.logger.error(`Error preparing guest notification for reservation ${updatedReservation.id}:`, error);
      // Don't fail the reservation update if notification preparation fails
    }

    return this.mapToReservationResponse(updatedReservation);
  }

  /**
   * Mark reservation as seated (staff dashboard)
   * Story 7.5: Mark Guest as Seated - AC1, AC2
   */
  async markAsSeated(
    reservationId: string,
    dto: MarkAsSeatedDto,
    restaurantId: string,
    staffId: string,
    staffRole: string,
  ): Promise<ReservationResponseDto> {
    const { tableId } = dto;

    // Find the reservation and verify it belongs to the restaurant
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        restaurant: {
          select: { id: true, name: true },
        },
        table: {
          select: { id: true, name: true, status: true },
        },
      },
    });

    if (!reservation) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RESERVATION_NOT_FOUND',
        message: `Reservation with ID ${reservationId} not found`,
      });
    }

    if (reservation.restaurantId !== restaurantId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'RESERVATION_ACCESS_DENIED',
        message: 'You do not have access to this reservation',
      });
    }

    // Validate current status - only confirmed reservations can be marked as seated
    if (reservation.status !== 'confirmed') {
      throw new ConflictException({
        statusCode: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: `Cannot mark as seated reservation with status '${reservation.status}'. Only confirmed reservations can be marked as seated.`,
      });
    }

    // Validate table assignment if provided
    let targetTable = null;
    if (tableId) {
      targetTable = await this.prisma.table.findUnique({
        where: { id: tableId },
        select: { id: true, name: true, status: true, restaurantId: true },
      });

      if (!targetTable) {
        throw new NotFoundException({
          statusCode: 404,
          code: 'TABLE_NOT_FOUND',
          message: `Table with ID ${tableId} not found`,
        });
      }

      if (targetTable.restaurantId !== restaurantId) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'TABLE_ACCESS_DENIED',
          message: 'You do not have access to this table',
        });
      }

      if (targetTable.status !== 'available') {
        throw new ConflictException({
          statusCode: 409,
          code: 'TABLE_NOT_AVAILABLE',
          message: `Table '${targetTable.name}' is not available (status: ${targetTable.status})`,
        });
      }

      // Check if table has sufficient capacity
      if (targetTable.capacity < reservation.partySize) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'TABLE_CAPACITY_INSUFFICIENT',
          message: `Table '${targetTable.name}' has capacity ${targetTable.capacity} but reservation requires ${reservation.partySize} seats`,
        });
      }
    }

    // Calculate seating delay for analytics
    const confirmedAt = reservation.confirmedAt;
    const seatedAt = new Date();
    const seatingDelayMinutes = confirmedAt
      ? Math.round((seatedAt.getTime() - confirmedAt.getTime()) / (1000 * 60))
      : null;

    // Update reservation and table status in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Update the reservation
      const updatedReservation = await tx.reservation.update({
        where: { id: reservationId },
        data: {
          status: 'seated',
          seatedAt,
          tableId: tableId || reservation.tableId, // Keep existing table if none provided
          updatedAt: new Date(),
        },
        include: {
          restaurant: {
            select: { id: true, name: true },
          },
          table: {
            select: { id: true, name: true },
          },
        },
      });

      // Update table status if table was assigned
      if (tableId && targetTable) {
        await tx.table.update({
          where: { id: tableId },
          data: {
            status: 'occupied',
            updatedAt: new Date(),
          },
        });
      }

      // Create seating analytics record
      await tx.seatingAnalytics.create({
        data: {
          reservationId,
          restaurantId,
          staffId,
          tableId: tableId || reservation.tableId,
          partySize: reservation.partySize,
          confirmedAt,
          seatedAt,
          seatingDelayMinutes,
          createdAt: new Date(),
        },
      });

      // Create audit log entry
      await tx.reservationAuditLog.create({
        data: {
          reservationId,
          staffId,
          previousStatus: reservation.status,
          newStatus: 'seated',
          action: 'seated',
          reason: null,
          restaurantId,
          metadata: {
            staffRole,
            seatedAt: seatedAt.toISOString(),
            tableId: tableId || reservation.tableId,
            seatingDelayMinutes,
            timestamp: new Date().toISOString(),
          },
        },
      });

      return updatedReservation;
    });

    // Publish event for real-time updates
    await this.kafka.publishReservationSeated(
      createReservationSeatedEvent({
        reservationId: result.id,
        restaurantId: result.restaurantId,
        tableId: tableId || result.tableId,
        seatedAt: result.seatedAt!.toISOString(),
        staffId,
        partySize: result.partySize,
      }),
    );

    // Notify WebSocket service
    await this.notifyWebSocketService('reservation_seated', {
      reservationId: result.id,
      restaurantId: result.restaurantId,
      reservation: result,
      previousStatus: reservation.status,
      newStatus: 'seated',
      tableId: tableId || result.tableId,
      seatedAt: result.seatedAt!.toISOString(),
      staffId,
    });

    // TODO: Update table availability cache if implemented

    return this.mapToReservationResponse(result);
  }

  /**
   * Get floor map data for restaurant dashboard
   * Story 7.6: Visual Floor Map - AC1, AC5
   */
  async getFloorMapData(restaurantId: string) {
    // Get all tables for the restaurant with their positions
    const tables = await this.prisma.table.findMany({
      where: {
        restaurantId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        capacity: true,
        location: true,
        status: true,
        positionX: true,
        positionY: true,
        reservations: {
          where: {
            status: { in: ['confirmed', 'seated'] }, // Show confirmed or seated reservations
            tableId: { not: null }, // Must be assigned to this table
            slotStart: {
              lte: new Date(),
            },
            slotEnd: {
              gte: new Date(),
            },
          },
          select: {
            id: true,
            guestName: true,
            guestEmail: true,
            guestPhone: true,
            partySize: true,
            confirmationCode: true,
            status: true,
            slotStart: true,
            slotEnd: true,
          },
          take: 1, // Only the current reservation
          orderBy: {
            slotStart: 'desc',
          },
        },
      },
      orderBy: [
        { positionY: 'asc' },
        { positionX: 'asc' },
      ],
    });

    // Transform the data for the frontend
    const floorMapTables = tables.map(table => {
      const currentReservation = table.reservations[0]; // Get the current reservation if any

      return {
        id: table.id,
        name: table.name,
        capacity: table.capacity,
        status: table.status,
        positionX: table.positionX,
        positionY: table.positionY,
        location: table.location,
        currentReservation: currentReservation ? {
          guestName: currentReservation.guestName,
          partySize: currentReservation.partySize,
          confirmationCode: currentReservation.confirmationCode,
          reservationTime: currentReservation.slotStart.toISOString(),
        } : null,
      };
    });

    return {
      tables: floorMapTables,
    };
  }

  /**
   * Update table status (staff dashboard)
   * Story 7.7: Update Table Status - AC1, AC2, AC3
   */
  async updateTableStatus(
    tableId: string,
    dto: UpdateTableStatusDto,
    restaurantId: string,
    staffId: string,
    staffRole: string,
  ): Promise<any> {
    const { status: newStatus, reason } = dto;

    // Find the table and verify it belongs to the restaurant
    const table = await this.prisma.table.findUnique({
      where: { id: tableId },
      include: {
        reservations: {
          where: {
            OR: [
              { status: 'seated' }, // Currently occupied
              {
                AND: [
                  { status: { in: ['confirmed', 'pending'] } },
                  { slotStart: { gte: new Date() } }, // Upcoming reservations
                  { slotEnd: { gte: new Date() } },
                ],
              },
            ],
          },
          select: {
            id: true,
            status: true,
            guestName: true,
            slotStart: true,
            slotEnd: true,
          },
        },
      },
    });

    if (!table) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TABLE_NOT_FOUND',
        message: `Table with ID ${tableId} not found`,
      });
    }

    if (table.restaurantId !== restaurantId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'TABLE_ACCESS_DENIED',
        message: 'You do not have access to this table',
      });
    }

    const currentStatus = table.status;

    // Validate status transition and check for conflicts
    await this.validateTableStatusTransition(table, currentStatus, newStatus);

    // Update table status in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Update the table status
      const updatedTable = await tx.table.update({
        where: { id: tableId },
        data: {
          status: newStatus,
          updatedAt: new Date(),
        },
        select: {
          id: true,
          name: true,
          status: true,
          updatedAt: true,
        },
      });

      // Create audit log entry
      await tx.tableStatusChange.create({
        data: {
          tableId,
          restaurantId,
          staffId,
          previousStatus: currentStatus,
          newStatus,
          reason,
        },
      });

      return updatedTable;
    });

    // Publish event for real-time updates
    await this.kafka.publishTableStatusChanged(
      createTableStatusChangedEvent({
        tableId: result.id,
        restaurantId,
        previousStatus: currentStatus,
        newStatus,
        staffId,
      }),
    );

    // Notify WebSocket service
    await this.notifyWebSocketService('table_status_changed', {
      tableId: result.id,
      restaurantId,
      oldStatus: currentStatus,
      newStatus,
      staffId,
    });

    return result;
  }

  /**
   * Validate table status transition and check for conflicts
   */
  private async validateTableStatusTransition(
    table: any,
    currentStatus: string,
    newStatus: string,
  ): Promise<void> {
    // Allow any transition from out_of_service
    if (currentStatus === 'out_of_service') {
      return;
    }

    // Check for conflicts when trying to make table available
    if (newStatus === 'available') {
      if (table.reservations.some((r: any) => r.status === 'seated')) {
        throw new ConflictException({
          statusCode: 409,
          code: 'TABLE_HAS_ACTIVE_RESERVATION',
          message: `Cannot mark table as available - it has active seated reservations`,
        });
      }

      if (currentStatus === 'reserved' && table.reservations.some((r: any) => r.status !== 'seated')) {
        throw new ConflictException({
          statusCode: 409,
          code: 'TABLE_HAS_UPCOMING_RESERVATIONS',
          message: `Cannot mark reserved table as available - it has upcoming reservations`,
        });
      }
    }

    // Validate specific transitions
    const validTransitions: Record<string, string[]> = {
      available: ['occupied', 'reserved', 'out_of_service'],
      occupied: ['available', 'out_of_service'], // Only if no active reservation (checked above)
      reserved: ['available', 'out_of_service'], // Only if no conflicts (checked above)
      out_of_service: ['available', 'occupied', 'reserved'], // Always allowed
    };

    if (!validTransitions[currentStatus]?.includes(newStatus)) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_STATUS_TRANSITION',
        message: `Cannot change table status from '${currentStatus}' to '${newStatus}'`,
      });
    }
  }
}
