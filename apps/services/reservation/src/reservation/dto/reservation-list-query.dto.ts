import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsEnum,
  IsDateString,
  IsInt,
  Min,
  Max,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Reservation status values for filtering
 */
export enum ReservationStatusFilter {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  SEATED = 'seated',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  NO_SHOW = 'no_show',
}

/**
 * Query DTO for listing user's reservations
 */
export class UserReservationListQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by reservation status',
    enum: ReservationStatusFilter,
    example: 'confirmed',
  })
  @IsOptional()
  @IsEnum(ReservationStatusFilter)
  status?: ReservationStatusFilter;

  @ApiPropertyOptional({
    description: 'Filter reservations from this date (inclusive)',
    example: '2024-03-01',
  })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({
    description: 'Filter reservations to this date (inclusive)',
    example: '2024-03-31',
  })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiPropertyOptional({
    description: 'Page number (1-indexed)',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page',
    example: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}

/**
 * Time range filter options for reservation list
 */
export enum TimeRangeFilter {
  MORNING = 'morning',     // 6:00 - 12:00
  AFTERNOON = 'afternoon', // 12:00 - 18:00
  EVENING = 'evening',     // 18:00 - 24:00
  ALL = 'all',
}

/**
 * Query DTO for listing restaurant's reservations (staff view)
 */
export class RestaurantReservationListQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by specific date (YYYY-MM-DD)',
    example: '2024-03-15',
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Filter by reservation status',
    enum: ReservationStatusFilter,
    example: 'confirmed',
  })
  @IsOptional()
  @IsEnum(ReservationStatusFilter)
  status?: ReservationStatusFilter;

  @ApiPropertyOptional({
    description: 'Filter by time range',
    enum: TimeRangeFilter,
    example: 'morning',
  })
  @IsOptional()
  @IsEnum(TimeRangeFilter)
  timeRange?: TimeRangeFilter;

  @ApiPropertyOptional({
    description: 'Search by guest name, phone, or confirmation code',
    example: 'John',
    minLength: 2,
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Search term must be at least 2 characters' })
  @MaxLength(50, { message: 'Search term cannot exceed 50 characters' })
  search?: string;

  @ApiPropertyOptional({
    description: 'Page number (1-indexed)',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page',
    example: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
