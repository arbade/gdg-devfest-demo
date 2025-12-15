import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsISO8601,
  IsInt,
  Min,
  Max,
  IsOptional,
  MaxLength,
  MinLength,
  ValidateNested,
  Matches,
} from 'class-validator';

/**
 * Request DTO for updating an existing reservation
 * All fields are optional - only provided fields are updated
 * Story 6.1: Added guestName field support
 */
export class UpdateReservationDto {
  @ApiPropertyOptional({
    description: 'New slot start time in ISO 8601 format (requires availability check)',
    example: '2024-03-15T20:00:00.000Z',
  })
  @IsOptional()
  @IsString()
  @IsISO8601({ strict: true })
  slotStart?: string;

  @ApiPropertyOptional({
    description: 'Updated guest name',
    example: 'John Smith',
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Guest name must be at least 2 characters' })
  @MaxLength(100, { message: 'Guest name cannot exceed 100 characters' })
  guestName?: string;

  @ApiPropertyOptional({
    description: 'New party size (requires availability check)',
    example: 6,
    minimum: 1,
    maximum: 20,
  })
  @IsOptional()
  @IsInt()
  @Min(1, { message: 'Party size must be at least 1' })
  @Max(20, { message: 'Party size cannot exceed 20' })
  partySize?: number;

  @ApiPropertyOptional({
    description: 'Updated special requests',
    example: 'High chair needed for toddler',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Special requests cannot exceed 500 characters' })
  specialRequests?: string;

  @ApiPropertyOptional({
    description: 'Updated phone number (email cannot be changed)',
    example: '+1987654321',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'Phone number must be in valid international format (E.164)',
  })
  guestPhone?: string;
}
