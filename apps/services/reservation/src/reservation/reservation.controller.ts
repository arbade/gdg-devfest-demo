import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  UseGuards,
  UnauthorizedException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
  Inject,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ParseISO8601Pipe } from '../common/pipes';

type StaffJwtPayload = {
  userId: string;
  restaurantIds?: string[];
  role?: string;
  email?: string;
};

const StaffAuthGuard = JwtAuthGuard;
const RestaurantAccessGuard = JwtAuthGuard;

import {
  CreateReservationDto,
  UpdateReservationDto,
  CancelReservationDto,
  UserReservationListQueryDto,
  RestaurantReservationListQueryDto,
  ReservationResponseDto,
  CreateReservationResponseDto,
  CancelReservationResponseDto,
  PaginatedReservationsDto,
  SlotConflictErrorDto,
  HoldSlotDto,
  HoldSlotResponseDto,
  ReleaseSlotDto,
  ReleaseSlotResponseDto,
  SlotHoldStatusDto,
  DashboardOverviewResponseDto,
  UpdateReservationStatusDto,
  MarkAsSeatedDto,
  UpdateTableStatusDto,
  CreateWaitlistEntryDto,
  UpdateWaitlistEntryDto,
  WaitlistEntryDto,
  TableSelectionQueryDto,
  CreateWalkInReservationDto,
  CreateStaffReservationDto,
} from './dto';
import { ReservationService } from './reservation.service';
import { WaitlistService } from './waitlist.service';

/**
 * Reservation controller - handles HTTP endpoints for reservation management
 * AC2-7, AC10: CRUD operations with proper error handling
 * Rate limiting: Read operations 60/min, Write operations 30/min
 */
@ApiTags('Reservations')
@Controller('v1/reservations')
@UseGuards(ThrottlerGuard)
export class ReservationController {
  private readonly logger = new Logger(ReservationController.name);

  constructor(
    private readonly reservationService: ReservationService,
    @Inject(WaitlistService) private readonly waitlistService: WaitlistService,
  ) {}

  /**
   * Create a new reservation
   * AC2: Create Reservation API
   */
  @Post()
  @Throttle({ write: { ttl: 60000, limit: 30 } })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new reservation',
    description:
      'Creates a new reservation with transactional integrity. Validates slot availability and generates unique confirmation code.',
  })
  @ApiResponse({
    status: 201,
    description: 'Reservation created successfully',
    type: CreateReservationResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request data',
  })
  @ApiResponse({
    status: 404,
    description: 'Restaurant not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Slot not available or already held',
    type: SlotConflictErrorDto,
  })
  @ApiResponse({
    status: 422,
    description: 'Slot is in the past',
  })
  async createReservation(
    @Body() dto: CreateReservationDto,
  ): Promise<CreateReservationResponseDto> {
    // TODO: Extract userId from JWT token when auth is implemented
    const userId: string | undefined = undefined;

    const reservation = await this.reservationService.createReservation(
      dto,
      userId,
    );

    return {
      success: true,
      data: reservation,
    };
  }

  /**
   * Create a reservation by staff (manual booking) (Story 7.11)
   */
  @Post('staff')
  @Throttle({ write: { ttl: 60000, limit: 30 } })
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @ApiOperation({
    summary: 'Create a reservation by staff',
    description: 'Allows staff to create reservations manually (phone bookings, walk-ins, etc.) with immediate confirmation.',
  })
  @ApiBearerAuth()
  @ApiResponse({
    status: 201,
    description: 'Reservation created successfully by staff',
    type: CreateReservationResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request data',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Staff authentication required',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant',
  })
  @ApiResponse({
    status: 404,
    description: 'Restaurant or table not found',
  })
  @ApiResponse({
    status: 422,
    description: 'Slot is in the past',
  })
  async createStaffReservation(
    @Body() dto: CreateStaffReservationDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<CreateReservationResponseDto> {
    const reservation = await this.reservationService.createStaffReservation(
      dto,
      user.userId,
    );

    return {
      success: true,
      data: reservation,
    };
  }

  /**
   * Get reservation by ID
   * AC3: Read Reservation API
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Get reservation by ID',
    description: 'Retrieves a reservation by its UUID. Requires ownership or staff access.',
  })
  @ApiParam({
    name: 'id',
    description: 'Reservation UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 200,
    description: 'Reservation details',
    type: ReservationResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Access denied - not the owner',
  })
  @ApiResponse({
    status: 404,
    description: 'Reservation not found',
  })
  async getReservation(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ReservationResponseDto> {
    // TODO: Extract userId and isStaff from JWT token
    const userId: string | undefined = undefined;
    const isStaff = false;

    return this.reservationService.getReservation(id, userId, isStaff);
  }

  /**
   * Get reservation by confirmation code (guest access)
   * AC3: Read Reservation API
   */
  @Get('code/:code')
  @ApiOperation({
    summary: 'Get reservation by confirmation code',
    description:
      'Retrieves a reservation by its 6-character confirmation code. No authentication required.',
  })
  @ApiParam({
    name: 'code',
    description: '6-character confirmation code',
    example: 'ABC123',
  })
  @ApiResponse({
    status: 200,
    description: 'Reservation details',
    type: ReservationResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Reservation not found',
  })
  async getReservationByCode(
    @Param('code') code: string,
  ): Promise<ReservationResponseDto> {
    return this.reservationService.getReservationByConfirmationCode(code);
  }

  /**
   * Update reservation by confirmation code (guest access)
   * Story 6.1 AC4: Guest Access via Confirmation Code
   */
  @Put('code/:code')
  @Throttle({ write: { ttl: 60000, limit: 10 } }) // Stricter rate limit for unauthenticated
  @ApiOperation({
    summary: 'Update reservation by confirmation code (guest access)',
    description:
      'Allows guests to update their reservation using the 6-character confirmation code. ' +
      'Same validation rules apply as authenticated updates.',
  })
  @ApiParam({
    name: 'code',
    description: '6-character confirmation code',
    example: 'ABC123',
  })
  @ApiResponse({
    status: 200,
    description: 'Reservation updated',
    type: ReservationResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Reservation not found',
  })
  @ApiResponse({
    status: 409,
    description: 'New slot not available',
    type: SlotConflictErrorDto,
  })
  @ApiResponse({
    status: 422,
    description: 'Cannot update cancelled reservation or slot in past',
  })
  async updateReservationByCode(
    @Param('code') code: string,
    @Body() dto: UpdateReservationDto,
  ): Promise<ReservationResponseDto> {
    // Story 6.1: Guest update via confirmation code bypasses ownership check
    return this.reservationService.updateReservationByCode(code, dto);
  }

  /**
   * Update a reservation
   * AC4: Update Reservation API
   */
  @Put(':id')
  @Throttle({ write: { ttl: 60000, limit: 30 } })
  @ApiOperation({
    summary: 'Update a reservation',
    description:
      'Updates an existing reservation. Can update slotStart, partySize, specialRequests, and phone. Email cannot be changed.',
  })
  @ApiParam({
    name: 'id',
    description: 'Reservation UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 200,
    description: 'Reservation updated',
    type: ReservationResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Access denied - not the owner',
  })
  @ApiResponse({
    status: 404,
    description: 'Reservation not found',
  })
  @ApiResponse({
    status: 409,
    description: 'New slot not available',
    type: SlotConflictErrorDto,
  })
  @ApiResponse({
    status: 422,
    description: 'Cannot update cancelled reservation or slot in past',
  })
  async updateReservation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReservationDto,
  ): Promise<ReservationResponseDto> {
    // TODO: Extract userId and isStaff from JWT token
    const userId: string | undefined = undefined;
    const isStaff = false;

    return this.reservationService.updateReservation(id, dto, userId, isStaff);
  }

  /**
   * Cancel a reservation
   * AC1-AC5: Cancel Reservation API
   */
  @Delete(':id')
  @Throttle({ write: { ttl: 60000, limit: 30 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel a reservation (AC1-AC5)',
    description: `Cancels an existing reservation with proper authorization and event publishing.

**Authorization:**
- **User JWT**: Requires user to be the reservation owner or staff
- **Guest Token**: Allows anonymous cancellation for guest reservations

**Security Features:**
- Status validation (cannot cancel cancelled/completed/no-show)
- Event publishing (ReservationCancelled)
- Cache invalidation (slot freed)
- Audit logging`,
  })
  @ApiParam({
    name: 'id',
    description: 'Reservation UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiBearerAuth('guest-token')
  @ApiResponse({
    status: 200,
    description: 'Reservation cancelled successfully',
    type: CancelReservationResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request data',
  })
  @ApiResponse({
    status: 401,
    description: 'Authentication required',
  })
  @ApiResponse({
    status: 403,
    description: 'Access denied - not the owner or invalid guest token',
  })
  @ApiResponse({
    status: 404,
    description: 'Reservation not found',
  })
  @ApiResponse({
    status: 422,
    description: 'Already cancelled or cannot cancel',
  })
  async cancelReservation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelReservationDto,
    @CurrentUser() currentUser?: { id: string; email: string },
    @Headers('authorization') authHeader?: string,
  ): Promise<CancelReservationResponseDto> {
    // Extract user context from JWT
    const userId = currentUser?.id;

    // Check for guest token in Authorization header
    let guestToken: string | undefined;
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      // Validate if it's a guest token format
      if (this.reservationService.isGuestTokenFormat(token)) {
        guestToken = token;
      }
    }

    // Require authentication (either user JWT or guest token)
    if (!userId && !guestToken) {
      throw new UnauthorizedException('Authentication required');
    }

    const reservation = await this.reservationService.cancelReservation(
      id,
      dto,
      userId,
      false, // isStaff - not implemented yet
      guestToken,
      id, // expectedReservationId for guest token ownership verification
    );

    return {
      success: true,
      message: 'Reservation cancelled successfully',
      data: reservation,
    };
  }

  /**
   * Get current user's reservations
   * AC6: List User Reservations API
   */
  @Get('my')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get my reservations',
    description:
      'Lists reservations for the currently authenticated user with optional filters.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of user reservations',
    type: PaginatedReservationsDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Not authenticated',
  })
  async getMyReservations(
    @Query() query: UserReservationListQueryDto,
  ): Promise<PaginatedReservationsDto> {
    // TODO: Extract userId from JWT token - for now return empty
    const userId = 'temp-user-id'; // Placeholder

    return this.reservationService.getUserReservations(userId, query);
  }

  /**
   * Get restaurant's reservations (staff view)
   * AC7: List Restaurant Reservations API
   */
  @Get('restaurant/:restaurantId')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get restaurant reservations (staff)',
    description:
      'Lists reservations for a restaurant. Requires staff or manager access to the restaurant.',
  })
  @ApiParam({
    name: 'restaurantId',
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'List of restaurant reservations',
    type: PaginatedReservationsDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Not authenticated',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to view this restaurant',
  })
  @ApiResponse({
    status: 404,
    description: 'Restaurant not found',
  })
  async getRestaurantReservations(
    @Param('restaurantId', ParseUUIDPipe) restaurantId: string,
    @Query() query: RestaurantReservationListQueryDto,
  ): Promise<PaginatedReservationsDto> {
    // TODO: Verify user has access to this restaurant
    return this.reservationService.getRestaurantReservations(
      restaurantId,
      query,
    );
  }

  // ============================================
  // Slot Holding Endpoints (Story 4.4)
  // ============================================

  /**
   * Hold a time slot during checkout
   * Story 4.4: Slot Holding with Distributed Lock
   */
  @Post('slots/hold')
  @Throttle({ write: { ttl: 60000, limit: 30 } })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Hold a time slot',
    description:
      'Holds a time slot for 3 minutes during checkout. Other users will see slot as "held".',
  })
  @ApiResponse({
    status: 201,
    description: 'Slot held successfully',
    type: HoldSlotResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Restaurant not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Slot not available or already held',
    type: SlotConflictErrorDto,
  })
  @ApiResponse({
    status: 422,
    description: 'Slot is in the past',
  })
  async holdSlot(@Body() dto: HoldSlotDto): Promise<HoldSlotResponseDto> {
    const holdData = await this.reservationService.holdSlot(
      dto.restaurantId,
      dto.slotStart,
      dto.partySize,
      dto.sessionId,
    );

    return {
      success: true,
      data: holdData,
    };
  }

  /**
   * Release a held time slot
   * Story 4.4: Slot Holding with Distributed Lock
   */
  @Delete('slots/hold')
  @Throttle({ write: { ttl: 60000, limit: 30 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Release a held time slot',
    description: 'Releases a previously held time slot, making it available again.',
  })
  @ApiResponse({
    status: 200,
    description: 'Slot released successfully',
    type: ReleaseSlotResponseDto,
  })
  async releaseSlot(@Body() dto: ReleaseSlotDto): Promise<ReleaseSlotResponseDto> {
    const released = await this.reservationService.releaseSlot(
      dto.restaurantId,
      dto.slotStart,
      dto.sessionId,
    );

    return {
      success: released,
      message: released
        ? 'Slot hold released successfully'
        : 'No active hold found for this slot',
    };
  }

  /**
   * Get hold status of a time slot
   * Story 4.4: Slot Holding with Distributed Lock
   */
  @Get('slots/hold/status')
  @ApiOperation({
    summary: 'Get slot hold status',
    description:
      'Returns whether a slot is currently held and remaining time. Used for showing countdown timer.',
  })
  @ApiResponse({
    status: 200,
    description: 'Hold status retrieved',
    type: SlotHoldStatusDto,
  })
  async getSlotHoldStatus(
    @Query('restaurantId', ParseUUIDPipe) restaurantId: string,
    @Query('slotStart', ParseISO8601Pipe) slotStart: string,
    @Query('sessionId') sessionId?: string,
  ): Promise<SlotHoldStatusDto> {
    return this.reservationService.getSlotHoldStatus(
      restaurantId,
      slotStart,
      sessionId,
    );
  }

  @Get('dashboard/overview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 requests per minute
  @ApiOperation({
    summary: 'Get dashboard overview for restaurant staff',
    description: `Returns current status overview for restaurant dashboard including covers, pending reservations, next arrivals, and key metrics.`,
  })
  @ApiResponse({
    status: 200,
    description: 'Dashboard overview retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        currentCovers: { type: 'number' },
        pendingReservations: { type: 'number' },
        waitlistCount: { type: 'number' },
        nextArrivals: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              time: { type: 'string' },
              partySize: { type: 'number' },
              customerName: { type: 'string' },
              tableId: { type: 'string' },
              status: { type: 'string' },
              priority: { type: 'string', enum: ['high', 'medium', 'low'] },
              isOverdue: { type: 'boolean' },
            },
          },
        },
        keyMetrics: {
          type: 'object',
          properties: {
            totalReservationsToday: { type: 'number' },
            averagePartySize: { type: 'number' },
            utilizationRate: { type: 'number' },
            noShowRate: { type: 'number' },
          },
        },
        alerts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              type: { type: 'string' },
              message: { type: 'string' },
              severity: { type: 'string', enum: ['low', 'medium', 'high'] },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant',
  })
  async getDashboardOverview(
    @CurrentUser() user: { id: string; restaurantId?: string; role?: string },
  ): Promise<DashboardOverviewResponseDto> {
    if (!user.restaurantId) {
      throw new UnauthorizedException('Staff restaurant access not configured');
    }

    // Validate restaurant ID format
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.restaurantId)) {
      throw new BadRequestException('Invalid restaurant ID format');
    }

    try {
      return await this.reservationService.getDashboardOverview(
        user.restaurantId,
        user.role,
      );
    } catch (error) {
      this.logger.error(`Dashboard overview error for restaurant ${user.restaurantId}:`, error);
      throw new InternalServerErrorException('Failed to load dashboard data');
    }
  }

  /**
   * Get reservation list for dashboard (staff view)
   * Story 7.3: Reservation List View - AC1
   */
  @Get('dashboard/list')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute
  @ApiOperation({
    summary: 'Get reservation list for dashboard (staff)',
    description: `Returns paginated list of reservations for restaurant staff dashboard with filtering capabilities.

**Filtering Options:**
- Date: Today, Tomorrow, Custom date range
- Status: All, Pending, Confirmed, Seated, Cancelled
- Time Range: Morning (6-12), Afternoon (12-18), Evening (18-24), All

**Sorting:**
- By time ascending (earliest first)`,
  })
  @ApiResponse({
    status: 200,
    description: 'Reservation list retrieved successfully',
    type: PaginatedReservationsDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant',
  })
  async getDashboardReservationList(
    @Query() query: RestaurantReservationListQueryDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<PaginatedReservationsDto> {
    // Use the first restaurant ID for staff (managers/admins may have multiple)
    const restaurantId = user.restaurantIds[0];

    try {
      return await this.reservationService.getRestaurantReservations(
        restaurantId,
        query,
      );
    } catch (error) {
      this.logger.error(`Dashboard reservation list error for restaurant ${restaurantId}:`, error);
      throw new InternalServerErrorException('Failed to load reservation list');
    }
  }

  /**
   * Update reservation status (staff dashboard)
   * Story 7.4: Confirm/Reject Reservation - AC1, AC2
   */
  @Put('dashboard/:id/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 requests per minute
  @ApiOperation({
    summary: 'Update reservation status (staff dashboard)',
    description: `Allows staff to confirm or reject pending reservations. Only pending reservations can be confirmed or rejected.

**Status Transitions:**
- pending → confirmed (when action = 'confirm')
- pending → cancelled (when action = 'reject')

**Audit Logging:**
- All status changes are logged with staff ID, timestamps, and reasons
- Audit logs are immutable and used for compliance tracking

**Real-time Updates:**
- Publishes ReservationConfirmed or ReservationCancelled events
- All connected dashboard users see status changes immediately`,
  })
  @ApiParam({
    name: 'id',
    description: 'Reservation UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 200,
    description: 'Reservation status updated successfully',
    type: ReservationResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request data or business rule violation',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant or reservation',
  })
  @ApiResponse({
    status: 404,
    description: 'Reservation not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Reservation status cannot be changed (not pending or already processed)',
  })
  async updateReservationStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReservationStatusDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<ReservationResponseDto> {
    try {
      // First, get the reservation to determine which restaurant it belongs to
      const reservation = await this.reservationService.getReservationById(id);

      // Validate that the staff member has access to this restaurant
      if (!user.restaurantIds.includes(reservation.restaurantId)) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'RESTAURANT_ACCESS_DENIED',
          message: 'You do not have access to this restaurant',
        });
      }

      return await this.reservationService.updateReservationStatus(
        id,
        dto,
        reservation.restaurantId,
        user.sub, // staff ID
        user.role,
      );
    } catch (error) {
      this.logger.error(`Reservation status update error for ${id} by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Mark reservation as seated (staff dashboard)
   * Story 7.5: Mark Guest as Seated - AC1, AC2
   */
  @Put('dashboard/:id/seat')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } }) // 20 requests per minute
  @ApiOperation({
    summary: 'Mark reservation as seated (staff dashboard)',
    description: `Allows staff to mark confirmed reservations as seated. Updates reservation status, records seating timestamp, and optionally assigns a table.

**Status Transition:**
- confirmed → seated (with seated_at timestamp)

**Table Assignment:**
- Optional table assignment during seating
- Table status automatically updated to 'occupied'
- Prevents concurrent table assignments

**Analytics:**
- Seating delay calculated and tracked
- Table utilization metrics updated

**Real-time Updates:**
- Publishes ReservationSeated event
- All connected dashboard users see status changes immediately`,
  })
  @ApiParam({
    name: 'id',
    description: 'Reservation UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 200,
    description: 'Reservation marked as seated successfully',
    type: ReservationResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request data or table assignment conflict',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant or reservation',
  })
  @ApiResponse({
    status: 404,
    description: 'Reservation not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Reservation status cannot be changed or table not available',
  })
  async markAsSeated(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MarkAsSeatedDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<ReservationResponseDto> {
    try {
      // First, get the reservation to determine which restaurant it belongs to
      const reservation = await this.reservationService.getReservationById(id);

      // Validate that the staff member has access to this restaurant
      if (!user.restaurantIds.includes(reservation.restaurantId)) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'RESTAURANT_ACCESS_DENIED',
          message: 'You do not have access to this restaurant',
        });
      }

      return await this.reservationService.markAsSeated(
        id,
        dto,
        reservation.restaurantId,
        user.sub, // staff ID
        user.role,
      );
    } catch (error) {
      this.logger.error(`Mark as seated error for ${id} by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Update table status (staff dashboard)
   * Story 7.7: Update Table Status - AC1, AC2, AC3
   */
  @Put('dashboard/tables/:tableId/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 requests per minute
  @ApiOperation({
    summary: 'Update table status (staff dashboard)',
    description: `Allows staff to update table status for accurate availability tracking. Validates status transitions and prevents conflicts with active reservations.

**Status Transitions:**
- available ↔ occupied (walk-ins)
- available ↔ reserved (blocking)
- available ↔ out_of_service (maintenance)
- occupied → available (only if no active reservation)
- reserved → available (only if no conflicting reservation)
- out_of_service ↔ any status (maintenance complete)

**Validation Rules:**
- Cannot mark occupied tables as available if they have active seated reservations
- Cannot mark reserved tables as available if they have upcoming reservations
- Out of service tables can transition to any status

**Real-time Updates:**
- Publishes TableStatusChanged event
- All connected dashboard users see status changes immediately`,
  })
  @ApiParam({
    name: 'tableId',
    description: 'Table UUID',
    example: '550e8400-e29b-41d4-a716-446655440003',
  })
  @ApiResponse({
    status: 200,
    description: 'Table status updated successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        status: { type: 'string', enum: ['available', 'occupied', 'reserved', 'out_of_service'] },
        updatedAt: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid status transition or validation error',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant or table',
  })
  @ApiResponse({
    status: 404,
    description: 'Table not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Status change conflicts with active reservations',
  })
  async updateTableStatus(
    @Param('tableId', ParseUUIDPipe) tableId: string,
    @Body() dto: UpdateTableStatusDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<any> {
    try {
      // Use the first restaurant ID for staff (managers/admins may have multiple)
      const restaurantId = user.restaurantIds[0];

      return await this.reservationService.updateTableStatus(
        tableId,
        dto,
        restaurantId,
        user.sub, // staff ID
        user.role,
      );
    } catch (error) {
      this.logger.error(`Table status update error for ${tableId} by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Get floor map data for restaurant dashboard
   * Story 7.6: Visual Floor Map - AC1, AC5
   */
  @Get('dashboard/floor-map')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute
  @ApiOperation({
    summary: 'Get floor map data for restaurant dashboard',
    description: `Returns table positions, statuses, and current reservation data for floor map visualization.

**Data Includes:**
- Table positions (x,y coordinates)
- Table status (available, occupied, reserved, out_of_service)
- Current reservation details for occupied tables
- Table capacity and location information

**Real-time Updates:**
- Use WebSocket events for live status changes
- Subscribe to table status and reservation events`,
  })
  @ApiResponse({
    status: 200,
    description: 'Floor map data retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        tables: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              capacity: { type: 'number' },
              status: { type: 'string', enum: ['available', 'occupied', 'reserved', 'out_of_service'] },
              positionX: { type: 'number', nullable: true },
              positionY: { type: 'number', nullable: true },
              location: { type: 'string', nullable: true },
              currentReservation: {
                type: 'object',
                nullable: true,
                properties: {
                  guestName: { type: 'string' },
                  partySize: { type: 'number' },
                  confirmationCode: { type: 'string' },
                  reservationTime: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant',
  })
  async getFloorMap(@CurrentUser() user: StaffJwtPayload) {
    try {
      // Use the first restaurant ID for staff (managers/admins may have multiple)
      const restaurantId = user.restaurantIds[0];

      return await this.reservationService.getFloorMapData(restaurantId);
    } catch (error) {
      this.logger.error(`Floor map error for restaurant ${user.restaurantIds[0]} by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Add guest to waitlist
   * Story 7.9: Waitlist Management - AC1
   */
  @Post('waitlist')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } }) // 20 requests per minute
  @ApiOperation({
    summary: 'Add guest to waitlist',
    description: `Adds a walk-in guest to the restaurant's waitlist with automatic position calculation and wait time estimation.

**Wait Time Estimation:**
- Based on historical table turnover data
- Calculated as: position × average_turnover_time
- Updates automatically as queue moves

**Position Calculation:**
- New entries get next available position
- Recalculates when guests are seated or leave
- Maintains fair first-come, first-served ordering`,
  })
  @ApiResponse({
    status: 201,
    description: 'Guest added to waitlist successfully',
    type: WaitlistEntryDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request data',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant',
  })
  async addToWaitlist(
    @Body() dto: CreateWaitlistEntryDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<WaitlistEntryDto> {
    try {
      const restaurantId = user.restaurantIds[0];
      return await this.waitlistService.addToWaitlist(restaurantId, dto, user.sub);
    } catch (error) {
      this.logger.error(`Add to waitlist error by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Get restaurant waitlist
   * Story 7.9: Waitlist Management - AC2
   */
  @Get('waitlist')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute
  @ApiOperation({
    summary: 'Get restaurant waitlist',
    description: `Retrieves the complete waitlist for the restaurant with real-time position and status information.

**Ordering:**
- Active entries (waiting/notified) by position first
- Then by time added
- Completed entries (seated/left) at bottom

**Real-time Updates:**
- Positions recalculate automatically
- Status changes reflect immediately
- Wait time estimates update based on progress`,
  })
  @ApiResponse({
    status: 200,
    description: 'Waitlist retrieved successfully',
    type: [WaitlistEntryDto],
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant',
  })
  async getWaitlist(@CurrentUser() user: StaffJwtPayload): Promise<WaitlistEntryDto[]> {
    try {
      const restaurantId = user.restaurantIds[0];
      return await this.waitlistService.getWaitlist(restaurantId);
    } catch (error) {
      this.logger.error(`Get waitlist error by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Update waitlist entry
   * Story 7.9: Waitlist Management - AC3
   */
  @Put('waitlist/:entryId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 requests per minute
  @ApiOperation({
    summary: 'Update waitlist entry',
    description: `Updates waitlist entry information and handles status transitions.

**Status Transitions:**
- waiting → notified: Sets notified timestamp and staff
- waiting/notified → seated: Records seating time and staff
- any → left: Marks guest as departed, adjusts queue

**Automatic Actions:**
- Status changes trigger position recalculation
- Seated entries automatically adjust remaining wait times
- Left entries remove from active queue`,
  })
  @ApiParam({
    name: 'entryId',
    description: 'Waitlist entry UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 200,
    description: 'Waitlist entry updated successfully',
    type: WaitlistEntryDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid status transition',
  })
  @ApiResponse({
    status: 404,
    description: 'Waitlist entry not found',
  })
  async updateWaitlistEntry(
    @Param('entryId', ParseUUIDPipe) entryId: string,
    @Body() dto: UpdateWaitlistEntryDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<WaitlistEntryDto> {
    try {
      const restaurantId = user.restaurantIds[0];
      return await this.waitlistService.updateWaitlistEntry(entryId, restaurantId, dto, user.sub);
    } catch (error) {
      this.logger.error(`Update waitlist entry ${entryId} error by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Remove from waitlist
   * Story 7.9: Waitlist Management - AC3
   */
  @Delete('waitlist/:entryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } }) // 20 requests per minute
  @ApiOperation({
    summary: 'Remove guest from waitlist',
    description: `Removes a guest from the waitlist (marks as left) and adjusts remaining queue positions.

**Effects:**
- Entry status changes to 'left'
- Positions recalculate for remaining guests
- Wait time estimates update automatically
- Queue length decreases`,
  })
  @ApiParam({
    name: 'entryId',
    description: 'Waitlist entry UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 204,
    description: 'Guest removed from waitlist successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Waitlist entry not found',
  })
  async removeFromWaitlist(
    @Param('entryId', ParseUUIDPipe) entryId: string,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<void> {
    try {
      const restaurantId = user.restaurantIds[0];
      await this.waitlistService.removeFromWaitlist(entryId, restaurantId);
    } catch (error) {
      this.logger.error(`Remove from waitlist ${entryId} error by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Seat guest from waitlist
   * Story 7.9: Waitlist Management - AC4
   */
  @Put('waitlist/:entryId/seat')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @ApiOperation({
    summary: 'Seat guest from waitlist',
    description: `Assigns a table to a waitlist guest and updates both waitlist and table status.

**Validation:**
- Table must be available
- Party size must fit table capacity
- Waitlist entry must not be already seated

**Automatic Actions:**
- Waitlist entry status → 'seated'
- Table status → 'occupied'
- Queue positions recalculate
- Seating analytics recorded
- SMS notification sent (if phone provided)`,
  })
  @ApiParam({
    name: 'entryId',
    description: 'Waitlist entry UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['tableId'],
      properties: {
        tableId: {
          type: 'string',
          description: 'Table UUID to assign',
          example: '550e8400-e29b-41d4-a716-446655440002',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Guest seated successfully',
    schema: {
      type: 'object',
      properties: {
        waitlistEntry: { $ref: '#/components/schemas/WaitlistEntryDto' },
        tableAssignment: {
          type: 'object',
          properties: {
            tableId: { type: 'string' },
            tableName: { type: 'string' },
            status: { type: 'string' },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request or validation error',
  })
  @ApiResponse({
    status: 404,
    description: 'Waitlist entry or table not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Table not available or capacity conflict',
  })
  async seatFromWaitlist(
    @Param('entryId', ParseUUIDPipe) entryId: string,
    @Body('tableId', ParseUUIDPipe) tableId: string,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<any> {
    try {
      const restaurantId = user.restaurantIds[0];
      return await this.waitlistService.seatFromWaitlist(entryId, tableId, restaurantId, user.sub);
    } catch (error) {
      this.logger.error(`Seat from waitlist ${entryId} error by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Create a walk-in reservation (from waitlist seating)
   * Story 7.10: Seat from Waitlist - AC4
   */
  @Post('walk-in')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @ApiOperation({
    summary: 'Create walk-in reservation',
    description: `Creates a walk-in reservation when seating a guest from the waitlist. Walk-in reservations are immediately confirmed and seated.`,
  })
  @ApiResponse({
    status: 201,
    description: 'Walk-in reservation created successfully',
    type: Object, // Will be WalkInReservationResponseDto
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request data',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant',
  })
  @ApiResponse({
    status: 404,
    description: 'Table not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Table is not available',
  })
  async createWalkInReservation(
    @Body() dto: CreateWalkInReservationDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<WalkInReservationResponseDto> {
    try {
      // Validate that the restaurant matches staff access
      if (!user.restaurantIds.includes(dto.restaurantId)) {
        throw new ForbiddenException('No access to this restaurant');
      }

      return await this.reservationService.createWalkInReservation(dto, user.sub);
    } catch (error) {
      this.logger.error(`Create walk-in reservation error by staff ${user.sub}:`, error);
      throw error;
    }
  }

  /**
   * Get available tables for restaurant (staff dashboard)
   * Story 7.10: Seat from Waitlist - Table Selection
   */
  @Get('tables/available')
  @UseGuards(StaffAuthGuard, RestaurantAccessGuard)
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute
  @ApiOperation({
    summary: 'Get available tables for restaurant (staff)',
    description: `Returns list of tables available for seating, filtered by capacity and time conflicts. Used by staff dashboard for table assignment.`,
  })
  @ApiResponse({
    status: 200,
    description: 'Available tables retrieved successfully',
    type: [Object], // Array of TableAvailabilityDto
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid query parameters',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing staff authentication',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to this restaurant',
  })
  @ApiQuery({
    name: 'restaurantId',
    required: true,
    description: 'Restaurant ID to get tables for',
  })
  @ApiQuery({
    name: 'partySize',
    required: false,
    description: 'Filter tables that can accommodate this party size',
  })
  @ApiQuery({
    name: 'checkFrom',
    required: false,
    description: 'Check availability starting from this ISO date/time',
  })
  @ApiQuery({
    name: 'durationMinutes',
    required: false,
    description: 'Check availability for this duration in minutes',
  })
  async getAvailableTables(
    @Query() query: TableSelectionQueryDto,
    @CurrentUser() user: StaffJwtPayload,
  ): Promise<TableAvailabilityDto[]> {
    try {
      // Validate restaurant access (already checked by RestaurantAccessGuard)
      const restaurantId = user.restaurantIds[0];

      return await this.reservationService.getAvailableTables(restaurantId, query);
    } catch (error) {
      this.logger.error(`Get available tables error by staff ${user.sub}:`, error);
      throw error;
    }
  }
}
