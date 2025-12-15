'use client';

import { DndContext, DragOverlay, DragStartEvent, DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Reservation } from '@repo/shared-types';
import { Users, Clock, Filter } from 'lucide-react';
import { useState, useCallback } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useRealtimeReservations } from '@/hooks/useRealtimeReservations';

import { DraggableReservation } from './DraggableReservation';
import { ReservationCard } from './ReservationCard';

import { ScrollArea } from '@/components/ui/scroll-area';

// Constants for drag and drop validation
const DRAG_TIME_WINDOWS = {
  EARLY_ARRIVAL_MINUTES: -15, // Allow reservations 15 minutes early
  NEXT_30_MINUTES: 30,
  NEXT_60_MINUTES: 60,
  NEXT_120_MINUTES: 120,
} as const;

interface ReservationSidebarProps {
  restaurantId: string;
  accessToken: string;
  onReservationDragStart?: (reservation: Reservation) => void;
  onReservationDrop?: (reservation: Reservation, tableId: string) => void;
}

export function ReservationSidebar({
  restaurantId,
  accessToken,
  onReservationDragStart,
  onReservationDrop,
}: ReservationSidebarProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [timeFilter, setTimeFilter] = useState<'all' | 'next-30' | 'next-60' | 'next-120'>('next-30');
  const [activeReservation, setActiveReservation] = useState<Reservation | null>(null);
  const [isDragOperationInProgress, setIsDragOperationInProgress] = useState(false);

  // Configure sensors for accessibility
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Require 8px of movement before drag starts
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Get upcoming reservations
  const { data: reservationsData, loading } = useRealtimeReservations({
    query: {
      status: 'confirmed',
      date: new Date().toISOString().split('T')[0], // Today
      limit: 50,
    },
    accessToken,
    enabled: !!accessToken,
  });

  // Filter reservations by time
  const filteredReservations = reservationsData?.data?.filter(reservation => {
    if (!reservation.slotStart) return false;

    const now = new Date();
    const reservationTime = new Date(reservation.slotStart);
    const timeDiff = (reservationTime.getTime() - now.getTime()) / (1000 * 60); // minutes

    switch (timeFilter) {
      case 'next-30':
        return timeDiff >= DRAG_TIME_WINDOWS.EARLY_ARRIVAL_MINUTES && timeDiff <= DRAG_TIME_WINDOWS.NEXT_30_MINUTES;
      case 'next-60':
        return timeDiff >= DRAG_TIME_WINDOWS.EARLY_ARRIVAL_MINUTES && timeDiff <= DRAG_TIME_WINDOWS.NEXT_60_MINUTES;
      case 'next-120':
        return timeDiff >= DRAG_TIME_WINDOWS.EARLY_ARRIVAL_MINUTES && timeDiff <= DRAG_TIME_WINDOWS.NEXT_120_MINUTES;
      default:
        return timeDiff >= DRAG_TIME_WINDOWS.EARLY_ARRIVAL_MINUTES; // All upcoming including recent
    }
  }) || [];

  // Sort by time (earliest first)
  const sortedReservations = filteredReservations.sort((a, b) => {
    return new Date(a.slotStart || 0).getTime() - new Date(b.slotStart || 0).getTime();
  });

  const handleDragStart = useCallback((event: DragStartEvent) => {
    // Prevent multiple drag operations
    if (isDragOperationInProgress) return;

    const reservation = sortedReservations.find(r => r.id === event.active.id);
    if (reservation) {
      setActiveId(event.active.id as string);
      setActiveReservation(reservation);
      setIsDragOperationInProgress(true);
      onReservationDragStart?.(reservation);
    }
  }, [sortedReservations, isDragOperationInProgress, onReservationDragStart]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    setActiveId(null);
    setActiveReservation(null);

    if (over && active.id !== over.id) {
      const reservation = sortedReservations.find(r => r.id === active.id);
      if (reservation && typeof over.id === 'string') {
        // Check if it's a table drop zone (table ID)
        if (over.id.startsWith('table-')) {
          const tableId = over.id;
          onReservationDrop?.(reservation, tableId);
        }
      }
    }

    // Allow new drag operations
    setIsDragOperationInProgress(false);
  }, [sortedReservations, onReservationDrop]);

  const getTimeFilterLabel = (filter: typeof timeFilter) => {
    switch (filter) {
      case 'next-30': return 'Next 30 min';
      case 'next-60': return 'Next hour';
      case 'next-120': return 'Next 2 hours';
      default: return 'All upcoming';
    }
  };

  return (
    <Card className="w-80 h-full flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Upcoming Reservations
          </CardTitle>
          <Badge variant="secondary" className="text-xs">
            {sortedReservations.length}
          </Badge>
        </div>

        {/* Time Filter */}
        <div className="flex flex-wrap gap-1 mt-2">
          {(['all', 'next-30', 'next-60', 'next-120'] as const).map((filter) => (
            <Button
              key={filter}
              variant={timeFilter === filter ? 'default' : 'outline'}
              size="sm"
              className="text-xs h-6 px-2"
              onClick={() => setTimeFilter(filter)}
            >
              {getTimeFilterLabel(filter)}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 p-0">
        <ScrollArea className="h-full px-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-muted-foreground">Loading reservations...</div>
            </div>
          ) : sortedReservations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Clock className="h-8 w-8 text-muted-foreground mb-2" />
              <div className="text-muted-foreground text-sm">
                No upcoming reservations
              </div>
            </div>
          ) : (
            <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
              <div className="space-y-2 pb-4">
                {sortedReservations.map((reservation) => (
                  <DraggableReservation
                    key={reservation.id}
                    reservation={reservation}
                  />
                ))}
              </div>

              <DragOverlay>
                {activeId && activeReservation ? (
                  <div className="rotate-3 opacity-90">
                    <ReservationCard
                      reservation={activeReservation}
                      isDragging={true}
                    />
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
