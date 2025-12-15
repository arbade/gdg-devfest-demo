'use client';

import { format } from 'date-fns';
import { RotateCcw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { ReservationResponse } from '@/lib/api/reservation';

export interface HistoryReservationCardProps {
  reservation: ReservationResponse;
  onBookAgain?: (reservation: ReservationResponse) => void;
}

export function HistoryReservationCard({
  reservation,
  onBookAgain,
}: HistoryReservationCardProps) {
  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'completed':
        return 'default';
      case 'cancelled':
        return 'destructive';
      case 'no_show':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  const formatStatus = (status: string) => {
    switch (status) {
      case 'no_show':
        return 'No Show';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="flex items-center gap-3">
          {reservation.restaurant?.photo_url && (
            <img
              src={reservation.restaurant.photo_url}
              alt={`${reservation.restaurant.name} restaurant`}
              className="w-12 h-12 rounded-lg object-cover"
              onError={(e) => {
                // Hide broken image
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          )}
          <CardTitle className="text-lg">
            {reservation.restaurant?.name || 'Restaurant'}
          </CardTitle>
        </div>
        <Badge variant={getStatusVariant(reservation.status)}>
          {formatStatus(reservation.status)}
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

        {/* Party Size */}
        <div>
          <p className="font-medium text-sm">Party Size</p>
          <p className="text-sm text-muted-foreground">
            {reservation.partySize} {reservation.partySize === 1 ? 'guest' : 'guests'}
          </p>
        </div>

        {/* Special Requests (if any) */}
        {reservation.specialRequests && (
          <div>
            <p className="font-medium text-sm">Special Requests</p>
            <p className="text-sm text-muted-foreground">
              {reservation.specialRequests}
            </p>
          </div>
        )}

        {/* Book Again Button */}
        <div className="flex justify-end pt-2">
          <Button
            variant="outline"
            onClick={() => onBookAgain?.(reservation)}
            className="flex items-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Book Again
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
