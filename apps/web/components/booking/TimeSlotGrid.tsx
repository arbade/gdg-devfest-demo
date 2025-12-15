'use client';

import { format } from 'date-fns';

import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Time slot data structure
 */
export interface TimeSlotData {
  /** Slot start time (ISO 8601) */
  startTime: string;
  /** Slot end time (ISO 8601) */
  endTime: string;
  /** Number of available tables */
  availableTables: number;
  /** Whether the slot is available for booking */
  isAvailable: boolean;
  /** Whether the slot is held by another user */
  isHeld?: boolean;
}

/**
 * Props for TimeSlotGrid component
 */
interface TimeSlotGridProps {
  /** Array of available time slots */
  slots: TimeSlotData[];
  /** Currently selected slot start time */
  selectedSlot: string | null;
  /** Callback when a slot is selected */
  onSlotSelect: (startTime: string) => void;
  /** Whether data is loading */
  isLoading?: boolean;
  /** Custom class name */
  className?: string;
}

/**
 * Format time in user's local timezone (HH:MM AM/PM)
 */
function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return format(date, 'h:mm a');
}

/**
 * Skeleton loader for time slot grid
 */
function SlotGridSkeleton() {
  return (
    <div className="flex gap-2 overflow-x-auto py-2 px-1">
      {Array.from({ length: 8 }).map((_, i) => (
        <Skeleton
          key={i}
          className="h-12 min-w-[80px] rounded-lg flex-shrink-0"
        />
      ))}
    </div>
  );
}

/**
 * TimeSlotGrid Component (Story 4.6 - Task 4)
 *
 * Visual grid of time slots for booking selection.
 *
 * Features:
 * - Slots rendered as buttons, NOT dropdowns (UX requirement)
 * - Available slots: bright, tappable (AC4)
 * - Unavailable slots: disabled, grayed out
 * - Held slots: show "Held" indicator, disabled
 * - Horizontal scroll with CSS snap on mobile (AC7)
 * - Single slot selection with visual feedback (AC5)
 * - Times in user's local timezone
 * - Touch targets at least 44x44px
 */
export function TimeSlotGrid({
  slots,
  selectedSlot,
  onSlotSelect,
  isLoading = false,
  className = '',
}: TimeSlotGridProps) {
  if (isLoading) {
    return <SlotGridSkeleton />;
  }

  if (!slots || slots.length === 0) {
    return (
      <div className="py-8 text-center text-muted-foreground">
        <p className="text-sm">No time slots available for this date.</p>
        <p className="mt-1 text-xs">Try selecting a different date or party size.</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex gap-2 overflow-x-auto py-2 px-1',
        'scroll-smooth snap-x snap-mandatory',
        'touch-pan-x', // Enables smooth touch scrolling
        '[&::-webkit-scrollbar]:hidden scrollbar-hide',
        className
      )}
      role="listbox"
      aria-label="Available time slots"
    >
      {slots.map((slot) => {
        const isSelected = selectedSlot === slot.startTime;
        const isDisabled = !slot.isAvailable || slot.isHeld;
        const formattedTime = formatTime(slot.startTime);

        // Determine button state for accessibility
        let ariaLabel = `${formattedTime}`;
        if (slot.isHeld) {
          ariaLabel += ' - Held by another user';
        } else if (!slot.isAvailable) {
          ariaLabel += ' - Unavailable';
        } else if (isSelected) {
          ariaLabel += ' - Selected';
        } else {
          ariaLabel += ' - Available';
        }

        return (
          <button
            key={slot.startTime}
            type="button"
            role="option"
            aria-selected={isSelected}
            aria-disabled={isDisabled}
            onClick={() => !isDisabled && onSlotSelect(slot.startTime)}
            disabled={isDisabled}
            className={cn(
              // Base styles
              'flex flex-col items-center justify-center',
              'min-w-[80px] min-h-[44px] px-4 py-3',
              'rounded-lg text-sm font-medium',
              'snap-start flex-shrink-0',
              'transition-all duration-200',
              'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2',

              // Available and not selected
              slot.isAvailable &&
                !slot.isHeld &&
                !isSelected &&
                'bg-gray-100 hover:bg-orange-100 text-gray-900 dark:bg-gray-800 dark:hover:bg-orange-900/30 dark:text-gray-100',

              // Selected state
              isSelected &&
                'bg-orange-600 text-white ring-2 ring-orange-300 dark:ring-orange-500',

              // Unavailable (no tables)
              !slot.isAvailable &&
                !slot.isHeld &&
                'bg-gray-50 text-gray-400 cursor-not-allowed dark:bg-gray-900 dark:text-gray-600',

              // Held by another user
              slot.isHeld &&
                'bg-gray-50 text-gray-400 cursor-not-allowed opacity-60 dark:bg-gray-900 dark:text-gray-600'
            )}
            aria-label={ariaLabel}
          >
            <span className="font-semibold">{formattedTime}</span>
            {slot.isHeld && (
              <span className="text-xs mt-0.5 text-gray-500 dark:text-gray-400">
                Held
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
