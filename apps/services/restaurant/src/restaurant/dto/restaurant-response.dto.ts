import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Address response structure
 */
export class AddressResponse {
  @ApiProperty({ example: '123 Main St' })
  street: string;

  @ApiProperty({ example: 'San Francisco' })
  city: string;

  @ApiProperty({ example: 'CA' })
  state: string;

  @ApiProperty({ example: '94102' })
  postalCode: string;

  @ApiProperty({ example: 'US' })
  country: string;
}

/**
 * Location response structure
 */
export class LocationResponse {
  @ApiProperty({ example: 37.7749 })
  lat: number;

  @ApiProperty({ example: -122.4194 })
  lng: number;
}

/**
 * Restaurant settings response
 */
export class RestaurantSettingsResponse {
  @ApiProperty({ example: 1 })
  minPartySize: number;

  @ApiProperty({ example: 10 })
  maxPartySize: number;

  @ApiProperty({ example: 90 })
  defaultDuration: number;

  @ApiProperty({ example: 15 })
  slotInterval: number;

  @ApiProperty({ example: 30 })
  advanceBookingDays: number;

  @ApiProperty({ example: 24 })
  cancellationDeadlineHours: number;

  @ApiProperty({ example: true })
  autoConfirm: boolean;

  @ApiProperty({ example: false })
  requireCreditCard: boolean;
}

/**
 * Restaurant response DTO
 */
export class RestaurantResponseDto {
  @ApiProperty({ description: 'Restaurant ID', example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ description: 'Restaurant name', example: 'The Golden Fork' })
  name: string;

  @ApiProperty({ description: 'URL-friendly slug', example: 'the-golden-fork' })
  slug: string;

  @ApiProperty({ description: 'Restaurant description' })
  description: string;

  @ApiProperty({ description: 'Cuisine types', type: [String], example: ['Italian', 'Mediterranean'] })
  cuisine: string[];

  @ApiProperty({ description: 'Price range (1-4)', example: 3 })
  priceRange: number;

  @ApiProperty({ description: 'Restaurant address', type: AddressResponse })
  address: AddressResponse;

  @ApiProperty({ description: 'Geographic location', type: LocationResponse })
  location: LocationResponse;

  @ApiProperty({ description: 'IANA timezone', example: 'America/Los_Angeles' })
  timezone: string;

  @ApiProperty({ description: 'Average rating (0-5)', example: 4.5 })
  rating: number;

  @ApiProperty({ description: 'Number of reviews', example: 128 })
  reviewCount: number;

  @ApiProperty({ description: 'Photo URLs', type: [String] })
  photos: string[];

  @ApiProperty({ description: 'Restaurant settings', type: RestaurantSettingsResponse })
  settings: RestaurantSettingsResponse;

  @ApiProperty({ description: 'Operating hours' })
  operatingHours: object[];

  @ApiProperty({ description: 'Restaurant status', example: 'active' })
  status: string;

  @ApiProperty({ description: 'Creation timestamp' })
  createdAt: Date;

  @ApiProperty({ description: 'Last update timestamp' })
  updatedAt: Date;

  @ApiPropertyOptional({ description: 'Deletion timestamp (if soft-deleted)' })
  deletedAt?: Date | null;
}

/**
 * Restaurant summary for list views
 */
export class RestaurantSummaryDto {
  @ApiProperty({ description: 'Restaurant ID' })
  id: string;

  @ApiProperty({ description: 'Restaurant name' })
  name: string;

  @ApiProperty({ description: 'URL-friendly slug' })
  slug: string;

  @ApiProperty({ description: 'Cuisine types', type: [String] })
  cuisine: string[];

  @ApiProperty({ description: 'Price range (1-4)' })
  priceRange: number;

  @ApiProperty({ description: 'Restaurant address', type: AddressResponse })
  address: AddressResponse;

  @ApiProperty({ description: 'Geographic location', type: LocationResponse })
  location: LocationResponse;

  @ApiProperty({ description: 'Average rating (0-5)' })
  rating: number;

  @ApiProperty({ description: 'Number of reviews' })
  reviewCount: number;

  @ApiPropertyOptional({ description: 'Primary photo URL' })
  photoUrl: string | null;
}

/**
 * Pagination metadata
 */
export class PaginationMetaDto {
  @ApiProperty({ description: 'Current page number', example: 1 })
  page: number;

  @ApiProperty({ description: 'Items per page', example: 20 })
  limit: number;

  @ApiProperty({ description: 'Total number of items', example: 100 })
  total: number;

  @ApiProperty({ description: 'Total number of pages', example: 5 })
  totalPages: number;

  @ApiProperty({ description: 'Has next page', example: true })
  hasNext: boolean;

  @ApiProperty({ description: 'Has previous page', example: false })
  hasPrev: boolean;
}

/**
 * Paginated restaurant list response
 */
export class PaginatedRestaurantResponseDto {
  @ApiProperty({ description: 'List of restaurants', type: [RestaurantSummaryDto] })
  data: RestaurantSummaryDto[];

  @ApiProperty({ description: 'Pagination metadata', type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
