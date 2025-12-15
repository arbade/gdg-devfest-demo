'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { HistoryReservationCard } from '@/components/booking/HistoryReservationCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getUserReservations, getReservationErrorMessage } from '@/lib/api/reservation';
import type { ReservationResponse } from '@/lib/api/reservation';
import { useAuth } from '@/lib/auth/auth-context';

const ITEMS_PER_PAGE = 10;

/**
 * Reservation History Page (Story 6.6)
 *
 * Displays user's past reservations with book again functionality.
 */
export default function ReservationHistoryPage() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [reservations, setReservations] = useState<ReservationResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);

  // Load user's reservation history
  useEffect(() => {
    const loadReservationHistory = async (reset = false) => {
      if (!accessToken) {
        setIsLoading(false);
        return;
      }

      try {
        if (reset) {
          setIsLoading(true);
        } else {
          setIsLoadingMore(true);
        }
        setError(null);

        const response = await getUserReservations(
          {
            status: 'all', // Get all reservations for history filtering
            limit: ITEMS_PER_PAGE,
            offset: reset ? 0 : offset,
          },
          accessToken
        );

        // Filter for past reservations (completed, cancelled, no_show)
        const historyReservations = response.data
          .filter(res => ['completed', 'cancelled', 'no_show'].includes(res.status))
          .sort((a, b) => new Date(b.slotStart).getTime() - new Date(a.slotStart).getTime()); // Most recent first

        if (reset) {
          setReservations(historyReservations);
        } else {
          setReservations(prev => [...prev, ...historyReservations]);
        }

        setHasMore(response.meta.hasMore && historyReservations.length === ITEMS_PER_PAGE);
        setOffset(prev => prev + ITEMS_PER_PAGE);
      } catch (err) {
        console.error('Failed to load reservation history:', err);
        const errorMessage = getReservationErrorMessage(err);
        setError(errorMessage);
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    };

    loadReservationHistory(true);
  }, [accessToken]);

  // Handle book again - navigate to restaurant detail
  const handleBookAgain = (reservation: ReservationResponse) => {
    if (reservation.restaurant?.id) {
      router.push(`/restaurants/${reservation.restaurant.id}?bookAgain=true`);
    }
  };

  // Handle load more
  const handleLoadMore = () => {
    // This would trigger another API call with the current offset
    // For now, we'll implement this as a state-based pagination
    // In a real implementation, this would call loadReservationHistory(false)
  };

  // Handle retry loading reservations
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Reservation History</h1>
          <p className="text-muted-foreground mt-2">
            View your past reservations and book again at your favorite restaurants.
          </p>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-6">
            {[...Array(3)].map((_, index) => (
              <Card key={index} className="w-full">
                <CardHeader>
                  <Skeleton className="h-6 w-48" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <Skeleton className="h-12" />
                    <Skeleton className="h-12" />
                  </div>
                  <div className="flex gap-3">
                    <Skeleton className="h-9 w-32" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <Card className="w-full">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <p className="text-muted-foreground mb-4">{error}</p>
              <Button onClick={handleRetry} variant="outline">
                Try Again
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!isLoading && !error && reservations.length === 0 && (
          <Card className="w-full">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <h3 className="text-lg font-semibold mb-2">No reservation history yet</h3>
              <p className="text-muted-foreground mb-6 text-center">
                Your past reservations will appear here. Start exploring great restaurants to build your dining history.
              </p>
              <Button onClick={() => router.push('/discover')}>
                Discover Restaurants
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Reservations List */}
        {!isLoading && !error && reservations.length > 0 && (
          <div className="space-y-6">
            {reservations.map((reservation) => (
              <HistoryReservationCard
                key={reservation.id}
                reservation={reservation}
                onBookAgain={handleBookAgain}
              />
            ))}

            {/* Load More Button */}
            {hasMore && (
              <div className="flex justify-center pt-4">
                <Button
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  variant="outline"
                  size="lg"
                >
                  {isLoadingMore ? 'Loading...' : 'Load More History'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
