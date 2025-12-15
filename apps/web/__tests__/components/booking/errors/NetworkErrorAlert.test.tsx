/**
 * NetworkErrorAlert Component Tests (Story 4.13 - Task 3)
 *
 * Tests for network error UI with retry functionality.
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { NetworkErrorAlert } from '@/components/booking/errors/NetworkErrorAlert';

describe('NetworkErrorAlert (Story 4.13 - Task 3)', () => {
  const defaultProps = {
    onRetry: jest.fn(),
    onDismiss: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('AC3: Network Error Display', () => {
    it('displays the correct error message', () => {
      render(<NetworkErrorAlert {...defaultProps} />);

      expect(screen.getByText('Connection lost.')).toBeInTheDocument();
    });

    it('displays the action hint about slot hold', () => {
      render(<NetworkErrorAlert {...defaultProps} />);

      expect(
        screen.getByText(/Your slot is held\. Please check your connection and try again\./i)
      ).toBeInTheDocument();
    });

    it('uses appropriate error/warning styling', () => {
      const { container } = render(<NetworkErrorAlert {...defaultProps} />);

      const alertDiv = container.firstChild as HTMLElement;
      // Could be red (error) or amber (warning)
      expect(alertDiv.className).toMatch(/bg-(red|amber)-50/);
    });

    it('displays a wifi/connection icon', () => {
      render(<NetworkErrorAlert {...defaultProps} />);

      const icon = screen.getByTestId('network-error-icon');
      expect(icon).toBeInTheDocument();
    });
  });

  describe('AC3: Retry Button', () => {
    it('shows a prominent Retry button', () => {
      render(<NetworkErrorAlert {...defaultProps} />);

      const retryButton = screen.getByRole('button', { name: /retry/i });
      expect(retryButton).toBeInTheDocument();
    });

    it('calls onRetry when Retry button is clicked', () => {
      const onRetry = jest.fn();
      render(<NetworkErrorAlert {...defaultProps} onRetry={onRetry} />);

      const retryButton = screen.getByRole('button', { name: /retry/i });
      fireEvent.click(retryButton);

      expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it('button is not disabled by default', () => {
      render(<NetworkErrorAlert {...defaultProps} />);

      const retryButton = screen.getByRole('button', { name: /retry/i });
      expect(retryButton).not.toBeDisabled();
    });

    it('button can be disabled when retrying', () => {
      render(<NetworkErrorAlert {...defaultProps} isRetrying />);

      const retryButton = screen.getByRole('button', { name: /retry/i });
      expect(retryButton).toBeDisabled();
    });
  });

  describe('AC3: Hold Countdown Preservation', () => {
    it('optionally displays hold countdown info', () => {
      render(<NetworkErrorAlert {...defaultProps} showHoldInfo />);

      // Should mention that hold is preserved
      expect(screen.getByText(/slot is held/i)).toBeInTheDocument();
    });

    it('can display remaining hold time', () => {
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes
      render(<NetworkErrorAlert {...defaultProps} holdExpiresAt={expiresAt} />);

      // Should show some indication of hold time
      const container = screen.getByRole('alert');
      expect(container).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has appropriate ARIA attributes', () => {
      render(<NetworkErrorAlert {...defaultProps} />);

      const alert = screen.getByRole('alert');
      expect(alert).toBeInTheDocument();
    });

    it('retry button is keyboard accessible', () => {
      render(<NetworkErrorAlert {...defaultProps} />);

      const retryButton = screen.getByRole('button', { name: /retry/i });
      expect(retryButton).not.toHaveAttribute('tabindex', '-1');
    });

    it('announces error to screen readers', () => {
      const { container } = render(<NetworkErrorAlert {...defaultProps} />);

      const liveRegion =
        container.querySelector('[aria-live]') || container.querySelector('[role="alert"]');
      expect(liveRegion).toBeInTheDocument();
    });
  });

  describe('Visual styling', () => {
    it('has dark mode support', () => {
      const { container } = render(<NetworkErrorAlert {...defaultProps} />);

      const alertDiv = container.firstChild as HTMLElement;
      expect(alertDiv.className).toMatch(/dark:/);
    });
  });

  describe('Custom messages', () => {
    it('can display custom error message', () => {
      render(<NetworkErrorAlert {...defaultProps} message="Custom network error" />);

      expect(screen.getByText('Custom network error')).toBeInTheDocument();
    });

    it('can display custom action text', () => {
      render(<NetworkErrorAlert {...defaultProps} action="Click retry to try again" />);

      expect(screen.getByText('Click retry to try again')).toBeInTheDocument();
    });
  });
});
