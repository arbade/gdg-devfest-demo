'use client';

import type { Reservation } from '@repo/shared-types';
import { format } from 'date-fns';
import { Edit, X, Copy, MapPin, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';


export interface ReservationCardProps {
  reservation: Reservation;
  onEdit?: (reservation: Reservation) => void;
  onCancel?: (reservation: Reservation) => void;
  onGetDirections?: (reservation: Reservation) => void;
}

export function ReservationCard({
  reservation,
  onEdit,
  onCancel,
  onGetDirections,
}: ReservationCardProps) {
  const [isCopying, setIsCopying] = useState(false);

  const handleCopyCode = async () => {
    setIsCopying(true);
    try {
      await navigator.clipboard.writeText(reservation.confirmationCode);
      // Could add toast notification here
    } catch (error) {
      // Silently handle clipboard errors
      console.warn('Failed to copy confirmation code:', error);
    } finally {
      setIsCopying(false);
    }
  };

  const getStatusVariant = (status: Reservation['status']) => {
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


  const canEdit = reservation.status === 'confirmed' || reservation.status === 'pending';
  const canCancel = reservation.status === 'confirmed' || reservation.status === 'pending';

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="flex items-center gap-3">
          {reservation.restaurant?.photo_url && (
            <Image
              src={reservation.restaurant.photo_url}
              alt={`${reservation.restaurant.name} restaurant`}
              width={48}
              height={48}
              className="w-12 h-12 rounded-lg object-cover"
            />
          )}
          <CardTitle className="text-lg">
            {reservation.restaurant?.name || 'Restaurant'}
          </CardTitle>
        </div>
        <Badge variant={getStatusVariant(reservation.status)}>
          {reservation.status.charAt(0).toUpperCase() + reservation.status.slice(1).replace('_', ' ')}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Date & Time */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="font-medium text-sm">Date</p>
            <p className="text-sm text-muted-foreground">
              {format(new Date(reservation.slotStart), 'EEEE, MMMM d, yyyy')}
            </p>
          </div>
          <div>
            <p className="font-medium text-sm">Time</p>
            <p className="text-sm text-muted-foreground">
              {format(new Date(reservation.slotStart), 'h:mm a')}
            </p>
          </div>
        </div>

        {/* Party Size & Confirmation Code */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="font-medium text-sm">Party Size</p>
            <p className="text-sm text-muted-foreground">
              {reservation.partySize} {reservation.partySize === 1 ? 'guest' : 'guests'}
            </p>
          </div>
          <div>
            <p className="font-medium text-sm">Confirmation Code</p>
            <div className="flex items-center gap-2">
              <p className="text-sm font-mono text-muted-foreground">
                {reservation.confirmationCode}
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopyCode}
                disabled={isCopying}
                className="h-6 w-6 p-0"
                aria-label={`Copy confirmation code ${reservation.confirmationCode}`}
              >
                {isCopying ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Special Requests */}
        {reservation.specialRequests && (
          <div>
            <p className="font-medium text-sm">Special Requests</p>
            <p className="text-sm text-muted-foreground">
              {reservation.specialRequests}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-2">
          {canEdit && onEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onEdit(reservation)}
              className="flex items-center gap-2"
            >
              <Edit className="h-4 w-4" />
              Edit
            </Button>
          )}

          {canCancel && onCancel && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onCancel(reservation)}
              className="flex items-center gap-2"
            >
              <X className="h-4 w-4" />
              Cancel
            </Button>
          )}

          {onGetDirections && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onGetDirections(reservation)}
              className="flex items-center gap-2"
            >
              <MapPin className="h-4 w-4" />
              Directions
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
