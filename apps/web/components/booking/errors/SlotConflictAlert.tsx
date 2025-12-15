'use client';

/**
 * SlotConflictAlert Component (Story 4.13 - Task 2)
 *
 * Displays a user-friendly error when a time slot is no longer available,
 * with one-tap selection of alternative times.
 *
 * Features:
 * - Clear error message (AC2)
 * - Up to 5 alternative slots displayed (AC2)
 * - One-tap selection of alternatives (AC2)
 * - Accessible with ARIA attributes
 * - Dark mode support
 */

import { format } from 'date-fns';
import { Clock, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { AlternativeSlot } from '@/lib/api/reservation';
import { cn } from '@/lib/utils';

/**
 * Props for SlotConflictAlert component
 */
export interface SlotConflictAlertProps {
  /** Array of alternative time slots to display */
  alternatives: AlternativeSlot[];
  /** Callback when user selects an alternative slot */
  onSelectAlternative: (slot: AlternativeSlot) => void;
  /** Callback when user dismisses the alert */
  onDismiss: () => void;
  /** Optional custom class name */
  className?: string;
}

/**
 * SlotConflictAlert - Error alert for slot conflicts with alternatives
 *
 * Displays when a booking attempt fails due to the slot being taken,
 * showing alternative times that the user can select with one tap.
 */
export function SlotConflictAlert({
  alternatives,
  onSelectAlternative,
  onDismiss,
  className,
}: SlotConflictAlertProps) {
  // Limit to 5 alternatives max
  const displayAlternatives = alternatives.slice(0, 5);

  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        'rounded-lg border border-amber-200 bg-amber-50 p-4',
        'dark:border-amber-800 dark:bg-amber-900/20',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <Clock
          className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0"
          data-testid="slot-conflict-icon"
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-medium text-amber-800 dark:text-amber-200">
              This time is no longer available
            </h4>
            <button
              type="button"
              onClick={onDismiss}
              className={cn(
                'rounded-sm p-0.5 text-amber-600 dark:text-amber-400',
                'hover:bg-amber-200 dark:hover:bg-amber-800',
                'focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-1',
                'transition-colors'
              )}
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {displayAlternatives.length > 0 ? (
            <>
              <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                Here are some alternatives:
              </p>

              <div className="flex flex-wrap gap-2 mt-3">
                {displayAlternatives.map((slot) => (
                  <Button
                    key={slot.slotStart}
                    variant="outline"
                    size="sm"
                    onClick={() => onSelectAlternative(slot)}
                    className={cn(
                      'border-amber-300 hover:bg-amber-100 hover:border-amber-400',
                      'dark:border-amber-700 dark:hover:bg-amber-800/50 dark:hover:border-amber-600',
                      'text-amber-800 dark:text-amber-200',
                      'focus:ring-amber-500 focus:ring-offset-amber-50',
                      'transition-colors'
                    )}
                  >
                    {format(new Date(slot.slotStart), 'h:mm a')}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
              No alternative times available. Please try a different date.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
