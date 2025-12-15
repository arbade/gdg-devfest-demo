'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';

import type { MapContentProps, MapRestaurant } from './MapContent';

/**
 * Loading skeleton for the map
 */
function MapSkeleton({ height = '400px' }: { height?: string }) {
  return (
    <div
      className="w-full bg-muted animate-pulse rounded-lg flex items-center justify-center"
      style={{ height }}
    >
      <div className="text-muted-foreground flex flex-col items-center gap-2">
        <svg
          className="w-8 h-8"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
          />
        </svg>
        <span className="text-sm">Loading map...</span>
      </div>
    </div>
  );
}

// Dynamically import MapContent with SSR disabled
// Leaflet requires browser APIs (window, document) that don't exist during SSR
const MapContent = dynamic(() => import('./MapContent'), {
  ssr: false,
});

/**
 * RestaurantMap - SSR-safe wrapper for the Leaflet map
 *
 * This component handles the dynamic import of Leaflet to avoid
 * SSR issues in Next.js. Leaflet requires browser APIs that don't
 * exist during server-side rendering.
 *
 * @example
 * ```tsx
 * <RestaurantMap
 *   restaurants={restaurants}
 *   onMarkerClick={(restaurant) => setSelected(restaurant)}
 *   showSearchAreaButton
 *   onSearchArea={(center, radius) => searchInArea(center, radius)}
 * />
 * ```
 */
export function RestaurantMap(props: MapContentProps) {
  return (
    <Suspense fallback={<MapSkeleton height={props.height} />}>
      <MapContent {...props} />
    </Suspense>
  );
}

// Re-export types for convenience
export type { MapContentProps, MapRestaurant };
