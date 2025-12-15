'use client';

import { Suspense, useMemo, useCallback } from 'react';

import { DiscoveryHeader } from '@/components/discovery/DiscoveryHeader';
import { EmptyState } from '@/components/discovery/EmptyState';
import { ErrorState } from '@/components/discovery/ErrorState';
import { RestaurantGrid } from '@/components/discovery/RestaurantGrid';
import { RestaurantMap, MapRestaurant } from '@/components/restaurant/RestaurantMap';
import { ViewTransition } from '@/components/restaurant/ViewTransition';
import { useViewPreference, useGeolocation } from '@/hooks';
import { useDiscoveryFilters } from '@/hooks/useDiscoveryFilters';
import { useRestaurantSearch } from '@/hooks/useRestaurantSearch';

/** Map view height constant for consistency */
const MAP_VIEW_HEIGHT = '500px';

/**
 * Discovery Page - Restaurant search and discovery
 *
 * Story 3.10: Discovery Page Layout
 *
 * Features:
 * - Prominent search bar with debounced search
 * - Location indicator with geolocation support
 * - Filter chips for cuisine, price, rating
 * - Restaurant cards in responsive grid
 * - Map/List toggle with persistent preference
 * - Infinite scroll for large result sets
 * - Empty and error states
 */
export default function DiscoverPage() {
  const { viewMode, setViewMode } = useViewPreference('list');
  const { requestLocation } = useGeolocation();
  const {
    filters,
    setQuery,
    setCuisine,
    setPriceRange,
    setMinRating,
    setLocation,
    clearFilters,
    hasActiveFilters,
  } = useDiscoveryFilters();

  // Handle "Search near me" from EmptyState
  const handleUseLocation = useCallback(() => {
    requestLocation();
    // The LocationIndicator will pick up the coordinates via useGeolocation
    // and update the location filter
  }, [requestLocation]);

  const {
    data,
    isLoading,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useRestaurantSearch(filters);

  // Flatten pages into a single array of restaurants
  const restaurants = data?.pages.flatMap((page) => page.restaurants) ?? [];

  // Convert restaurants to map-compatible format
  const mapRestaurants: MapRestaurant[] = useMemo(
    () =>
      restaurants
        .filter((r) => r.location) // Only include restaurants with location data
        .map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          location: r.location!,
          cuisine: r.cuisine,
          priceRange: r.priceRange,
          rating: r.rating,
          reviewCount: r.reviewCount,
          photoUrl: r.photos[0] || null,
        })),
    [restaurants]
  );

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Discovery Header with Search, Location, Filters */}
      <DiscoveryHeader
        query={filters.query}
        onQueryChange={setQuery}
        cuisine={filters.cuisine}
        onCuisineChange={setCuisine}
        priceRange={filters.priceRange}
        onPriceRangeChange={setPriceRange}
        minRating={filters.minRating}
        onMinRatingChange={setMinRating}
        location={filters.location}
        onLocationChange={setLocation}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
        sticky
      />

      {/* Results Area */}
      <div className="mt-6">
        {/* Error State */}
        {isError && (
          <ErrorState
            message={error?.message || 'Failed to load restaurants'}
            onRetry={() => refetch()}
          />
        )}

        {/* Empty State */}
        {!isLoading && !isError && restaurants.length === 0 && (
          <EmptyState
            hasFilters={hasActiveFilters}
            onClearFilters={clearFilters}
            onUseLocation={handleUseLocation}
          />
        )}

        {/* Results - List or Map View */}
        {!isError && (isLoading || restaurants.length > 0) && (
          <>
            <ViewTransition isActive={viewMode === 'list'}>
              <RestaurantGrid
                restaurants={restaurants}
                isLoading={isLoading}
                hasNextPage={hasNextPage}
                isFetchingNextPage={isFetchingNextPage}
                onLoadMore={fetchNextPage}
              />
            </ViewTransition>

            <ViewTransition isActive={viewMode === 'map'}>
              <Suspense fallback={<div className="h-[500px] bg-muted animate-pulse rounded-lg" />}>
                <RestaurantMap
                  restaurants={mapRestaurants}
                  height={MAP_VIEW_HEIGHT}
                  showSearchAreaButton
                />
              </Suspense>
            </ViewTransition>
          </>
        )}
      </div>
    </div>
  );
}
