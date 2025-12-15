import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsISO8601, IsOptional, IsInt, Min, Max } from 'class-validator';

/**
 * Request DTO for holding a slot
 */
export class HoldSlotRequestDto {
  @ApiProperty({
    description: 'Slot start time in ISO 8601 format',
    example: '2024-03-15T18:00:00.000Z',
  })
  @IsString()
  @IsISO8601()
  slotStart: string;

  @ApiPropertyOptional({
    description: 'Lock TTL in seconds (default: 180 = 3 minutes)',
    example: 180,
    minimum: 60,
    maximum: 600,
  })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(600)
  ttlSeconds?: number;
}

/**
 * Response DTO for slot hold operation
 */
export class HoldSlotResponseDto {
  @ApiProperty({
    description: 'Whether the slot was successfully held',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  restaurantId: string;

  @ApiProperty({
    description: 'Slot start time that was held',
    example: '2024-03-15T18:00:00.000Z',
  })
  slotStart: string;

  @ApiPropertyOptional({
    description: 'Lock expiration time (if hold was successful)',
    example: '2024-03-15T18:03:00.000Z',
  })
  expiresAt?: string;

  @ApiPropertyOptional({
    description: 'Error message if hold failed',
    example: 'Slot is already being held by another user',
  })
  message?: string;
}

/**
 * Request DTO for releasing a slot
 */
export class ReleaseSlotRequestDto {
  @ApiProperty({
    description: 'Slot start time in ISO 8601 format',
    example: '2024-03-15T18:00:00.000Z',
  })
  @IsString()
  @IsISO8601()
  slotStart: string;
}

/**
 * Response DTO for slot release operation
 */
export class ReleaseSlotResponseDto {
  @ApiProperty({
    description: 'Whether the slot was successfully released',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Confirmation message',
    example: 'Slot hold released successfully',
  })
  message: string;
}

/**
 * Response DTO for checking slot hold status
 */
export class SlotHoldStatusDto {
  @ApiProperty({
    description: 'Whether the slot is currently held',
    example: true,
  })
  isHeld: boolean;

  @ApiProperty({
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  restaurantId: string;

  @ApiProperty({
    description: 'Slot start time',
    example: '2024-03-15T18:00:00.000Z',
  })
  slotStart: string;
}

/**
 * Error response for slot conflicts
 */
export class SlotConflictErrorDto {
  @ApiProperty({ example: 409 })
  statusCode: number;

  @ApiProperty({ example: 'SLOT_ALREADY_HELD' })
  code: string;

  @ApiProperty({ example: 'This slot is currently being held by another user' })
  message: string;

  @ApiProperty({
    example: {
      restaurantId: '550e8400-e29b-41d4-a716-446655440000',
      slotStart: '2024-03-15T18:00:00.000Z',
    },
  })
  details: {
    restaurantId: string;
    slotStart: string;
  };
}
