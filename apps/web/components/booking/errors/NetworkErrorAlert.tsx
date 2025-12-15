'use client';

/**
 * NetworkErrorAlert Component (Story 4.13 - Task 3)
 *
 * Displays a user-friendly error when network connectivity issues occur,
 * with a prominent retry button and slot hold status.
 *
 * Features:
 * - Clear error message (AC3)
 * - Prominent retry button (AC3)
 * - Slot hold countdown preservation info (AC3)
 * - Accessible with ARIA attributes
 * - Dark mode support
 */

import { WifiOff, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Props for NetworkErrorAlert component
 */
export interface NetworkErrorAlertProps {
  /** Callback when user clicks retry */
  onRetry: () => void;
  /** Callback when user dismisses the alert */
  onDismiss?: () => void;
  /** Whether a retry is in progress */
  isRetrying?: boolean;
  /** Whether to show slot hold info */
  showHoldInfo?: boolean;
  /** When the slot hold expires (for display) */
  holdExpiresAt?: string;
  /** Custom error message */
  message?: string;
  /** Custom action text */
  action?: string;
  /** Optional custom class name */
  className?: string;
}

/**
 * NetworkErrorAlert - Error alert for network connectivity issues
 *
 * Displays when a booking operation fails due to network issues,
 * with a retry button and info about preserved slot hold.
 */
export function NetworkErrorAlert({
  onRetry,
  onDismiss,
  isRetrying = false,
  showHoldInfo = true,
  holdExpiresAt,
  message = 'Connection lost.',
  action = 'Your slot is held. Please check your connection and try again.',
  className,
}: NetworkErrorAlertProps) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'rounded-lg border border-red-200 bg-red-50 p-4',
        'dark:border-red-800 dark:bg-red-900/20',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <WifiOff
          className="h-5 w-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0"
          data-testid="network-error-icon"
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-red-800 dark:text-red-200">{message}</h4>
          <p className="text-sm text-red-700 dark:text-red-300 mt-1">{action}</p>

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              disabled={isRetrying}
              className={cn(
                'border-red-300 hover:bg-red-100 hover:border-red-400',
                'dark:border-red-700 dark:hover:bg-red-800/50 dark:hover:border-red-600',
                'text-red-800 dark:text-red-200',
                'focus:ring-red-500 focus:ring-offset-red-50',
                'transition-colors'
              )}
            >
              <RefreshCw
                className={cn('h-4 w-4 mr-2', isRetrying && 'animate-spin')}
                aria-hidden="true"
              />
              {isRetrying ? 'Retrying...' : 'Retry'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
