'use client';

import { X, Star, MapPin, ExternalLink } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

import type { MapRestaurant } from './MapContent';

/**
 * Props for RestaurantMapPreview component
 */
export interface RestaurantMapPreviewProps {
  /** Restaurant data to display */
  restaurant: MapRestaurant;
  /** Distance from search center (in km) */
  distance?: number;
  /** Callback when preview is closed */
  onClose?: () => void;
  /** Callback when "View Details" is clicked */
  onViewDetails?: () => void;
  /** Variant for different display modes */
  variant?: 'popup' | 'bottom-sheet';
}

/**
 * Price range display helper
 */
function PriceRange({ range }: { range: number }) {
  return (
    <span className="text-sm">
      <span className="text-foreground">{'$'.repeat(range)}</span>
      <span className="text-muted-foreground/40">{'$'.repeat(4 - range)}</span>
    </span>
  );
}

/**
 * RestaurantMapPreview - Preview card shown when a map marker is clicked
 *
 * Displays a compact summary of restaurant information with a link
 * to the full detail page.
 *
 * @example
 * ```tsx
 * <RestaurantMapPreview
 *   restaurant={selectedRestaurant}
 *   distance={1.2}
 *   onClose={() => setSelected(null)}
 *   variant="bottom-sheet"
 * />
 * ```
 */
export function RestaurantMapPreview({
  restaurant,
  distance,
  onClose,
  onViewDetails,
  variant = 'popup',
}: RestaurantMapPreviewProps) {
  const isBottomSheet = variant === 'bottom-sheet';

  return (
    <Card
      className={`
        ${isBottomSheet
          ? 'fixed bottom-0 left-0 right-0 rounded-t-xl rounded-b-none border-b-0 shadow-2xl z-[1001] animate-in slide-in-from-bottom duration-300'
          : 'w-[320px] shadow-lg'
        }
      `}
      data-testid="restaurant-map-preview"
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-2 right-2 z-10 p-1 rounded-full bg-black/30 hover:bg-black/50 text-white transition-colors"
        aria-label="Close preview"
      >
        <X className="h-4 w-4" />
      </button>

      <CardContent className={`p-0 ${isBottomSheet ? '' : ''}`}>
        <div className={`flex ${isBottomSheet ? 'flex-row gap-3 p-3' : 'flex-col'}`}>
          {/* Photo */}
          <div
            className={`
              relative overflow-hidden bg-muted
              ${isBottomSheet ? 'w-24 h-24 rounded-lg flex-shrink-0' : 'w-full aspect-[16/9]'}
            `}
          >
            {restaurant.photoUrl ? (
              <Image
                src={restaurant.photoUrl}
                alt={restaurant.name}
                fill
                className="object-cover"
                sizes={isBottomSheet ? '96px' : '320px'}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                <MapPin className="h-8 w-8" />
              </div>
            )}
          </div>

          {/* Info */}
          <div className={`flex-1 ${isBottomSheet ? '' : 'p-3'}`}>
            {/* Name */}
            <h3 className="font-semibold text-base line-clamp-1">{restaurant.name}</h3>

            {/* Cuisine */}
            <p className="text-sm text-muted-foreground line-clamp-1 mt-0.5">
              {restaurant.cuisine.slice(0, 3).join(' • ')}
            </p>

            {/* Rating, Price, Distance row */}
            <div className="flex items-center gap-3 mt-2 text-sm">
              {/* Rating */}
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                <span className="font-medium">{restaurant.rating.toFixed(1)}</span>
                <span className="text-muted-foreground">({restaurant.reviewCount})</span>
              </div>

              {/* Price */}
              <PriceRange range={restaurant.priceRange} />

              {/* Distance */}
              {distance !== undefined && (
                <span className="text-muted-foreground">
                  {distance < 1 ? `${Math.round(distance * 1000)}m` : `${distance.toFixed(1)}km`}
                </span>
              )}
            </div>

            {/* View Details button */}
            <div className={`mt-3 ${isBottomSheet ? 'flex gap-2' : ''}`}>
              <Link
                href={`/restaurants/${restaurant.slug}`}
                onClick={onViewDetails}
                className={isBottomSheet ? 'flex-1' : 'w-full'}
              >
                <Button
                  size={isBottomSheet ? 'default' : 'sm'}
                  className={`${isBottomSheet ? 'w-full' : 'w-full'}`}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View Details
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
