import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsInt, Min, Max, IsOptional, IsUUID, Length, IsEnum } from 'class-validator';
import { ReservationSource } from '@repo/shared-types';

export class CreateWalkInReservationDto {
  @ApiProperty({
    description: 'Restaurant ID where the walk-in reservation is being created',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  restaurantId: string;

  @ApiProperty({
    description: 'Table ID to assign to the walk-in reservation',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @IsUUID()
  tableId: string;

  @ApiProperty({
    description: 'Guest name for the walk-in reservation',
    example: 'John Smith',
  })
  @IsString()
  @Length(1, 100)
  guestName: string;

  @ApiProperty({
    description: 'Party size for the walk-in reservation',
    example: 4,
    minimum: 1,
    maximum: 20,
  })
  @IsInt()
  @Min(1)
  @Max(20)
  partySize: number;

  @ApiPropertyOptional({
    description: 'Guest phone number for contact',
    example: '+1234567890',
  })
  @IsOptional()
  @IsString()
  guestPhone?: string;

  @ApiPropertyOptional({
    description: 'Guest email address',
    example: 'john.smith@email.com',
  })
  @IsOptional()
  @IsString()
  guestEmail?: string;

  @ApiPropertyOptional({
    description: 'Special requests or notes for the reservation',
    example: 'Birthday celebration, prefers window seat',
  })
  @IsOptional()
  @IsString()
  @Length(0, 1000)
  specialRequests?: string;

  @ApiPropertyOptional({
    description: 'Staff member ID who created this walk-in reservation',
    example: '550e8400-e29b-41d4-a716-446655440002',
  })
  @IsOptional()
  @IsUUID()
  createdByStaffId?: string;
}

export class WalkInReservationResponseDto {
  @ApiProperty({
    description: 'Reservation unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440003',
  })
  id: string;

  @ApiProperty({
    description: 'Confirmation code for the reservation',
    example: 'WALKIN-ABC123',
  })
  confirmationCode: string;

  @ApiProperty({
    description: 'Reservation status',
    example: 'confirmed',
    enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no_show', 'seated'],
  })
  status: string;

  @ApiProperty({
    description: 'Source of the reservation',
    example: 'walk-in',
    enum: ['web', 'phone', 'walk-in', 'api'],
  })
  source: ReservationSource;

  @ApiProperty({
    description: 'Table assigned to the reservation',
    example: 'Table 5',
  })
  tableName: string;

  @ApiProperty({
    description: 'Estimated seating time',
    example: '2024-01-01T18:00:00Z',
  })
  slotStart: string;

  @ApiProperty({
    description: 'Guest name',
    example: 'John Smith',
  })
  guestName: string;

  @ApiProperty({
    description: 'Party size',
    example: 4,
  })
  partySize: number;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2024-01-01T17:45:00Z',
  })
  createdAt: string;
}
