'use client';

import { MapPin, Star, Calendar } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { BLUR_PLACEHOLDER } from '@/lib/constants/images';
import { cn } from '@/lib/utils';

import { FavoriteButton } from './FavoriteButton';

/**
 * RestaurantCard Props
 */
interface RestaurantCardProps {
  /** Restaurant ID */
  id: string;
  /** Restaurant name */
  name: string;
  /** URL slug */
  slug: string;
  /** Cuisine types */
  cuisine: string[];
  /** Price range (1-4) */
  priceRange: number;
  /** Average rating (0-5) */
  rating: number;
  /** Number of reviews */
  reviewCount: number;
  /** Photo URLs */
  photos: string[];
  /** Restaurant address */
  address?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  /** Whether to show the favorite button */
  showFavoriteButton?: boolean;
  /** Whether to show the book button */
  showBookButton?: boolean;
  /** Callback when Book button is clicked */
  onBookClick?: (restaurant: { id: string; name: string }) => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Format price range as dollar signs
 */
function formatPriceRange(priceRange: number): string {
  return '$'.repeat(Math.min(4, Math.max(1, priceRange)));
}

/**
 * Format address for display
 */
function formatAddress(address?: RestaurantCardProps['address']): string {
  if (!address) return '';
  const parts = [address.city, address.state].filter(Boolean);
  return parts.join(', ');
}

/**
 * RestaurantCard Component (Story 3.8)
 *
 * A card component for displaying restaurant summary in lists/grids.
 *
 * Features:
 * - Hero image with blur placeholder
 * - Name, cuisine, rating display
 * - Price range indicator
 * - Location preview
 * - Optional favorite button
 * - Link to restaurant detail page
 *
 * @example
 * ```tsx
 * <RestaurantCard
 *   id="123"
 *   name="Bella Italia"
 *   slug="bella-italia"
 *   cuisine={["Italian", "Pizza"]}
 *   priceRange={2}
 *   rating={4.5}
 *   reviewCount={120}
 *   photos={["photo1.jpg"]}
 *   showFavoriteButton
 * />
 * ```
 */
export function RestaurantCard({
  id,
  name,
  slug,
  cuisine,
  priceRange,
  rating,
  reviewCount,
  photos,
  address,
  showFavoriteButton = true,
  showBookButton = false,
  onBookClick,
  className,
}: RestaurantCardProps) {
  const primaryPhoto = photos[0] || '/placeholder-restaurant.jpg';
  const cuisineDisplay = cuisine.slice(0, 2).join(' • ');
  const locationDisplay = formatAddress(address);

  return (
    <Link href={`/restaurants/${slug}`} className={cn('block group', className)}>
      <Card className="overflow-hidden transition-shadow hover:shadow-md">
        {/* Image container */}
        <div className="relative aspect-[4/3] overflow-hidden">
          <Image
            src={primaryPhoto}
            alt={`${name} restaurant`}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            placeholder="blur"
            blurDataURL={BLUR_PLACEHOLDER}
          />

          {/* Favorite button overlay */}
          {showFavoriteButton && (
            <div className="absolute top-2 right-2">
              <FavoriteButton
                restaurantId={id}
                size="sm"
                variant="overlay"
              />
            </div>
          )}

          {/* Price range badge */}
          <div className="absolute bottom-2 left-2">
            <span className="bg-black/60 text-white text-xs px-2 py-1 rounded backdrop-blur-sm">
              {formatPriceRange(priceRange)}
            </span>
          </div>
        </div>

        <CardContent className="p-3">
          {/* Name */}
          <h3 className="font-semibold text-base truncate group-hover:text-primary transition-colors">
            {name}
          </h3>

          {/* Cuisine */}
          <p className="text-sm text-muted-foreground truncate mt-0.5">
            {cuisineDisplay}
          </p>

          {/* Rating and location row */}
          <div className="flex items-center justify-between mt-2">
            {/* Rating */}
            <div className="flex items-center gap-1">
              <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
              <span className="text-sm font-medium">{rating.toFixed(1)}</span>
              <span className="text-xs text-muted-foreground">
                ({reviewCount})
              </span>
            </div>

            {/* Location */}
            {locationDisplay && (
              <div className="flex items-center gap-1 text-muted-foreground">
                <MapPin className="h-3 w-3" />
                <span className="text-xs truncate max-w-24">{locationDisplay}</span>
              </div>
            )}
          </div>

          {/* Book Now button */}
          {showBookButton && onBookClick && (
            <Button
              size="sm"
              className="w-full mt-3"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onBookClick({ id, name });
              }}
            >
              <Calendar className="h-4 w-4 mr-2" />
              Book Now
            </Button>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

export default RestaurantCard;
