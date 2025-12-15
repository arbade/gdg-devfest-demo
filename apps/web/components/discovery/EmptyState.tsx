'use client';

import { SearchX, MapPin, Filter } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * EmptyState Props
 */
export interface EmptyStateProps {
  /** Whether any filters are active */
  hasFilters?: boolean;
  /** Callback to clear all filters */
  onClearFilters?: () => void;
  /** Callback to use current location */
  onUseLocation?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * EmptyState - Display when no search results are found
 *
 * Story 3.10: Discovery Page Layout - AC8
 *
 * Features:
 * - Friendly message and illustration
 * - Suggestions to adjust filters or try different search
 * - CTA buttons for actions
 *
 * @example
 * ```tsx
 * <EmptyState
 *   hasFilters={hasActiveFilters}
 *   onClearFilters={clearFilters}
 * />
 * ```
 */
export function EmptyState({
  hasFilters = false,
  onClearFilters,
  onUseLocation,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-16 px-4 text-center',
        className
      )}
      role="status"
      aria-live="polite"
    >
      {/* Icon */}
      <div className="mb-6 rounded-full bg-muted p-4">
        <SearchX className="h-12 w-12 text-muted-foreground" />
      </div>

      {/* Message */}
      <h3 className="text-xl font-semibold mb-2">No restaurants found</h3>
      <p className="text-muted-foreground max-w-md mb-6">
        {hasFilters
          ? "We couldn't find any restaurants matching your filters. Try adjusting your search criteria."
          : "We couldn't find any restaurants in this area. Try searching for a different location or cuisine."}
      </p>

      {/* Suggestions */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        {hasFilters && onClearFilters && (
          <Button
            variant="default"
            onClick={onClearFilters}
            className="gap-2"
          >
            <Filter className="h-4 w-4" />
            Clear all filters
          </Button>
        )}

        {onUseLocation && (
          <Button
            variant={hasFilters ? 'outline' : 'default'}
            onClick={onUseLocation}
            className="gap-2"
          >
            <MapPin className="h-4 w-4" />
            Search near me
          </Button>
        )}
      </div>

      {/* Additional suggestions */}
      <div className="mt-8 text-sm text-muted-foreground">
        <p className="font-medium mb-2">Suggestions:</p>
        <ul className="space-y-1">
          <li>Try searching for a different cuisine type</li>
          <li>Expand your search radius</li>
          <li>Check if you have the right location set</li>
        </ul>
      </div>
    </div>
  );
}
