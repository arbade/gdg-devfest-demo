import { ApiProperty } from '@nestjs/swagger';

/**
 * Time slot DTO for availability responses
 * Represents a single bookable time slot
 */
export class TimeSlotDto {
  @ApiProperty({
    description: 'Slot start time in ISO 8601 format',
    example: '2024-01-20T18:00:00Z',
  })
  startTime: string;

  @ApiProperty({
    description: 'Slot end time in ISO 8601 format',
    example: '2024-01-20T19:30:00Z',
  })
  endTime: string;

  @ApiProperty({
    description: 'Number of tables available for this slot',
    example: 3,
    minimum: 0,
  })
  availableTables: number;

  @ApiProperty({
    description: 'Whether this slot has any availability',
    example: true,
  })
  isAvailable: boolean;

  @ApiProperty({
    description: 'Whether this slot is currently held by another user (Story 4.4)',
    example: false,
    required: false,
  })
  isHeld?: boolean;
}
