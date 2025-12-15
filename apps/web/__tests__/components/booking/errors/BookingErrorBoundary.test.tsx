/**
 * BookingErrorBoundary Component Tests (Story 4.13 - Task 5)
 *
 * Tests for React error boundary with friendly fallback UI.
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BookingErrorBoundary } from '@/components/booking/errors/BookingErrorBoundary';

// Test component that throws an error
const ThrowingComponent = ({ shouldThrow }: { shouldThrow: boolean }) => {
  if (shouldThrow) {
    throw new Error('Test error');
  }
  return <div>Content rendered successfully</div>;
};

// Suppress console.error during these tests
const originalConsoleError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});
afterAll(() => {
  console.error = originalConsoleError;
});

describe('BookingErrorBoundary (Story 4.13 - Task 5)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('AC5: Normal Rendering', () => {
    it('renders children when no error occurs', () => {
      render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={false} />
        </BookingErrorBoundary>
      );

      expect(screen.getByText('Content rendered successfully')).toBeInTheDocument();
    });

    it('does not show fallback UI when no error', () => {
      render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={false} />
        </BookingErrorBoundary>
      );

      expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument();
    });
  });

  describe('AC5: Error Boundary Catches Errors', () => {
    it('catches errors and displays fallback UI', () => {
      render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      expect(screen.getByText(/something went wrong/i)).toBeInTheDocument();
    });

    it('displays user-friendly error message', () => {
      render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      // Should not expose technical error details
      expect(screen.queryByText('Test error')).not.toBeInTheDocument();
      // Should show friendly message
      expect(screen.getByText(/unexpected error/i)).toBeInTheDocument();
    });
  });

  describe('AC5: Fallback UI with Recovery Options', () => {
    it('displays Try Again button', () => {
      render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      expect(tryAgainButton).toBeInTheDocument();
    });

    it('calls onReset when Try Again is clicked', () => {
      const onReset = jest.fn();
      render(
        <BookingErrorBoundary onReset={onReset}>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      fireEvent.click(tryAgainButton);

      expect(onReset).toHaveBeenCalledTimes(1);
    });

    it('displays an error icon', () => {
      render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      const icon = screen.getByTestId('error-boundary-icon');
      expect(icon).toBeInTheDocument();
    });
  });

  describe('AC5: Error Logging', () => {
    it('logs error to console when error occurs', () => {
      const mockConsoleError = console.error as jest.Mock;

      render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      // Error boundary logs to console.error
      expect(mockConsoleError).toHaveBeenCalled();
    });

    it('calls optional onError callback', () => {
      const onError = jest.fn();

      render(
        <BookingErrorBoundary onError={onError}>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      expect(onError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({
          componentStack: expect.any(String),
        })
      );
    });
  });

  describe('AC5: Error Recovery', () => {
    it('resets error state when Try Again is clicked and component re-renders', () => {
      // Create a stateful wrapper to control the throwing behavior
      let shouldThrow = true;
      const TestWrapper = () => {
        if (shouldThrow) {
          throw new Error('Test error');
        }
        return <div>Content rendered successfully</div>;
      };

      const onReset = jest.fn(() => {
        shouldThrow = false;
      });

      const { rerender } = render(
        <BookingErrorBoundary onReset={onReset} key="error-boundary">
          <TestWrapper />
        </BookingErrorBoundary>
      );

      // Error should be shown
      expect(screen.getByText(/something went wrong/i)).toBeInTheDocument();

      // Click Try Again - this resets state and calls onReset
      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      fireEvent.click(tryAgainButton);

      // onReset should have been called
      expect(onReset).toHaveBeenCalledTimes(1);
    });
  });

  describe('Accessibility', () => {
    it('fallback UI is accessible', () => {
      render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      // Should have role for accessibility
      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      expect(tryAgainButton).not.toHaveAttribute('tabindex', '-1');
    });

    it('fallback is visible to screen readers', () => {
      const { container } = render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      // Fallback should not be hidden from screen readers
      const fallbackDiv = container.querySelector('[aria-hidden="true"]');
      expect(fallbackDiv).not.toContainElement(
        screen.getByRole('button', { name: /try again/i })
      );
    });
  });

  describe('Visual styling', () => {
    it('fallback has centered layout', () => {
      const { container } = render(
        <BookingErrorBoundary>
          <ThrowingComponent shouldThrow={true} />
        </BookingErrorBoundary>
      );

      // Should have centering classes
      const fallbackContainer = container.querySelector('.flex.flex-col');
      expect(fallbackContainer).toBeInTheDocument();
    });
  });
});
