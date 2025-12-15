'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Props for SlotHoldCountdown component
 */
interface SlotHoldCountdownProps {
  /** When the hold expires (ISO 8601 timestamp) */
  expiresAt: string;
  /** Duration of the hold in seconds (for progress bar) */
  totalDurationSeconds?: number;
  /** Callback when the countdown expires */
  onExpire?: () => void;
  /** Callback called every second with remaining time */
  onTick?: (remainingSeconds: number) => void;
  /** Custom class name */
  className?: string;
  /** Show progress bar */
  showProgressBar?: boolean;
  /** Compact mode (just shows time) */
  compact?: boolean;
}

/**
 * SlotHoldCountdown Component (Story 4.4)
 *
 * Displays a countdown timer for held time slots during checkout.
 *
 * Features:
 * - Real-time countdown display (MM:SS format)
 * - Visual progress bar showing time remaining
 * - Warning state when time is running low (< 60 seconds)
 * - Critical state when very low (< 30 seconds)
 * - Callback on expiration
 * - Accessible with aria-live announcements
 */
export function SlotHoldCountdown({
  expiresAt,
  totalDurationSeconds = 180,
  onExpire,
  onTick,
  className = '',
  showProgressBar = true,
  compact = false,
}: SlotHoldCountdownProps) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    const expiresTime = new Date(expiresAt).getTime();
    const now = Date.now();
    return Math.max(0, Math.ceil((expiresTime - now) / 1000));
  });

  const [hasExpired, setHasExpired] = useState(false);
  const expiredRef = useRef(false);

  // Calculate progress percentage
  const progressPercentage = Math.max(
    0,
    Math.min(100, (remainingSeconds / totalDurationSeconds) * 100)
  );

  // Determine state for styling
  const isWarning = remainingSeconds <= 60 && remainingSeconds > 30;
  const isCritical = remainingSeconds <= 30;

  // Format time as MM:SS
  const formatTime = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  // Update countdown every second
  useEffect(() => {
    if (hasExpired) return;

    const interval = setInterval(() => {
      setRemainingSeconds(() => {
        const expiresTime = new Date(expiresAt).getTime();
        const now = Date.now();
        const newRemaining = Math.max(0, Math.ceil((expiresTime - now) / 1000));

        // Use ref to prevent double-calling onExpire (closure captures stale state)
        if (newRemaining <= 0 && !expiredRef.current) {
          expiredRef.current = true;
          setHasExpired(true);
          onExpire?.();
          clearInterval(interval);
          return 0;
        }

        onTick?.(newRemaining);
        return newRemaining;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, hasExpired, onExpire, onTick]);

  // Get color classes based on state
  const getColorClasses = () => {
    if (isCritical) {
      return {
        text: 'text-red-600 dark:text-red-400',
        bg: 'bg-red-500',
        bgLight: 'bg-red-100 dark:bg-red-900/30',
      };
    }
    if (isWarning) {
      return {
        text: 'text-amber-600 dark:text-amber-400',
        bg: 'bg-amber-500',
        bgLight: 'bg-amber-100 dark:bg-amber-900/30',
      };
    }
    return {
      text: 'text-primary',
      bg: 'bg-primary',
      bgLight: 'bg-primary/10',
    };
  };

  const colors = getColorClasses();

  if (hasExpired) {
    return (
      <div
        className={`text-red-600 dark:text-red-400 font-medium ${className}`}
        role="alert"
        aria-live="assertive"
      >
        {compact ? 'Expired' : 'Time expired - slot released'}
      </div>
    );
  }

  if (compact) {
    return (
      <span
        className={`font-mono font-semibold ${colors.text} ${className}`}
        role="timer"
        aria-label={`${remainingSeconds} seconds remaining`}
      >
        {formatTime(remainingSeconds)}
      </span>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {/* Timer display */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          Slot held for
        </span>
        <span
          className={`font-mono text-lg font-semibold ${colors.text}`}
          role="timer"
          aria-label={`${remainingSeconds} seconds remaining`}
          aria-live="polite"
        >
          {formatTime(remainingSeconds)}
        </span>
      </div>

      {/* Progress bar */}
      {showProgressBar && (
        <div
          className={`h-2 w-full rounded-full ${colors.bgLight}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalDurationSeconds}
          aria-valuenow={remainingSeconds}
          aria-label="Hold time remaining"
        >
          <div
            className={`h-full rounded-full transition-all duration-1000 ease-linear ${colors.bg}`}
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      )}

      {/* Warning messages */}
      {isCritical && (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          Hurry! Your slot will be released soon.
        </p>
      )}
      {isWarning && !isCritical && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          Complete your booking to keep this slot.
        </p>
      )}
    </div>
  );
}

/**
 * Hook to manage slot hold state during the checkout flow.
 * Provides state management for holding and releasing time slots.
 *
 * @param initialExpiresAt - Optional initial expiration time (ISO 8601 string)
 * @returns {Object} Hold state and control functions
 * @returns {string | null} return.expiresAt - When the current hold expires (ISO 8601), or null if no hold
 * @returns {boolean} return.isHolding - Whether a slot is currently being held
 * @returns {(expiresAt: string) => void} return.startHold - Start holding a slot with the given expiration
 * @returns {() => void} return.releaseHold - Manually release the current hold
 * @returns {() => void} return.handleExpire - Callback for when the hold timer expires (clears state)
 *
 * @example
 * ```tsx
 * const { expiresAt, isHolding, startHold, releaseHold, handleExpire } = useSlotHold();
 *
 * // After calling hold API
 * startHold(response.data.holdExpiresAt);
 *
 * // In countdown component
 * <SlotHoldCountdown expiresAt={expiresAt} onExpire={handleExpire} />
 * ```
 */
export function useSlotHold(initialExpiresAt?: string) {
  const [expiresAt, setExpiresAt] = useState<string | null>(initialExpiresAt || null);
  const [isHolding, setIsHolding] = useState(!!initialExpiresAt);

  const startHold = useCallback((newExpiresAt: string) => {
    setExpiresAt(newExpiresAt);
    setIsHolding(true);
  }, []);

  const releaseHold = useCallback(() => {
    setExpiresAt(null);
    setIsHolding(false);
  }, []);

  const handleExpire = useCallback(() => {
    setExpiresAt(null);
    setIsHolding(false);
  }, []);

  return {
    expiresAt,
    isHolding,
    startHold,
    releaseHold,
    handleExpire,
  };
}
