'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * ErrorState Props
 */
export interface ErrorStateProps {
  /** Error message to display */
  message?: string;
  /** Callback to retry the failed operation */
  onRetry?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * ErrorState - Display when search fails
 *
 * Story 3.10: Discovery Page Layout - AC8
 *
 * Features:
 * - User-friendly error message
 * - Retry button for error recovery
 * - Accessible status announcement
 *
 * @example
 * ```tsx
 * <ErrorState
 *   message="Failed to load restaurants"
 *   onRetry={refetch}
 * />
 * ```
 */
export function ErrorState({
  message = 'Something went wrong while loading restaurants.',
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-16 px-4 text-center',
        className
      )}
      role="alert"
      aria-live="assertive"
    >
      {/* Icon */}
      <div className="mb-6 rounded-full bg-destructive/10 p-4">
        <AlertTriangle className="h-12 w-12 text-destructive" />
      </div>

      {/* Message */}
      <h3 className="text-xl font-semibold mb-2">Unable to load restaurants</h3>
      <p className="text-muted-foreground max-w-md mb-6">{message}</p>

      {/* Retry button */}
      {onRetry && (
        <Button onClick={onRetry} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Try again
        </Button>
      )}

      {/* Additional help text */}
      <p className="mt-6 text-sm text-muted-foreground">
        If this problem persists, please try refreshing the page or check your
        internet connection.
      </p>
    </div>
  );
}
