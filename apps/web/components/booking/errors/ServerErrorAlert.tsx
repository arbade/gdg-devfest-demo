'use client';

/**
 * ServerErrorAlert Component (Story 4.13 - Task 4)
 *
 * Displays a user-friendly error when server errors occur (5xx),
 * with a try again button and optional support contact link.
 *
 * Features:
 * - Clear error message (AC4)
 * - Try Again button (AC4)
 * - Optional support contact link (AC4)
 * - Accessible with ARIA attributes
 * - Dark mode support
 */

import { ServerCrash, RefreshCw, ExternalLink } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Props for ServerErrorAlert component
 */
export interface ServerErrorAlertProps {
  /** Callback when user clicks try again */
  onTryAgain: () => void;
  /** Callback when user dismisses the alert */
  onDismiss?: () => void;
  /** Whether a retry is in progress */
  isLoading?: boolean;
  /** Whether to show support link */
  showSupportLink?: boolean;
  /** Custom support URL */
  supportUrl?: string;
  /** Custom error message */
  message?: string;
  /** Custom action text */
  action?: string;
  /** Optional custom class name */
  className?: string;
}

/**
 * ServerErrorAlert - Error alert for server errors (5xx)
 *
 * Displays when a booking operation fails due to server issues,
 * with a try again button and optional support contact.
 */
export function ServerErrorAlert({
  onTryAgain,
  onDismiss,
  isLoading = false,
  showSupportLink = true,
  supportUrl = '/support',
  message = 'Something went wrong on our end.',
  action = 'Please try again or contact support.',
  className,
}: ServerErrorAlertProps) {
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
        <ServerCrash
          className="h-5 w-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0"
          data-testid="server-error-icon"
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-red-800 dark:text-red-200">{message}</h4>
          <p className="text-sm text-red-700 dark:text-red-300 mt-1">{action}</p>

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <Button
              variant="outline"
              size="sm"
              onClick={onTryAgain}
              disabled={isLoading}
              className={cn(
                'border-red-300 hover:bg-red-100 hover:border-red-400',
                'dark:border-red-700 dark:hover:bg-red-800/50 dark:hover:border-red-600',
                'text-red-800 dark:text-red-200',
                'focus:ring-red-500 focus:ring-offset-red-50',
                'transition-colors'
              )}
            >
              <RefreshCw
                className={cn('h-4 w-4 mr-2', isLoading && 'animate-spin')}
                aria-hidden="true"
              />
              Try Again
            </Button>

            {showSupportLink && (
              <a
                href={supportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  'inline-flex items-center text-sm text-red-700 dark:text-red-300',
                  'hover:text-red-800 dark:hover:text-red-200 hover:underline',
                  'focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 rounded'
                )}
              >
                Contact Support
                <ExternalLink className="h-3 w-3 ml-1" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
