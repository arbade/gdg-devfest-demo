'use client';

import { ArrowLeft, Heart, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { RestaurantCard } from '@/components/restaurant';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useFavorites } from '@/hooks/useFavorites';
import { useAuth } from '@/lib/auth/auth-context';

/**
 * Loading skeleton for restaurant cards
 */
function RestaurantCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <div className="aspect-[4/3] bg-muted animate-pulse" />
      <CardContent className="p-3 space-y-2">
        <div className="h-5 w-3/4 bg-muted animate-pulse rounded" />
        <div className="h-4 w-1/2 bg-muted animate-pulse rounded" />
        <div className="flex justify-between mt-2">
          <div className="h-4 w-16 bg-muted animate-pulse rounded" />
          <div className="h-4 w-20 bg-muted animate-pulse rounded" />
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Empty state component (AC6)
 */
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center mb-6">
        <Heart className="h-12 w-12 text-muted-foreground" />
      </div>
      <h2 className="text-xl font-semibold mb-2">No favorites yet</h2>
      <p className="text-muted-foreground mb-6 max-w-sm">
        Start exploring restaurants and save your favorites by tapping the heart icon.
      </p>
      <Link href="/">
        <Button>
          <Search className="h-4 w-4 mr-2" />
          Discover Restaurants
        </Button>
      </Link>
    </div>
  );
}

/**
 * Favorites Page (Story 3.8 - AC3, AC6)
 *
 * Protected route that displays user's favorite restaurants.
 *
 * Features:
 * - Redirects to login if not authenticated (AC4)
 * - Shows loading skeleton while fetching
 * - Displays favorites in a responsive grid
 * - Shows empty state with CTA when no favorites (AC6)
 * - Pagination/infinite scroll for large lists
 */
export default function FavoritesPage() {
  const router = useRouter();
  const { isAuthenticated, accessToken } = useAuth();
  const { favorites, isLoading, hasMore, loadMore, refresh, total } = useFavorites();

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login?returnUrl=/profile/favorites');
    }
  }, [isAuthenticated, router]);

  // Load favorites on mount and when authenticated
  useEffect(() => {
    if (isAuthenticated && accessToken) {
      refresh();
    }
  }, [isAuthenticated, accessToken, refresh]);

  // Don't render until auth check is complete
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="container mx-auto max-w-6xl py-8 px-4">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/profile">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
            <span className="sr-only">Back to profile</span>
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">My Favorites</h1>
          {!isLoading && total > 0 && (
            <p className="text-sm text-muted-foreground">
              {total} restaurant{total !== 1 ? 's' : ''} saved
            </p>
          )}
        </div>
      </div>

      {/* Loading state */}
      {isLoading && favorites.length === 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <RestaurantCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Empty state (AC6) */}
      {!isLoading && favorites.length === 0 && <EmptyState />}

      {/* Favorites grid (AC3) */}
      {favorites.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {favorites.map((favorite) => (
              <RestaurantCard
                key={favorite.id}
                id={favorite.restaurant.id}
                name={favorite.restaurant.name}
                slug={favorite.restaurant.slug}
                cuisine={favorite.restaurant.cuisine}
                priceRange={favorite.restaurant.priceRange}
                rating={favorite.restaurant.rating}
                reviewCount={favorite.restaurant.reviewCount}
                photos={favorite.restaurant.photos}
                address={favorite.restaurant.address}
                showFavoriteButton={true}
              />
            ))}
          </div>

          {/* Load more button */}
          {hasMore && (
            <div className="flex justify-center mt-8">
              <Button
                variant="outline"
                onClick={loadMore}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Loading...
                  </>
                ) : (
                  'Load More'
                )}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
