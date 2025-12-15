'use client';

import type { Reservation } from '@repo/shared-types';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { CancelReservationDialog } from '@/components/booking/CancelReservationDialog';
import { EditReservationModal } from '@/components/booking/EditReservationModal';
import { ReservationCard } from '@/components/booking/ReservationCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cancelReservation, getUserReservations, getReservationErrorMessage } from '@/lib/api/reservation';
import { useAuth } from '@/lib/auth/auth-context';
import { showBookingSuccessToast, showBookingErrorToast } from '@/lib/booking-toast';


/**
 * User Reservations Page (Story 6.5)
 *
 * Displays user's upcoming reservations with full management capabilities.
 */

/**
 * User Reservations Page (Story 6.5 prerequisite)
 *
 * Displays user's reservations with edit functionality.
 * This is a simplified version for the edit modal integration.
 */
export default function ReservationsPage() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [editingReservation, setEditingReservation] = useState<Reservation | null>(null);
  const [cancellingReservation, setCancellingReservation] = useState<Reservation | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detect guest token from localStorage (set by guest reservation flow)
  useEffect(() => {
    const storedToken = localStorage.getItem('guestToken');
    if (storedToken) {
      setGuestToken(storedToken);
    }
  }, []);

  // Load user's reservations
  useEffect(() => {
    const loadReservations = async () => {
      if (!accessToken) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError(null);

        const response = await getUserReservations(
          {
            status: 'all', // Get all reservations, we'll filter client-side for now
            // TODO: Update API to support array of statuses: ['pending', 'confirmed']
          },
          accessToken
        );

        // Filter for upcoming reservations (pending, confirmed) and sort by date
        const upcomingReservations = response.data
          .filter(res => res.status === 'pending' || res.status === 'confirmed')
          .sort((a, b) => new Date(a.slotStart).getTime() - new Date(b.slotStart).getTime());

        setReservations(upcomingReservations);
      } catch (err) {
        const errorMessage = getReservationErrorMessage(err);
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    loadReservations();
  }, [accessToken]);

  // Handle reservation update from modal

  // Handle reservation cancellation
  const handleCancelReservation = async (reason?: string) => {
    if (!cancellingReservation) return;

    setIsCancelling(true);
    try {
      // Call cancel reservation API with JWT token or guest token
      await cancelReservation(
        cancellingReservation.id,
        { reason },
        accessToken || guestToken || undefined
      );

      // Update local state on success
      setReservations(prev =>
        prev.map(res =>
          res.id === cancellingReservation.id
            ? { ...res, status: 'cancelled' as const, cancelledAt: new Date() }
            : res
        )
      );

      setCancellingReservation(null);
      // Show success message with toast
      showBookingSuccessToast({
        confirmationCode: cancellingReservation.confirmationCode,
        restaurantName: cancellingReservation.restaurant?.name || 'Restaurant',
        reservationId: cancellingReservation.id,
      });
      // TODO: Email notification sent via Epic 5 (Notification Service)
    } catch (error) {
      const errorMessage = getReservationErrorMessage(error);
      showBookingErrorToast('Cancellation Failed', errorMessage);
    } finally {
      setIsCancelling(false);
    }
  };

  // Handle edit reservation
  const handleEditReservation = (reservation: Reservation) => {
    setEditingReservation(reservation);
  };

  // Handle cancel reservation dialog
  const handleCancelReservationDialog = (reservation: Reservation) => {
    setCancellingReservation(reservation);
  };

  // Handle get directions - open Google Maps with restaurant location
  const handleGetDirections = (reservation: Reservation) => {
    if (reservation.restaurant?.name) {
      // For now, just search by restaurant name
      // In a real implementation, this would use actual coordinates
      const query = encodeURIComponent(reservation.restaurant.name);
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;
      window.open(mapsUrl, '_blank', 'noopener,noreferrer');
    }
  };

  // Handle retry loading reservations
  const handleRetry = () => {
    window.location.reload();
  };


  return (
    <>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold">My Reservations</h1>
                <p className="text-muted-foreground mt-2">
                  Manage your upcoming reservations and dining plans.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => router.push('/reservations/history')}
                className="flex items-center gap-2"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                View History
              </Button>
            </div>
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
                    <div className="grid grid-cols-2 gap-4">
                      <Skeleton className="h-12" />
                      <Skeleton className="h-12" />
                    </div>
                    <div className="flex gap-3">
                      <Skeleton className="h-9 w-32" />
                      <Skeleton className="h-9 w-40" />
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
                <h3 className="text-lg font-semibold mb-2">No upcoming reservations</h3>
                <p className="text-muted-foreground mb-6 text-center">
                  You don&apos;t have any upcoming reservations. Discover great restaurants to book your next meal.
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
                <ReservationCard
                  key={reservation.id}
                  reservation={reservation}
                  onEdit={handleEditReservation}
                  onCancel={handleCancelReservationDialog}
                  onGetDirections={handleGetDirections}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Reservation Modal */}
      {editingReservation && (
        <EditReservationModal
          reservation={editingReservation}
          isOpen={true}
          onClose={() => setEditingReservation(null)}
          onSuccess={(updatedReservation) => {
            setReservations(prev =>
              prev.map(res =>
                res.id === updatedReservation.id ? updatedReservation : res
              )
            );
            setEditingReservation(null);
          }}
        />
      )}

      {/* Cancel Reservation Dialog */}
      {cancellingReservation && (
        <CancelReservationDialog
          reservation={cancellingReservation}
          isOpen={true}
          onClose={() => setCancellingReservation(null)}
          onConfirm={handleCancelReservation}
          isLoading={isCancelling}
        />
      )}
    </>
  );
}
