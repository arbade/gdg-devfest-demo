'use client';

/**
 * BookingErrorBoundary Component (Story 4.13 - Task 5)
 *
 * React error boundary that catches unexpected errors in the booking flow
 * and displays a friendly fallback UI with recovery options.
 *
 * Features:
 * - Catches React errors (AC5)
 * - Friendly fallback UI (AC5)
 * - Recovery options (reload, try again) (AC5)
 * - Error logging to console (AC5)
 * - Accessible design
 */

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Component, ErrorInfo, ReactNode } from 'react';

import { Button } from '@/components/ui/button';

/**
 * Props for BookingErrorBoundary component
 */
interface BookingErrorBoundaryProps {
  /** Child components to render */
  children: ReactNode;
  /** Callback when reset is triggered */
  onReset?: () => void;
  /** Callback when error occurs (for external logging) */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  /** Custom fallback UI (optional) */
  fallback?: ReactNode;
}

/**
 * State for BookingErrorBoundary
 */
interface BookingErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * BookingErrorBoundary - React error boundary for booking flow
 *
 * Catches unexpected errors in child components and displays
 * a user-friendly fallback with recovery options.
 */
export class BookingErrorBoundary extends Component<
  BookingErrorBoundaryProps,
  BookingErrorBoundaryState
> {
  constructor(props: BookingErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  /**
   * Static method to update state when an error occurs
   */
  static getDerivedStateFromError(error: Error): BookingErrorBoundaryState {
    return { hasError: true, error };
  }

  /**
   * Lifecycle method called when an error is caught
   */
  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Log to console for debugging (AC5)
    console.error('Booking Error:', error, errorInfo);

    // Call optional error callback for external logging/telemetry
    this.props.onError?.(error, errorInfo);
  }

  /**
   * Handle retry/reset action
   */
  handleRetry = (): void => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      // Custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default fallback UI
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <AlertTriangle
            className="h-12 w-12 text-amber-500 mb-4"
            data-testid="error-boundary-icon"
            aria-hidden="true"
          />
          <h3 className="text-lg font-semibold mb-2">Something went wrong</h3>
          <p className="text-muted-foreground mb-6 max-w-sm">
            We encountered an unexpected error. Please try again.
          </p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={this.handleRetry}>
              <RefreshCw className="h-4 w-4 mr-2" aria-hidden="true" />
              Try Again
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
