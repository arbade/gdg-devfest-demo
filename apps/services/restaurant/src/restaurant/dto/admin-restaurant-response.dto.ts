import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Admin restaurant summary for list view
 * Contains essential information for admin management
 */
export class AdminRestaurantSummaryDto {
  @ApiProperty({
    description: 'Restaurant unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: 'Restaurant name',
    example: 'The Golden Fork',
  })
  name: string;

  @ApiProperty({
    description: 'Restaurant slug for URL',
    example: 'the-golden-fork',
  })
  slug: string;

  @ApiProperty({
    description: 'Cuisine types',
    example: ['italian', 'mediterranean'],
    type: [String],
  })
  cuisine: string[];

  @ApiProperty({
    description: 'Price range (1-4, $ to $$$$)',
    example: 3,
    minimum: 1,
    maximum: 4,
  })
  priceRange: number;

  @ApiProperty({
    description: 'City location',
    example: 'San Francisco',
  })
  city: string;

  @ApiProperty({
    description: 'Restaurant status',
    example: 'active',
    enum: ['pending', 'active', 'inactive', 'suspended'],
  })
  status: string;

  @ApiProperty({
    description: 'Current rating (0-5)',
    example: 4.2,
  })
  rating: number;

  @ApiProperty({
    description: 'Number of reviews',
    example: 127,
  })
  reviewCount: number;

  @ApiProperty({
    description: 'Total reservation count',
    example: 456,
  })
  reservationCount: number;

  @ApiProperty({
    description: 'Restaurant creation date',
    example: '2024-01-15T10:30:00Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'Restaurant last update date',
    example: '2024-12-01T14:20:00Z',
  })
  updatedAt?: Date;
}

/**
 * Paginated admin restaurant response
 */
export class AdminPaginatedRestaurantResponseDto {
  @ApiProperty({
    description: 'Array of restaurants',
    type: [AdminRestaurantSummaryDto],
  })
  data: AdminRestaurantSummaryDto[];

  @ApiProperty({
    description: 'Pagination metadata',
    example: {
      page: 1,
      limit: 50,
      total: 150,
      totalPages: 3,
      hasNext: true,
      hasPrev: false,
    },
  })
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };

  @ApiPropertyOptional({
    description: 'Applied filters (for debugging)',
    example: {
      status: 'active',
      cuisine: ['italian', 'mediterranean'],
    },
  })
  filters?: Record<string, any>;
}
