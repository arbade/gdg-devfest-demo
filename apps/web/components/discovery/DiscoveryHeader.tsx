'use client';

import { MapToggle, ViewMode } from '@/components/restaurant/MapToggle';
import { cn } from '@/lib/utils';

import { FilterChips } from './FilterChips';
import { LocationIndicator, LocationData } from './LocationIndicator';
import { SearchBar } from './SearchBar';

/**
 * DiscoveryHeader Props
 */
export interface DiscoveryHeaderProps {
  /** Current search query */
  query?: string;
  /** Callback when query changes */
  onQueryChange?: (query: string) => void;
  /** Selected cuisines */
  cuisine?: string[];
  /** Callback when cuisine changes */
  onCuisineChange?: (cuisine: string[]) => void;
  /** Selected price range */
  priceRange?: number;
  /** Callback when price range changes */
  onPriceRangeChange?: (priceRange: number | undefined) => void;
  /** Minimum rating filter */
  minRating?: number;
  /** Callback when rating changes */
  onMinRatingChange?: (rating: number | undefined) => void;
  /** Current location */
  location?: LocationData;
  /** Callback when location changes */
  onLocationChange?: (location: LocationData) => void;
  /** Current view mode */
  viewMode?: ViewMode;
  /** Callback when view mode changes */
  onViewModeChange?: (mode: ViewMode) => void;
  /** Whether there are active filters */
  hasActiveFilters?: boolean;
  /** Callback to clear all filters */
  onClearFilters?: () => void;
  /** Whether the header should be sticky on scroll */
  sticky?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * DiscoveryHeader - Combined header with search, location, and filters
 *
 * Story 3.10: Discovery Page Layout - AC1, AC2, AC3, AC5
 *
 * Features:
 * - Prominent search bar
 * - Location indicator
 * - Filter chips (cuisine, price, rating)
 * - Map toggle button
 * - Responsive layout
 *
 * @example
 * ```tsx
 * <DiscoveryHeader
 *   query={query}
 *   onQueryChange={setQuery}
 *   viewMode={viewMode}
 *   onViewModeChange={setViewMode}
 * />
 * ```
 */
export function DiscoveryHeader({
  query,
  onQueryChange,
  cuisine,
  onCuisineChange,
  priceRange,
  onPriceRangeChange,
  minRating,
  onMinRatingChange,
  location,
  onLocationChange,
  viewMode = 'list',
  onViewModeChange,
  hasActiveFilters = false,
  onClearFilters,
  sticky = false,
  className,
}: DiscoveryHeaderProps) {
  return (
    <div
      className={cn(
        'space-y-4',
        sticky && 'sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 pb-4 -mx-4 px-4 pt-4',
        className
      )}
    >
      {/* Search Bar - Full width */}
      <SearchBar
        value={query}
        onChange={onQueryChange}
        placeholder="Search restaurants by name..."
      />

      {/* Location + Filters + View Toggle Row */}
      <div className="flex items-center gap-2">
        {/* Location indicator */}
        <LocationIndicator
          location={location}
          onLocationChange={onLocationChange}
        />

        {/* Divider */}
        <div className="h-6 w-px bg-border shrink-0" />

        {/* Filter chips - scrollable container takes remaining space */}
        <div className="flex-1 min-w-0">
          <FilterChips
            cuisine={cuisine}
            onCuisineChange={onCuisineChange}
            priceRange={priceRange}
            onPriceRangeChange={onPriceRangeChange}
            minRating={minRating}
            onMinRatingChange={onMinRatingChange}
            hasActiveFilters={hasActiveFilters}
            onClearAll={onClearFilters}
          />
        </div>

        {/* View toggle - fixed at end */}
        {onViewModeChange && (
          <MapToggle
            mode={viewMode}
            onModeChange={onViewModeChange}
            className="shrink-0 ml-2"
          />
        )}
      </div>
    </div>
  );
}
