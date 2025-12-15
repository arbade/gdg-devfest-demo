'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AccountCreationPrompt } from '@/components/booking/account-creation-prompt';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  validateGuestToken,
  getGuestReservation,
  updateGuestReservation,
  cancelGuestReservation,
  getGuestTokenErrorMessage,
  type GuestReservation,
} from '@/lib/api/auth';

/**
 * Guest Reservation Management Page (AC4, AC5, AC6)
 *
 * Allows guest users to view, modify, and cancel their reservations
 * using a token from their confirmation email.
 *
 * URL: /reservations/manage?token={guestToken}
 *
 * Features:
 * - Validates token on page load
 * - Displays reservation details if valid
 * - Shows edit/cancel buttons
 * - Handles expired/invalid token states
 */
export default function GuestReservationManagePage() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [reservation, setReservation] = useState<GuestReservation | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editSuccess, setEditSuccess] = useState(false);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editPartySize, setEditPartySize] = useState(0);

  // Validate token and fetch reservation on mount
  useEffect(() => {
    if (!token) {
      setError('No reservation token provided. Please use the link from your confirmation email.');
      setIsLoading(false);
      return;
    }

    const validateAndFetch = async () => {
      try {
        // First validate the token
        const validationResult = await validateGuestToken(token);

        if (!validationResult.valid) {
          setError('This link is invalid. Please check the link or contact the restaurant.');
          setIsLoading(false);
          return;
        }

        // Then fetch the reservation
        const reservationData = await getGuestReservation(token);
        setReservation(reservationData);
      } catch (err: unknown) {
        const message = getGuestTokenErrorMessage(err);
        setError(message);
        if (err && typeof err === 'object' && 'code' in err) {
          setErrorCode((err as { code: string }).code);
        }
      } finally {
        setIsLoading(false);
      }
    };

    validateAndFetch();
  }, [token]);

  // Handle cancel reservation
  const handleCancel = async () => {
    if (!token) return;

    setIsCancelling(true);
    try {
      await cancelGuestReservation(token);
      setCancelSuccess(true);
      setShowCancelConfirm(false);
      // Update local state to show cancelled status
      if (reservation) {
        setReservation({ ...reservation, status: 'cancelled' });
      }
    } catch (err: unknown) {
      const message = getGuestTokenErrorMessage(err);
      setError(message);
    } finally {
      setIsCancelling(false);
    }
  };

  // Start editing mode
  const handleStartEdit = () => {
    if (!reservation) return;
    const date = new Date(reservation.slotStart);
    setEditDate(date.toISOString().split('T')[0]);
    setEditTime(date.toTimeString().slice(0, 5));
    setEditPartySize(reservation.partySize);
    setIsEditing(true);
    setEditSuccess(false);
  };

  // Handle save edit
  const handleSaveEdit = async () => {
    if (!token || !reservation) return;

    setIsSaving(true);
    setError(null);
    try {
      // Construct the new slotStart from date and time
      const newSlotStart = `${editDate}T${editTime}:00`;

      const updated = await updateGuestReservation(token, {
        slotStart: newSlotStart,
        partySize: editPartySize,
      });

      setReservation(updated);
      setIsEditing(false);
      setEditSuccess(true);
    } catch (err: unknown) {
      const message = getGuestTokenErrorMessage(err);
      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setIsEditing(false);
    setError(null);
  };

  // Format date for display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Format time for display
  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  // Get status badge color
  const getStatusBadgeVariant = (status: GuestReservation['status']): 'default' | 'secondary' | 'destructive' | 'outline' => {
    switch (status) {
      case 'confirmed':
        return 'default';
      case 'pending':
        return 'secondary';
      case 'cancelled':
        return 'destructive';
      case 'completed':
        return 'outline';
      case 'no_show':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="container mx-auto max-w-2xl py-8 px-4">
        <Card>
          <CardContent className="p-8">
            <div className="flex items-center justify-center">
              <div
                className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"
                role="status"
                aria-label="Loading"
              />
              <span className="ml-3 text-muted-foreground">
                Loading your reservation...
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Error state (AC6: expired/invalid token)
  if (error) {
    return (
      <div className="container mx-auto max-w-2xl py-8 px-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">
              {errorCode === 'GUEST_TOKEN_EXPIRED'
                ? 'Link Expired'
                : 'Unable to Access Reservation'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div role="alert" className="space-y-4">
              <p className="text-muted-foreground">{error}</p>
              {errorCode === 'GUEST_TOKEN_EXPIRED' && (
                <div className="p-4 bg-muted rounded-md">
                  <p className="text-sm">
                    <strong>Note:</strong> Your reservation is still valid. Only the
                    management link has expired. Please contact the restaurant
                    directly to manage your reservation.
                  </p>
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="outline" onClick={() => (window.location.href = '/')}>
              Return to Home
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  // No reservation found
  if (!reservation) {
    return (
      <div className="container mx-auto max-w-2xl py-8 px-4">
        <Card>
          <CardHeader>
            <CardTitle>Reservation Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              We couldn&apos;t find your reservation. It may have been cancelled or
              the link may be incorrect.
            </p>
          </CardContent>
          <CardFooter>
            <Button variant="outline" onClick={() => (window.location.href = '/')}>
              Return to Home
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  // Success state - show reservation details (AC5)
  return (
    <div className="container mx-auto max-w-2xl py-8 px-4 space-y-6">
      {/* Edit Success Message */}
      {editSuccess && (
        <div
          role="status"
          className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md text-green-800 dark:text-green-200"
        >
          <p className="font-medium">Reservation Updated</p>
          <p className="text-sm mt-1">
            Your reservation has been successfully updated.
          </p>
        </div>
      )}

      {/* Cancel Success Message */}
      {cancelSuccess && (
        <div
          role="status"
          className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md text-green-800 dark:text-green-200"
        >
          <p className="font-medium">Reservation Cancelled</p>
          <p className="text-sm mt-1">
            Your reservation has been successfully cancelled. A confirmation
            email will be sent to {reservation.guestInfo.email}.
          </p>
        </div>
      )}

      {/* Reservation Details Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle>Your Reservation</CardTitle>
          <Badge variant={getStatusBadgeVariant(reservation.status)}>
            {reservation.status.charAt(0).toUpperCase() + reservation.status.slice(1)}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Confirmation Code */}
          <div className="p-4 bg-muted rounded-md text-center">
            <p className="text-sm text-muted-foreground">Confirmation Code</p>
            <p className="text-2xl font-mono font-bold tracking-wider">
              {reservation.confirmationCode}
            </p>
          </div>

          {/* Restaurant Info */}
          <div className="space-y-2">
            <h3 className="font-semibold">Restaurant</h3>
            <p className="text-lg">{reservation.restaurant.name}</p>
            {reservation.restaurant.address && (
              <p className="text-sm text-muted-foreground">
                {reservation.restaurant.address}
              </p>
            )}
            {reservation.restaurant.phone && (
              <p className="text-sm text-muted-foreground">
                Phone: {reservation.restaurant.phone}
              </p>
            )}
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <h3 className="font-semibold text-sm text-muted-foreground">Date</h3>
              <p>{formatDate(reservation.slotStart)}</p>
            </div>
            <div className="space-y-1">
              <h3 className="font-semibold text-sm text-muted-foreground">Time</h3>
              <p>{formatTime(reservation.slotStart)}</p>
            </div>
          </div>

          {/* Party Size */}
          <div className="space-y-1">
            <h3 className="font-semibold text-sm text-muted-foreground">
              Party Size
            </h3>
            <p>
              {reservation.partySize}{' '}
              {reservation.partySize === 1 ? 'guest' : 'guests'}
            </p>
          </div>

          {/* Guest Info */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm text-muted-foreground">
              Guest Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
              <p>
                <span className="text-muted-foreground">Name:</span>{' '}
                {reservation.guestInfo.name}
              </p>
              <p>
                <span className="text-muted-foreground">Email:</span>{' '}
                {reservation.guestInfo.email}
              </p>
              <p>
                <span className="text-muted-foreground">Phone:</span>{' '}
                {reservation.guestInfo.phone}
              </p>
            </div>
          </div>

          {/* Special Requests */}
          {reservation.specialRequests && (
            <div className="space-y-1">
              <h3 className="font-semibold text-sm text-muted-foreground">
                Special Requests
              </h3>
              <p className="text-sm">{reservation.specialRequests}</p>
            </div>
          )}
        </CardContent>

        {/* Action Buttons (AC5) */}
        {reservation.status !== 'cancelled' && reservation.status !== 'completed' && (
          <CardFooter className="flex flex-col gap-4">
            {/* Edit Form */}
            {isEditing ? (
              <div className="w-full space-y-4">
                <h4 className="font-semibold text-sm">Edit Reservation</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-date">Date</Label>
                    <Input
                      id="edit-date"
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      disabled={isSaving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-time">Time</Label>
                    <Input
                      id="edit-time"
                      type="time"
                      value={editTime}
                      onChange={(e) => setEditTime(e.target.value)}
                      disabled={isSaving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-party-size">Party Size</Label>
                    <Input
                      id="edit-party-size"
                      type="number"
                      min={1}
                      max={20}
                      value={editPartySize}
                      onChange={(e) => setEditPartySize(Number(e.target.value))}
                      disabled={isSaving}
                    />
                  </div>
                </div>
                {error && (
                  <p role="alert" className="text-sm text-destructive">{error}</p>
                )}
                <div className="flex gap-3 justify-end">
                  <Button
                    variant="outline"
                    onClick={handleCancelEdit}
                    disabled={isSaving}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSaveEdit}
                    disabled={isSaving}
                  >
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </div>
            ) : showCancelConfirm ? (
              <div className="w-full space-y-3">
                <p className="text-sm text-center text-muted-foreground">
                  Are you sure you want to cancel this reservation?
                </p>
                <div className="flex gap-3 justify-center">
                  <Button
                    variant="outline"
                    onClick={() => setShowCancelConfirm(false)}
                    disabled={isCancelling}
                  >
                    Keep Reservation
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleCancel}
                    disabled={isCancelling}
                  >
                    {isCancelling ? 'Cancelling...' : 'Yes, Cancel'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 w-full">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={handleStartEdit}
                >
                  Edit Reservation
                </Button>
                <Button
                  variant="destructive"
                  className="w-full sm:w-auto"
                  onClick={() => setShowCancelConfirm(true)}
                >
                  Cancel Reservation
                </Button>
              </div>
            )}
          </CardFooter>
        )}
      </Card>

      {/* Account Creation Prompt (AC7) */}
      {reservation.status === 'confirmed' && (
        <AccountCreationPrompt
          email={reservation.guestInfo.email}
          guestName={reservation.guestInfo.name}
        />
      )}
    </div>
  );
}
