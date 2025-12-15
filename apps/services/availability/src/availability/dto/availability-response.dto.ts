import { ApiProperty } from '@nestjs/swagger';
import { TimeSlotDto } from './time-slot.dto';

/**
 * Response DTO for availability check endpoint
 */
export class AvailabilityResponseDto {
  @ApiProperty({
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  restaurantId: string;

  @ApiProperty({
    description: 'Date checked (YYYY-MM-DD format)',
    example: '2024-01-20',
  })
  date: string;

  @ApiProperty({
    description: 'Party size requested',
    example: 4,
  })
  partySize: number;

  @ApiProperty({
    description: 'Available time slots',
    type: [TimeSlotDto],
  })
  slots: TimeSlotDto[];
}

/**
 * Error response DTO
 */
export class AvailabilityErrorDto {
  @ApiProperty({
    description: 'Error code',
    example: 'RESTAURANT_NOT_FOUND',
  })
  code: string;

  @ApiProperty({
    description: 'Error message',
    example: 'Restaurant not found',
  })
  message: string;

  @ApiProperty({
    description: 'Additional error details',
    required: false,
    example: { restaurantId: '550e8400-e29b-41d4-a716-446655440000' },
  })
  details?: Record<string, unknown>;
}
