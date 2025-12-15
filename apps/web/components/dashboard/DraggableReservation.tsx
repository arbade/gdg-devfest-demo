'use client';

import { useDraggable } from '@dnd-kit/core';
import { Reservation } from '@repo/shared-types';

import { ReservationCard } from './ReservationCard';

interface DraggableReservationProps {
  reservation: Reservation;
}

export function DraggableReservation({ reservation }: DraggableReservationProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: reservation.id,
    data: {
      type: 'reservation',
      reservation,
    },
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
  } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`cursor-grab active:cursor-grabbing touch-manipulation ${
        isDragging ? 'opacity-50' : ''
      }`}
      role="button"
      tabIndex={0}
      aria-label={`Drag to seat ${reservation.guestName}, party of ${reservation.partySize}`}
      aria-describedby={`reservation-${reservation.id}-details`}
    >
      <ReservationCard
        reservation={reservation}
        isDragging={isDragging}
        id={`reservation-${reservation.id}-details`}
      />
    </div>
  );
}
