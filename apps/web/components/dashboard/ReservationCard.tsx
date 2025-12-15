'use client';

import { Reservation } from '@repo/shared-types';
import { format } from 'date-fns';
import { Users, Clock, MapPin } from 'lucide-react';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface ReservationCardProps {
  reservation: Reservation;
  isDragging?: boolean;
  showTableInfo?: boolean;
  id?: string;
}

export function ReservationCard({
  reservation,
  isDragging = false,
  showTableInfo = false,
  id
}: ReservationCardProps) {
  const slotTime = reservation.slotStart ? format(new Date(reservation.slotStart), 'HH:mm') : 'TBD';

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'confirmed': return 'default';
      case 'pending': return 'secondary';
      case 'seated': return 'outline';
      case 'completed': return 'outline';
      case 'cancelled': return 'destructive';
      case 'no_show': return 'destructive';
      default: return 'secondary';
    }
  };

  return (
    <Card
      id={id}
      className={cn(
        "transition-all duration-200 hover:shadow-md min-h-[80px]", // Increased touch target
        isDragging && "shadow-lg border-primary/50 bg-primary/5",
        "cursor-pointer touch-manipulation" // Better touch handling
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-xs">
                {reservation.guestName.split(' ').map(n => n[0]).join('').toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="font-medium text-sm leading-tight">
                {reservation.guestName}
              </div>
              <div className="text-xs text-muted-foreground">
                #{reservation.confirmationCode}
              </div>
            </div>
          </div>
          <Badge variant={getStatusVariant(reservation.status)} className="text-xs">
            {reservation.status.replace('_', ' ')}
          </Badge>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
          <div className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            <span>{reservation.partySize}</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            <span>{slotTime}</span>
          </div>
          {showTableInfo && reservation.tableNumber && (
            <div className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              <span>Table {reservation.tableNumber}</span>
            </div>
          )}
        </div>

        {reservation.specialRequests && (
          <div className="text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1 mt-2">
            📝 {reservation.specialRequests}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
