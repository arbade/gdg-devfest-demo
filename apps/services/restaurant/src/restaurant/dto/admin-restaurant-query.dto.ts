import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsNumber,
  IsEnum,
  IsArray,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

import { RestaurantStatusEnum } from './update-restaurant.dto';
import { RestaurantSortField, SortDirection } from './restaurant-query.dto';

/**
 * Admin-specific query parameters for listing restaurants
 * Enhanced with admin management features
 */
export class AdminRestaurantQueryDto {
  @ApiPropertyOptional({
    description: 'Search restaurants by name or description (case-insensitive, partial matches supported)',
    example: 'olive',
    maxLength: 100,
  })
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(100, { message: 'Search query must not exceed 100 characters' })
  q?: string;

  @ApiPropertyOptional({
    description: 'Filter by cuisine types (comma-separated). Returns restaurants matching ANY of the selected cuisines (OR logic). Case-sensitive.',
    example: 'italian,mediterranean',
    type: String,
    isArray: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      // Split, trim, and filter out empty strings
      return value.split(',').map((v) => v.trim()).filter((v) => v !== '');
    }
    return value;
  })
  @IsArray()
  @IsString({ each: true })
  cuisine?: string[];

  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: RestaurantStatusEnum,
  })
  @IsOptional()
  @IsEnum(RestaurantStatusEnum)
  status?: RestaurantStatusEnum;

  @ApiPropertyOptional({
    description: 'Filter by city',
    example: 'San Francisco',
  })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({
    description: 'Page number (1-indexed)',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page for admin list (default: 50, max: 200)',
    example: 50,
    default: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number = 50;

  @ApiPropertyOptional({
    description: 'Sort field for admin management',
    enum: RestaurantSortField,
    default: RestaurantSortField.CREATED_AT,
  })
  @IsOptional()
  @IsEnum(RestaurantSortField)
  sortBy?: RestaurantSortField = RestaurantSortField.CREATED_AT;

  @ApiPropertyOptional({
    description: 'Sort direction',
    enum: SortDirection,
    default: SortDirection.DESC,
  })
  @IsOptional()
  @IsEnum(SortDirection)
  sortDir?: SortDirection = SortDirection.DESC;
}
