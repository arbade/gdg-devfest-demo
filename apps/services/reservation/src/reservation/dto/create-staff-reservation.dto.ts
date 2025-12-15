import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsString,
  IsUUID,
  IsISO8601,
  IsInt,
  Min,
  Max,
  IsOptional,
  MaxLength,
  IsEnum,
} from 'class-validator';

import { ReservationSource } from '@prisma/client';

/**
 * Request DTO for creating a reservation by staff (manual booking)
 */
export class CreateStaffReservationDto {
  @ApiProperty({
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  restaurantId: string;

  @ApiProperty({
    description: 'Slot start time in ISO 8601 format',
    example: '2024-03-15T19:00:00.000Z',
  })
  @IsString()
  @IsISO8601({ strict: true })
  slotStart: string;

  @ApiProperty({
    description: 'Party size (number of guests)',
    example: 4,
    minimum: 1,
    maximum: 20,
  })
  @IsInt()
  @Min(1, { message: 'Party size must be at least 1' })
  @Max(20, { message: 'Party size cannot exceed 20' })
  partySize: number;

  @ApiProperty({
    description: 'Guest name',
    example: 'John Doe',
  })
  @IsString()
  @MaxLength(100, { message: 'Guest name cannot exceed 100 characters' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  guestName: string;

  @ApiProperty({
    description: 'Guest phone number',
    example: '+1234567890',
  })
  @IsString()
  @MaxLength(20, { message: 'Phone number cannot exceed 20 characters' })
  @Transform(({ value }) => typeof value === 'string' ? value.replace(/[\s()\-\.]/g, '') : value)
  guestPhone: string;

  @ApiPropertyOptional({
    description: 'Guest email address',
    example: 'john.doe@example.com',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Email cannot exceed 255 characters' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  guestEmail?: string;

  @ApiPropertyOptional({
    description: 'Special requests for the reservation',
    example: 'Window table if available',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Special requests cannot exceed 500 characters' })
  specialRequests?: string;

  @ApiPropertyOptional({
    description: 'Table ID to assign (optional)',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @IsOptional()
  @IsUUID()
  tableId?: string;

  @ApiPropertyOptional({
    description: 'Reservation source/channel',
    example: 'phone',
    enum: ReservationSource,
    default: ReservationSource.WEB,
  })
  @IsOptional()
  @IsEnum(ReservationSource)
  source?: ReservationSource;
}
