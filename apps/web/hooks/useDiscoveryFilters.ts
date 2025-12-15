'use client';

import { useState, useCallback, useEffect } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import type { GeoCoordinates } from './useGeolocation';

/**
 * Location data for discovery
 */
export interface LocationData {
  coordinates: GeoCoordinates | null;
  displayName: string;
  isCurrentLocation: boolean;
}

/**
 * Discovery filter state
 */
export interface DiscoveryFilters {
  query: string;
  cuisine: string[];
  priceRange?: number;
  minRating?: number;
  location?: LocationData;
  radius?: number;
}

/**
 * Parse URL search params into filters
 */
function parseFiltersFromUrl(searchParams: URLSearchParams): Partial<DiscoveryFilters> {
  const filters: Partial<DiscoveryFilters> = {};

  const query = searchParams.get('q');
  if (query) filters.query = query;

  const cuisine = searchParams.get('cuisine');
  if (cuisine) filters.cuisine = cuisine.split(',').filter(Boolean);

  const priceRange = searchParams.get('price');
  if (priceRange) {
    const parsed = parseInt(priceRange, 10);
    if (parsed >= 1 && parsed <= 4) filters.priceRange = parsed;
  }

  const minRating = searchParams.get('rating');
  if (minRating) {
    const parsed = parseFloat(minRating);
    if (parsed >= 0 && parsed <= 5) filters.minRating = parsed;
  }

  const lat = searchParams.get('lat');
  const lng = searchParams.get('lng');
  const locationName = searchParams.get('location');
  if (lat && lng) {
    filters.location = {
      coordinates: {
        lat: parseFloat(lat),
        lng: parseFloat(lng),
      },
      displayName: locationName || 'Custom Location',
      isCurrentLocation: false,
    };
  }

  const radius = searchParams.get('radius');
  if (radius) {
    const parsed = parseInt(radius, 10);
    if (parsed > 0) filters.radius = parsed;
  }

  return filters;
}

/**
 * Serialize filters to URL search params
 */
function serializeFiltersToUrl(filters: DiscoveryFilters): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.query) {
    params.set('q', filters.query);
  }

  if (filters.cuisine && filters.cuisine.length > 0) {
    params.set('cuisine', filters.cuisine.join(','));
  }

  if (filters.priceRange) {
    params.set('price', String(filters.priceRange));
  }

  if (filters.minRating) {
    params.set('rating', String(filters.minRating));
  }

  if (filters.location?.coordinates) {
    params.set('lat', String(filters.location.coordinates.lat));
    params.set('lng', String(filters.location.coordinates.lng));
    if (filters.location.displayName) {
      params.set('location', filters.location.displayName);
    }
  }

  if (filters.radius) {
    params.set('radius', String(filters.radius));
  }

  return params;
}

/**
 * Default filter values
 */
const defaultFilters: DiscoveryFilters = {
  query: '',
  cuisine: [],
  priceRange: undefined,
  minRating: undefined,
  location: undefined,
  radius: 10, // Default 10km radius
};

/**
 * useDiscoveryFilters - Hook for managing discovery filter state with URL sync
 *
 * Story 3.10: Discovery Page Layout - AC1, AC3, AC9
 *
 * Features:
 * - Filter state management
 * - URL query param synchronization
 * - Shareable filter URLs
 * - Clear all filters functionality
 *
 * @example
 * ```tsx
 * const {
 *   filters,
 *   setQuery,
 *   setCuisine,
 *   clearFilters,
 *   hasActiveFilters,
 * } = useDiscoveryFilters();
 * ```
 */
export function useDiscoveryFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Initialize filters from URL on mount
  const [filters, setFilters] = useState<DiscoveryFilters>(() => {
    const urlFilters = parseFiltersFromUrl(searchParams);
    return { ...defaultFilters, ...urlFilters };
  });

  // Sync filters to URL (debounced)
  useEffect(() => {
    const params = serializeFiltersToUrl(filters);
    const newUrl = params.toString()
      ? `${pathname}?${params.toString()}`
      : pathname;

    // Use replaceState to avoid adding to history for each filter change
    router.replace(newUrl, { scroll: false });
  }, [filters, pathname, router]);

  // Check if any filters are active
  const hasActiveFilters =
    filters.query !== '' ||
    filters.cuisine.length > 0 ||
    filters.priceRange !== undefined ||
    filters.minRating !== undefined;

  // Individual setters
  const setQuery = useCallback((query: string) => {
    setFilters((prev) => ({ ...prev, query }));
  }, []);

  const setCuisine = useCallback((cuisine: string[]) => {
    setFilters((prev) => ({ ...prev, cuisine }));
  }, []);

  const setPriceRange = useCallback((priceRange: number | undefined) => {
    setFilters((prev) => ({ ...prev, priceRange }));
  }, []);

  const setMinRating = useCallback((minRating: number | undefined) => {
    setFilters((prev) => ({ ...prev, minRating }));
  }, []);

  const setLocation = useCallback((location: LocationData) => {
    setFilters((prev) => ({ ...prev, location }));
  }, []);

  const setRadius = useCallback((radius: number) => {
    setFilters((prev) => ({ ...prev, radius }));
  }, []);

  // Clear all filters
  const clearFilters = useCallback(() => {
    setFilters({
      ...defaultFilters,
      location: filters.location, // Keep location when clearing other filters
    });
  }, [filters.location]);

  // Clear everything including location
  const clearAll = useCallback(() => {
    setFilters(defaultFilters);
  }, []);

  return {
    filters,
    setQuery,
    setCuisine,
    setPriceRange,
    setMinRating,
    setLocation,
    setRadius,
    clearFilters,
    clearAll,
    hasActiveFilters,
  };
}
