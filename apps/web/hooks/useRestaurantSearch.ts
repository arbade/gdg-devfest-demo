'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { GeoCoordinates } from './useGeolocation';

/**
 * Search parameters for restaurant discovery
 */
export interface SearchFilters {
  /** Text search query */
  query?: string;
  /** Selected cuisine types */
  cuisine?: string[];
  /** Price range (1-4) */
  priceRange?: number;
  /** Minimum rating */
  minRating?: number;
  /** Location coordinates */
  location?: {
    coordinates: GeoCoordinates | null;
    displayName: string;
    isCurrentLocation: boolean;
  };
  /** Search radius in km */
  radius?: number;
}

/**
 * Restaurant summary from API
 */
export interface RestaurantSearchResult {
  id: string;
  name: string;
  slug: string;
  cuisine: string[];
  priceRange: number;
  rating: number;
  reviewCount: number;
  photos: string[];
  address?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  location?: GeoCoordinates;
}

/**
 * API response shape
 */
interface SearchResponse {
  restaurants: RestaurantSearchResult[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    nextPage?: number;
    hasMore: boolean;
  };
}

/**
 * Build API URL from search filters
 */
function buildSearchUrl(filters: SearchFilters, page: number): string {
  const params = new URLSearchParams();

  if (filters.query) {
    params.set('query', filters.query);
  }

  if (filters.cuisine && filters.cuisine.length > 0) {
    params.set('cuisine', filters.cuisine.join(','));
  }

  if (filters.priceRange) {
    params.set('priceRange', String(filters.priceRange));
  }

  if (filters.minRating) {
    params.set('minRating', String(filters.minRating));
  }

  if (filters.location?.coordinates) {
    params.set('lat', String(filters.location.coordinates.lat));
    params.set('lng', String(filters.location.coordinates.lng));
  }

  if (filters.radius) {
    params.set('radius', String(filters.radius));
  }

  params.set('page', String(page));
  params.set('limit', '20');

  return `/api/v1/restaurants?${params.toString()}`;
}

/**
 * Check if we're in development mode without API
 */
const USE_MOCK_DATA = process.env.NODE_ENV === 'development' && !process.env.NEXT_PUBLIC_API_URL;

/**
 * Generate mock data for development when API is unavailable
 * @internal - Only used in development mode
 */
function getMockData(page: number): SearchResponse {
  const mockRestaurants: RestaurantSearchResult[] = Array.from(
    { length: page < 3 ? 20 : 5 },
    (_, i) => ({
      id: `restaurant-${page}-${i}`,
      name: `Restaurant ${page * 20 + i + 1}`,
      slug: `restaurant-${page * 20 + i + 1}`,
      cuisine: ['Italian', 'American'].slice(0, (i % 2) + 1),
      priceRange: (i % 4) + 1,
      rating: 3.5 + (i % 15) / 10,
      reviewCount: 50 + i * 10,
      photos: ['/placeholder-restaurant.jpg'],
      address: {
        city: 'San Francisco',
        state: 'CA',
      },
      location: {
        lat: 37.7749 + (Math.random() - 0.5) * 0.1,
        lng: -122.4194 + (Math.random() - 0.5) * 0.1,
      },
    })
  );

  return {
    restaurants: mockRestaurants,
    meta: {
      page,
      limit: 20,
      total: 65,
      totalPages: 4,
      nextPage: page < 3 ? page + 1 : undefined,
      hasMore: page < 3,
    },
  };
}

/**
 * Fetch restaurants from API
 */
async function fetchRestaurants(
  filters: SearchFilters,
  page: number
): Promise<SearchResponse> {
  // Use mock data in development when API is not configured
  if (USE_MOCK_DATA) {
    // Simulate network delay for realistic UX testing
    await new Promise((resolve) => setTimeout(resolve, 300));
    return getMockData(page);
  }

  const url = buildSearchUrl(filters, page);

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    return response.json();
  } catch (error) {
    // In development without API, fall back to mock data
    if (process.env.NODE_ENV === 'development') {
      return getMockData(page);
    }
    throw error;
  }
}

/**
 * Query key factory for restaurant search
 */
export const restaurantSearchKeys = {
  all: ['restaurants'] as const,
  search: (filters: SearchFilters) =>
    [...restaurantSearchKeys.all, 'search', filters] as const,
};

/**
 * useRestaurantSearch - Hook for searching restaurants with infinite scroll
 *
 * Story 3.10: Discovery Page Layout - AC1, AC3, AC4, AC6
 *
 * Features:
 * - Infinite scroll with TanStack Query
 * - Support for all filter parameters
 * - Query caching by filter combination
 * - Pagination handling
 *
 * @example
 * ```tsx
 * const {
 *   data,
 *   isLoading,
 *   fetchNextPage,
 *   hasNextPage,
 * } = useRestaurantSearch({ query: 'pizza', cuisine: ['Italian'] });
 * ```
 */
export function useRestaurantSearch(filters: SearchFilters) {
  return useInfiniteQuery({
    queryKey: restaurantSearchKeys.search(filters),
    queryFn: async ({ pageParam }) => {
      return fetchRestaurants(filters, pageParam);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.meta.nextPage,
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes (was cacheTime)
  });
}
