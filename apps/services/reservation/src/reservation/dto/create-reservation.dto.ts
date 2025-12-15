import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsUUID,
  IsISO8601,
  IsInt,
  Min,
  Max,
  IsOptional,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import { GuestInfoDto } from './guest-info.dto';

/**
 * Request DTO for creating a new reservation
 */
export class CreateReservationDto {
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
    description: 'Guest information',
    type: GuestInfoDto,
  })
  @ValidateNested()
  @Type(() => GuestInfoDto)
  guestInfo: GuestInfoDto;

  @ApiPropertyOptional({
    description: 'Special requests for the reservation',
    example: 'Window table if available',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Special requests cannot exceed 500 characters' })
  specialRequests?: string;
}
