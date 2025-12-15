import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Restaurant summary in reservation response
 */
export class RestaurantSummaryDto {
  @ApiProperty({
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: 'Restaurant name',
    example: 'The Olive Terrace',
  })
  name: string;
}

/**
 * Guest info in reservation response
 */
export class GuestInfoResponseDto {
  @ApiProperty({
    description: 'Guest full name',
    example: 'John Doe',
  })
  name: string;

  @ApiProperty({
    description: 'Guest email address',
    example: 'john.doe@example.com',
  })
  email: string;

  @ApiProperty({
    description: 'Guest phone number',
    example: '+1234567890',
  })
  phone: string;
}

/**
 * Full reservation response DTO
 */
export class ReservationResponseDto {
  @ApiProperty({
    description: 'Reservation UUID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  id: string;

  @ApiProperty({
    description: '6-character confirmation code',
    example: 'ABC123',
  })
  confirmationCode: string;

  @ApiProperty({
    description: 'Reservation status',
    enum: ['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show'],
    example: 'confirmed',
  })
  status: string;

  @ApiProperty({
    description: 'Restaurant information',
    type: RestaurantSummaryDto,
  })
  restaurant: RestaurantSummaryDto;

  @ApiProperty({
    description: 'Slot start time',
    example: '2024-03-15T19:00:00.000Z',
  })
  slotStart: string;

  @ApiProperty({
    description: 'Slot end time',
    example: '2024-03-15T20:30:00.000Z',
  })
  slotEnd: string;

  @ApiProperty({
    description: 'Party size',
    example: 4,
  })
  partySize: number;

  @ApiProperty({
    description: 'Guest information',
    type: GuestInfoResponseDto,
  })
  guestInfo: GuestInfoResponseDto;

  @ApiPropertyOptional({
    description: 'Special requests',
    example: 'Window table if available',
  })
  specialRequests?: string;

  @ApiProperty({
    description: 'Reservation source',
    enum: ['web', 'phone', 'walk_in', 'partner'],
    example: 'web',
  })
  source: string;

  @ApiProperty({
    description: 'When the reservation was created',
    example: '2024-03-10T14:30:00.000Z',
  })
  createdAt: string;

  @ApiPropertyOptional({
    description: 'When the reservation was cancelled (if applicable)',
    example: '2024-03-14T10:00:00.000Z',
  })
  cancelledAt?: string;

  @ApiPropertyOptional({
    description: 'Reason for cancellation (if applicable)',
    example: 'Change of plans',
  })
  cancelReason?: string;
}

/**
 * Paginated list response
 */
export class PaginatedReservationsDto {
  @ApiProperty({
    description: 'List of reservations',
    type: [ReservationResponseDto],
  })
  data: ReservationResponseDto[];

  @ApiProperty({
    description: 'Pagination metadata',
  })
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Create reservation success response
 */
export class CreateReservationResponseDto {
  @ApiProperty({
    description: 'Operation success status',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Created reservation data',
    type: ReservationResponseDto,
  })
  data: ReservationResponseDto;
}

/**
 * Cancel reservation success response
 */
export class CancelReservationResponseDto {
  @ApiProperty({
    description: 'Operation success status',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Confirmation message',
    example: 'Reservation cancelled successfully',
  })
  message: string;

  @ApiProperty({
    description: 'Cancelled reservation data',
    type: ReservationResponseDto,
  })
  data: ReservationResponseDto;
}

/**
 * Error response for slot conflicts
 */
export class SlotConflictErrorDto {
  @ApiProperty({ example: 409 })
  statusCode: number;

  @ApiProperty({ example: 'SLOT_NOT_AVAILABLE' })
  code: string;

  @ApiProperty({ example: 'The requested time slot is no longer available' })
  message: string;

  @ApiPropertyOptional({
    description: 'Suggested alternative slots',
  })
  alternatives?: {
    slotStart: string;
    slotEnd: string;
    availableTables: number;
  }[];
}
