'use client';

import { useDroppable } from '@dnd-kit/core';
import { Reservation } from '@repo/shared-types';
import { CheckCircle, XCircle, Users } from 'lucide-react';

import { FloorMapTable } from '@/lib/api/dashboard';
import { cn } from '@/lib/utils';

interface DroppableTableProps {
  table: FloorMapTable;
  draggedReservation: Reservation | null;
  isLoading?: boolean;
  onTableClick?: (table: FloorMapTable) => void;
  onTableRightClick?: (e: React.MouseEvent, table: FloorMapTable) => void;
  onTableHover?: (table: FloorMapTable | null) => void;
}

export function DroppableTable({
  table,
  draggedReservation,
  isLoading = false,
  onTableClick,
  onTableRightClick,
  onTableHover,
}: DroppableTableProps) {
  const {
    isOver,
    setNodeRef,
    active,
  } = useDroppable({
    id: table.id, // Use the full table ID as-is
    data: {
      type: 'table',
      table,
    },
  });

  // Validate drop target
  const getDropValidation = () => {
    if (!draggedReservation) return { isValid: false, reason: '' };

    // Check reservation status first
    if (draggedReservation.status !== 'confirmed') {
      return { isValid: false, reason: `Reservation ${draggedReservation.status.replace('_', ' ')}` };
    }

    // Check if table is available
    if (table.status !== 'available') {
      return { isValid: false, reason: 'Table not available' };
    }

    // Check party size vs capacity
    if (draggedReservation.partySize > table.capacity) {
      return { isValid: false, reason: `Party too large (${draggedReservation.partySize} > ${table.capacity})` };
    }

    // Check minimum capacity
    if (draggedReservation.partySize < (table.minCapacity || 1)) {
      return { isValid: false, reason: `Party too small (${draggedReservation.partySize} < ${table.minCapacity || 1})` };
    }

    // Check for time conflicts with existing reservations
    if (table.currentReservation && draggedReservation.slotStart && draggedReservation.slotEnd) {
      const draggedStart = new Date(draggedReservation.slotStart);
      const draggedEnd = new Date(draggedReservation.slotEnd);
      const currentStart = new Date(table.currentReservation.slotStart);
      const currentEnd = new Date(table.currentReservation.slotEnd);

      // Check for time overlap
      const hasTimeConflict = draggedStart < currentEnd && draggedEnd > currentStart;
      if (hasTimeConflict) {
        return { isValid: false, reason: 'Time conflict with current reservation' };
      }
    }

    return { isValid: true, reason: 'Valid drop target' };
  };

  const validation = getDropValidation();
  const isValidDropTarget = validation.isValid && draggedReservation !== null;
  const isInvalidDropTarget = !validation.isValid && draggedReservation !== null;

  return (
    <g
      ref={setNodeRef}
      transform={`translate(${table.positionX! - 30}, ${table.positionY! - 30})`}
      onMouseEnter={() => onTableHover?.(table)}
      onMouseLeave={() => onTableHover?.(null)}
      onClick={() => onTableClick?.(table)}
      onContextMenu={(e) => onTableRightClick?.(e, table)}
      className="cursor-pointer"
    >
      {/* Drop zone background */}
      {draggedReservation && (
        <rect
          width="60"
          height="60"
          x="-5"
          y="-5"
          rx="6"
          className={cn(
            "fill-current opacity-20",
            isValidDropTarget && "text-green-500",
            isInvalidDropTarget && "text-red-500"
          )}
        />
      )}

      {/* Table shape */}
      <rect
        width="50"
        height="50"
        rx="6"
        className={cn(
          "stroke-2 transition-all duration-200",
          table.status === 'available' && "stroke-green-500 fill-green-50",
          table.status === 'occupied' && "stroke-red-500 fill-red-50",
          table.status === 'reserved' && "stroke-yellow-500 fill-yellow-50",
          table.status === 'out_of_service' && "stroke-gray-500 fill-gray-50",
          isOver && isValidDropTarget && "stroke-green-600 stroke-3 shadow-lg",
          isOver && isInvalidDropTarget && "stroke-red-600 stroke-3 shadow-lg"
        )}
      />

      {/* Table name */}
      <text
        x="25"
        y="18"
        textAnchor="middle"
        className="text-xs font-medium fill-gray-700"
      >
        {table.name}
      </text>

      {/* Capacity */}
      <text
        x="25"
        y="32"
        textAnchor="middle"
        className="text-xs fill-gray-600"
      >
        {table.capacity}
      </text>

      {/* Current reservation indicator */}
      {table.status === 'occupied' && table.currentReservation && (
        <g transform="translate(35, 35)">
          <circle cx="0" cy="0" r="8" className="fill-blue-500" />
          <Users x="-4" y="-4" className="h-3 w-3 text-white" />
          <text
            x="0"
            y="12"
            textAnchor="middle"
            className="text-xs font-bold fill-white"
          >
            {table.currentReservation.partySize}
          </text>
        </g>
      )}

      {/* Drop validation indicator */}
      {draggedReservation && (
        <g transform="translate(45, -10)">
          {isValidDropTarget ? (
            <CheckCircle className="h-5 w-5 text-green-600" />
          ) : (
            <XCircle className="h-5 w-5 text-red-600" />
          )}
        </g>
      )}

      {/* Loading overlay */}
      {isLoading && (
        <g transform="translate(15, 15)">
          <rect
            width="35"
            height="35"
            rx="4"
            fill="rgba(255, 255, 255, 0.9)"
            stroke="#e5e7eb"
            strokeWidth="1"
          />
          <circle cx="17.5" cy="17.5" r="8" fill="none" stroke="#3b82f6" strokeWidth="2">
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 17.5 17.5"
              to="360 17.5 17.5"
              dur="1s"
              repeatCount="indefinite"
            />
          </circle>
        </g>
      )}
    </g>
  );
}
