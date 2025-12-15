'use client';

import { Minus, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

/**
 * Props for PartySize component
 */
interface PartySizeProps {
  /** Current party size value */
  value: number;
  /** Callback when value changes */
  onChange: (value: number) => void;
  /** Minimum allowed value (default: 1) */
  min?: number;
  /** Maximum allowed value (default: 20) */
  max?: number;
  /** Whether the component is disabled */
  disabled?: boolean;
  /** Custom class name */
  className?: string;
}

/**
 * PartySize Component (Story 4.6 - Task 3)
 *
 * A +/- selector for party size during booking.
 *
 * Features:
 * - +/- buttons with min/max limits (AC3)
 * - Default value: 2 guests
 * - Range: 1-20 guests
 * - Accessible labels for screen readers
 * - Touch-friendly button sizes (44x44px)
 */
export function PartySize({
  value,
  onChange,
  min = 1,
  max = 20,
  disabled = false,
  className = '',
}: PartySizeProps) {
  const handleDecrement = () => {
    if (value > min) {
      onChange(value - 1);
    }
  };

  const handleIncrement = () => {
    if (value < max) {
      onChange(value + 1);
    }
  };

  const canDecrement = value > min && !disabled;
  const canIncrement = value < max && !disabled;

  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <span className="text-sm font-medium text-muted-foreground">Guests</span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={handleDecrement}
          disabled={!canDecrement}
          aria-label={`Decrease party size to ${value - 1} guests`}
          className="h-11 w-11 rounded-full"
        >
          <Minus className="h-4 w-4" />
        </Button>

        <span
          className="w-12 text-center text-lg font-semibold tabular-nums"
          aria-live="polite"
          aria-atomic="true"
          role="status"
        >
          {value}
        </span>

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={handleIncrement}
          disabled={!canIncrement}
          aria-label={`Increase party size to ${value + 1} guests`}
          className="h-11 w-11 rounded-full"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
