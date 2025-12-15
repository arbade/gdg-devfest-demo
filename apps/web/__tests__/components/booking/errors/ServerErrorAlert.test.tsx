/**
 * ServerErrorAlert Component Tests (Story 4.13 - Task 4)
 *
 * Tests for server error UI with try again and support options.
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ServerErrorAlert } from '@/components/booking/errors/ServerErrorAlert';

describe('ServerErrorAlert (Story 4.13 - Task 4)', () => {
  const defaultProps = {
    onTryAgain: jest.fn(),
    onDismiss: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('AC4: Server Error Display', () => {
    it('displays the correct error message', () => {
      render(<ServerErrorAlert {...defaultProps} />);

      expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    });

    it('displays the action hint to try again or contact support', () => {
      render(<ServerErrorAlert {...defaultProps} />);

      expect(screen.getByText(/try again or contact support/i)).toBeInTheDocument();
    });

    it('uses appropriate error styling', () => {
      const { container } = render(<ServerErrorAlert {...defaultProps} />);

      const alertDiv = container.firstChild as HTMLElement;
      expect(alertDiv.className).toMatch(/bg-red-50/);
    });

    it('displays a server/error icon', () => {
      render(<ServerErrorAlert {...defaultProps} />);

      const icon = screen.getByTestId('server-error-icon');
      expect(icon).toBeInTheDocument();
    });
  });

  describe('AC4: Try Again Button', () => {
    it('shows a Try Again button', () => {
      render(<ServerErrorAlert {...defaultProps} />);

      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      expect(tryAgainButton).toBeInTheDocument();
    });

    it('calls onTryAgain when Try Again button is clicked', () => {
      const onTryAgain = jest.fn();
      render(<ServerErrorAlert {...defaultProps} onTryAgain={onTryAgain} />);

      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      fireEvent.click(tryAgainButton);

      expect(onTryAgain).toHaveBeenCalledTimes(1);
    });

    it('button is not disabled by default', () => {
      render(<ServerErrorAlert {...defaultProps} />);

      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      expect(tryAgainButton).not.toBeDisabled();
    });

    it('button can show loading state', () => {
      render(<ServerErrorAlert {...defaultProps} isLoading />);

      const tryAgainButton = screen.getByRole('button', { name: /try again/i });
      expect(tryAgainButton).toBeDisabled();
    });
  });

  describe('AC4: Support Contact Link', () => {
    it('shows support contact option', () => {
      render(<ServerErrorAlert {...defaultProps} showSupportLink />);

      // Should have a support link or text
      const supportLink = screen.queryByRole('link', { name: /support/i }) ||
                          screen.queryByText(/contact support/i);
      expect(supportLink).toBeInTheDocument();
    });

    it('can link to custom support URL', () => {
      render(<ServerErrorAlert {...defaultProps} showSupportLink supportUrl="/help" />);

      const supportLink = screen.getByRole('link', { name: /support/i });
      expect(supportLink).toHaveAttribute('href', '/help');
    });

    it('can hide support link', () => {
      render(<ServerErrorAlert {...defaultProps} showSupportLink={false} />);

      const supportLink = screen.queryByRole('link', { name: /support/i });
      expect(supportLink).not.toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has appropriate ARIA attributes', () => {
      render(<ServerErrorAlert {...defaultProps} />);

      const alert = screen.getByRole('alert');
      expect(alert).toBeInTheDocument();
    });

    it('buttons are keyboard accessible', () => {
      render(<ServerErrorAlert {...defaultProps} showSupportLink />);

      const buttons = screen.getAllByRole('button');
      buttons.forEach((btn) => {
        expect(btn).not.toHaveAttribute('tabindex', '-1');
      });
    });

    it('announces error to screen readers', () => {
      const { container } = render(<ServerErrorAlert {...defaultProps} />);

      const liveRegion =
        container.querySelector('[aria-live]') || container.querySelector('[role="alert"]');
      expect(liveRegion).toBeInTheDocument();
    });
  });

  describe('Visual styling', () => {
    it('has dark mode support', () => {
      const { container } = render(<ServerErrorAlert {...defaultProps} />);

      const alertDiv = container.firstChild as HTMLElement;
      expect(alertDiv.className).toMatch(/dark:/);
    });
  });

  describe('Custom messages', () => {
    it('can display custom error message', () => {
      render(<ServerErrorAlert {...defaultProps} message="Custom server error" />);

      expect(screen.getByText('Custom server error')).toBeInTheDocument();
    });

    it('can display custom action text', () => {
      render(<ServerErrorAlert {...defaultProps} action="Please wait and retry" />);

      expect(screen.getByText('Please wait and retry')).toBeInTheDocument();
    });
  });
});
