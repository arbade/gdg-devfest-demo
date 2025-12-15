import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  ConflictException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';

import { AvailabilityService } from './availability.service';
import {
  AvailabilityQueryDto,
  RestaurantIdParamDto,
  AvailabilityResponseDto,
  AvailabilityErrorDto,
  HoldSlotRequestDto,
  HoldSlotResponseDto,
  ReleaseSlotRequestDto,
  ReleaseSlotResponseDto,
  SlotHoldStatusDto,
  SlotConflictErrorDto,
} from './dto';

/**
 * Availability Controller
 * Handles availability check requests
 */
@ApiTags('Availability')
@Controller('v1/availability')
@UseGuards(ThrottlerGuard)
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  /**
   * Get available time slots for a restaurant
   * @param params Restaurant ID from URL
   * @param query Date, party size, and optional duration
   * @returns Available time slots
   */
  @Get(':restaurantId')
  @ApiOperation({
    summary: 'Get available time slots',
    description:
      'Returns available time slots for a restaurant on a specific date for a given party size',
  })
  @ApiParam({
    name: 'restaurantId',
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiQuery({
    name: 'date',
    description: 'Date to check (YYYY-MM-DD)',
    example: '2024-01-20',
  })
  @ApiQuery({
    name: 'partySize',
    description: 'Number of guests',
    example: 4,
    type: Number,
  })
  @ApiQuery({
    name: 'duration',
    description: 'Optional reservation duration in minutes',
    required: false,
    example: 90,
    type: Number,
  })
  @ApiQuery({
    name: 'sessionId',
    description: 'Optional session ID to exclude own held slots from "held" status (Story 4.4)',
    required: false,
    example: 'session-abc-123',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Available time slots returned successfully',
    type: AvailabilityResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request parameters',
    type: AvailabilityErrorDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Restaurant not found',
    type: AvailabilityErrorDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Rate limit exceeded',
  })
  async getAvailability(
    @Param() params: RestaurantIdParamDto,
    @Query() query: AvailabilityQueryDto,
  ): Promise<AvailabilityResponseDto> {
    return this.availabilityService.getAvailability(
      params.restaurantId,
      query.date,
      query.partySize,
      query.duration,
      query.sessionId,
    );
  }

  /**
   * Hold a slot for booking
   * Acquires a distributed lock to prevent concurrent bookings
   * @param params Restaurant ID from URL
   * @param body Slot start time and optional TTL
   * @returns Hold result with expiration time
   */
  @Post(':restaurantId/hold')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Hold a slot for booking',
    description:
      'Acquires a distributed lock on a time slot to prevent concurrent bookings. Lock expires after TTL (default 3 minutes).',
  })
  @ApiParam({
    name: 'restaurantId',
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({ type: HoldSlotRequestDto })
  @ApiResponse({
    status: 200,
    description: 'Slot hold result',
    type: HoldSlotResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Slot is already held by another user',
    type: SlotConflictErrorDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request parameters',
    type: AvailabilityErrorDto,
  })
  async holdSlot(
    @Param() params: RestaurantIdParamDto,
    @Body() body: HoldSlotRequestDto,
  ): Promise<HoldSlotResponseDto> {
    const ttlSeconds = body.ttlSeconds || 180;
    const success = await this.availabilityService.holdSlot(
      params.restaurantId,
      body.slotStart,
      ttlSeconds,
    );

    if (!success) {
      throw new ConflictException({
        statusCode: HttpStatus.CONFLICT,
        code: 'SLOT_ALREADY_HELD',
        message: 'This slot is currently being held by another user',
        details: {
          restaurantId: params.restaurantId,
          slotStart: body.slotStart,
        },
      });
    }

    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + ttlSeconds);

    return {
      success: true,
      restaurantId: params.restaurantId,
      slotStart: body.slotStart,
      expiresAt: expiresAt.toISOString(),
    };
  }

  /**
   * Release a held slot
   * Removes the distributed lock on a time slot
   * @param params Restaurant ID from URL
   * @param body Slot start time to release
   * @returns Release confirmation
   */
  @Delete(':restaurantId/hold')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Release a held slot',
    description:
      'Releases a distributed lock on a time slot. Call this when user cancels booking or booking completes.',
  })
  @ApiParam({
    name: 'restaurantId',
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({ type: ReleaseSlotRequestDto })
  @ApiResponse({
    status: 200,
    description: 'Slot released successfully',
    type: ReleaseSlotResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request parameters',
    type: AvailabilityErrorDto,
  })
  async releaseSlot(
    @Param() params: RestaurantIdParamDto,
    @Body() body: ReleaseSlotRequestDto,
  ): Promise<ReleaseSlotResponseDto> {
    await this.availabilityService.releaseSlot(
      params.restaurantId,
      body.slotStart,
    );

    return {
      success: true,
      message: 'Slot hold released successfully',
    };
  }

  /**
   * Check if a slot is currently held
   * @param params Restaurant ID from URL
   * @param slotStart Slot start time to check
   * @returns Hold status
   */
  @Get(':restaurantId/hold/status')
  @ApiOperation({
    summary: 'Check slot hold status',
    description: 'Check if a specific time slot is currently being held',
  })
  @ApiParam({
    name: 'restaurantId',
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiQuery({
    name: 'slotStart',
    description: 'Slot start time in ISO 8601 format',
    example: '2024-03-15T18:00:00.000Z',
  })
  @ApiResponse({
    status: 200,
    description: 'Slot hold status',
    type: SlotHoldStatusDto,
  })
  async getSlotHoldStatus(
    @Param() params: RestaurantIdParamDto,
    @Query('slotStart') slotStart: string,
  ): Promise<SlotHoldStatusDto> {
    const isHeld = await this.availabilityService.isSlotHeld(
      params.restaurantId,
      slotStart,
    );

    return {
      isHeld,
      restaurantId: params.restaurantId,
      slotStart,
    };
  }
}
