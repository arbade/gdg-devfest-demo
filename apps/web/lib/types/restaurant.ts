// Admin Restaurant Types

export interface AdminRestaurantSummaryDto {
  id: string;
  name: string;
  slug: string;
  cuisine: string[];
  priceRange: number;
  city: string;
  status: string;
  rating: number;
  reviewCount: number;
  reservationCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminPaginatedRestaurantResponseDto {
  data: AdminRestaurantSummaryDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  filters?: Record<string, any>;
}
