'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useCallback } from 'react';

import { RestaurantCard } from '@/components/restaurant/RestaurantCard';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Restaurant data for grid display
 */
export interface RestaurantGridItem {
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
}

/**
 * RestaurantGrid Props
 */
export interface RestaurantGridProps {
  /** List of restaurants to display */
  restaurants: RestaurantGridItem[];
  /** Whether initial data is loading */
  isLoading?: boolean;
  /** Whether there are more results to load */
  hasNextPage?: boolean;
  /** Whether more results are currently being fetched */
  isFetchingNextPage?: boolean;
  /** Callback to load more results */
  onLoadMore?: () => void;
  /** Number of skeleton cards to show while loading */
  skeletonCount?: number;
  /** Additional CSS classes */
  className?: string;
}

/**
 * RestaurantCardSkeleton - Loading placeholder for restaurant card
 */
function RestaurantCardSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="aspect-[4/3] w-full rounded-lg" />
      <div className="space-y-2 px-1">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-20" />
        </div>
      </div>
    </div>
  );
}

/**
 * RestaurantGrid - Responsive grid of restaurant cards
 *
 * Story 3.10: Discovery Page Layout - AC4, AC6
 *
 * Features:
 * - Responsive CSS grid (1 col mobile, 2 tablet, 3-4 desktop)
 * - Skeleton loading state
 * - Infinite scroll with IntersectionObserver
 * - Loading more indicator
 *
 * @example
 * ```tsx
 * <RestaurantGrid
 *   restaurants={restaurants}
 *   isLoading={isLoading}
 *   hasNextPage={hasNextPage}
 *   onLoadMore={fetchNextPage}
 * />
 * ```
 */
export function RestaurantGrid({
  restaurants,
  isLoading = false,
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
  skeletonCount = 8,
  className,
}: RestaurantGridProps) {
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Set up intersection observer for infinite scroll
  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [entry] = entries;
      if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
        onLoadMore?.();
      }
    },
    [hasNextPage, isFetchingNextPage, onLoadMore]
  );

  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(handleObserver, {
      root: null,
      rootMargin: '100px',
      threshold: 0.1,
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [handleObserver]);

  return (
    <div className={cn('space-y-6', className)}>
      {/* Grid */}
      <div
        className={cn(
          'grid gap-4',
          'grid-cols-1',
          'sm:grid-cols-2',
          'lg:grid-cols-3',
          'xl:grid-cols-4'
        )}
      >
        {/* Loading skeletons */}
        {isLoading &&
          restaurants.length === 0 &&
          Array.from({ length: skeletonCount }).map((_, i) => (
            <RestaurantCardSkeleton key={`skeleton-${i}`} />
          ))}

        {/* Restaurant cards */}
        {restaurants.map((restaurant) => (
          <RestaurantCard
            key={restaurant.id}
            id={restaurant.id}
            name={restaurant.name}
            slug={restaurant.slug}
            cuisine={restaurant.cuisine}
            priceRange={restaurant.priceRange}
            rating={restaurant.rating}
            reviewCount={restaurant.reviewCount}
            photos={restaurant.photos}
            address={restaurant.address}
            showFavoriteButton
          />
        ))}

        {/* Loading more skeletons */}
        {isFetchingNextPage &&
          Array.from({ length: 4 }).map((_, i) => (
            <RestaurantCardSkeleton key={`loading-${i}`} />
          ))}
      </div>

      {/* Load more trigger element */}
      {hasNextPage && (
        <div
          ref={loadMoreRef}
          className="flex items-center justify-center py-8"
        >
          {isFetchingNextPage && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading more restaurants...</span>
            </div>
          )}
        </div>
      )}

      {/* End of results indicator */}
      {!hasNextPage && restaurants.length > 0 && (
        <p className="text-center text-sm text-muted-foreground py-4">
          You've seen all {restaurants.length} restaurants
        </p>
      )}
    </div>
  );
}
