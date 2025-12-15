import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsString, IsISO8601, IsInt, Min, Max, IsOptional } from 'class-validator';

/**
 * DTO for holding a time slot during checkout
 * Story 4.4: Slot Holding with Distributed Lock
 */
export class HoldSlotDto {
  @ApiProperty({
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  restaurantId: string;

  @ApiProperty({
    description: 'Slot start time in ISO 8601 format',
    example: '2025-12-15T19:00:00.000Z',
  })
  @IsISO8601({ strict: true })
  slotStart: string;

  @ApiProperty({
    description: 'Number of guests',
    example: 4,
    minimum: 1,
    maximum: 20,
  })
  @IsInt()
  @Min(1, { message: 'Party size must be at least 1' })
  @Max(20, { message: 'Party size cannot exceed 20' })
  partySize: number;

  @ApiPropertyOptional({
    description: 'Session identifier for tracking the hold',
    example: 'session-123-abc',
  })
  @IsOptional()
  @IsString()
  sessionId?: string;
}

/**
 * Response DTO for successful slot hold
 */
export class HoldSlotResponseDto {
  @ApiProperty({
    description: 'Whether the hold was successful',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Hold details',
  })
  data: {
    restaurantId: string;
    slotStart: string;
    partySize: number;
    holdExpiresAt: string;
    holdDurationSeconds: number;
  };
}

/**
 * DTO for releasing a held slot
 * Requires sessionId for ownership verification (security fix)
 */
export class ReleaseSlotDto {
  @ApiProperty({
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  restaurantId: string;

  @ApiProperty({
    description: 'Slot start time in ISO 8601 format',
    example: '2025-12-15T19:00:00.000Z',
  })
  @IsISO8601({ strict: true })
  slotStart: string;

  @ApiProperty({
    description: 'Session identifier that created the hold (required for authorization)',
    example: 'session-123-abc',
  })
  @IsString()
  sessionId: string;
}

/**
 * Response DTO for slot release
 */
export class ReleaseSlotResponseDto {
  @ApiProperty({
    description: 'Whether the release was successful',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Release message',
    example: 'Slot hold released successfully',
  })
  message: string;
}

/**
 * Response DTO for slot hold status
 */
export class SlotHoldStatusDto {
  @ApiProperty({
    description: 'Whether the slot is currently held',
    example: true,
  })
  isHeld: boolean;

  @ApiPropertyOptional({
    description: 'Remaining seconds until the hold expires (if held)',
    example: 145,
  })
  remainingSeconds?: number;

  @ApiPropertyOptional({
    description: 'When the hold expires (if held)',
    example: '2025-12-15T19:03:00.000Z',
  })
  expiresAt?: string;

  @ApiProperty({
    description: 'Whether this slot is held by the current session',
    example: true,
  })
  isOwnHold: boolean;
}
