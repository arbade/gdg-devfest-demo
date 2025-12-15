import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  MaxLength,
  IsNumber,
  IsEnum,
  IsArray,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

import { RestaurantStatusEnum } from './update-restaurant.dto';

/**
 * Sort field options for restaurant queries
 */
export enum RestaurantSortField {
  NAME = 'name',
  RATING = 'rating',
  PRICE_RANGE = 'priceRange',
  REVIEW_COUNT = 'reviewCount',
  CREATED_AT = 'createdAt',
  DISTANCE = 'distance', // Only applicable when lat/lng provided
}

/**
 * Sort direction
 */
export enum SortDirection {
  ASC = 'asc',
  DESC = 'desc',
}

/**
 * Query parameters for listing restaurants
 */
export class RestaurantQueryDto {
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
      // Split, trim, and filter out empty strings to handle `cuisine=''` correctly (AC4)
      return value.split(',').map((v) => v.trim()).filter((v) => v !== '');
    }
    return value;
  })
  @IsArray()
  @IsString({ each: true })
  cuisine?: string[];

  @ApiPropertyOptional({
    description: 'Filter by price range (comma-separated, 1-4)',
    example: '2,3',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      return value.split(',').map(Number);
    }
    return value;
  })
  @IsArray()
  @IsInt({ each: true })
  priceRange?: number[];

  @ApiPropertyOptional({
    description: 'Minimum rating filter (0-5). Common options: 3+, 3.5+, 4+, 4.5+',
    example: 4.5,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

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
    description: 'Center latitude for location-based search',
    example: 37.7749,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ApiPropertyOptional({
    description: 'Center longitude for location-based search',
    example: -122.4194,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @ApiPropertyOptional({
    description: 'Search radius in kilometers. Default: 5km when lat/lng provided. Max: 50km.',
    example: 10,
    default: 5,
    minimum: 0.1,
    maximum: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1, { message: 'Radius must be at least 0.1km' })
  @Max(50, { message: 'Radius must not exceed 50km' })
  radius?: number;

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
    description: 'Items per page',
    example: 20,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Sort field',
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
