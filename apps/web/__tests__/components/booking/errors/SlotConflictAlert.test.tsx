/**
 * SlotConflictAlert Component Tests (Story 4.13 - Task 2)
 *
 * Tests for slot conflict error UI with alternative slot selection.
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { SlotConflictAlert } from '@/components/booking/errors/SlotConflictAlert';
import type { AlternativeSlot } from '@/lib/api/reservation';

describe('SlotConflictAlert (Story 4.13 - Task 2)', () => {
  const mockAlternatives: AlternativeSlot[] = [
    { slotStart: '2025-12-07T18:00:00Z', slotEnd: '2025-12-07T20:00:00Z', availableTables: 3 },
    { slotStart: '2025-12-07T18:30:00Z', slotEnd: '2025-12-07T20:30:00Z', availableTables: 2 },
    { slotStart: '2025-12-07T19:00:00Z', slotEnd: '2025-12-07T21:00:00Z', availableTables: 5 },
    { slotStart: '2025-12-07T19:30:00Z', slotEnd: '2025-12-07T21:30:00Z', availableTables: 1 },
    { slotStart: '2025-12-07T20:00:00Z', slotEnd: '2025-12-07T22:00:00Z', availableTables: 4 },
  ];

  const defaultProps = {
    alternatives: mockAlternatives,
    onSelectAlternative: jest.fn(),
    onDismiss: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('AC2: Slot Taken Error Display', () => {
    it('displays the correct error message', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      expect(screen.getByText('This time is no longer available')).toBeInTheDocument();
    });

    it('displays the alternatives prompt', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      expect(screen.getByText('Here are some alternatives:')).toBeInTheDocument();
    });

    it('uses amber/warning styling for the alert', () => {
      const { container } = render(<SlotConflictAlert {...defaultProps} />);

      const alertDiv = container.firstChild as HTMLElement;
      expect(alertDiv).toHaveClass('bg-amber-50');
      expect(alertDiv).toHaveClass('border-amber-200');
    });

    it('displays a clock icon', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      const icon = screen.getByTestId('slot-conflict-icon');
      expect(icon).toBeInTheDocument();
    });
  });

  describe('AC2: Alternative Slots Display', () => {
    it('shows up to 5 alternative time slots plus dismiss button', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      const buttons = screen.getAllByRole('button');
      // Should have 5 alternative buttons + 1 dismiss button = 6
      expect(buttons).toHaveLength(6);
    });

    it('displays alternative times in readable format', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      // Get only the alternative slot buttons (exclude dismiss button)
      const buttons = screen.getAllByRole('button').filter(
        (btn) => btn.getAttribute('aria-label') !== 'Dismiss'
      );
      buttons.forEach((btn) => {
        // Each button should have some text content
        expect(btn.textContent).toBeTruthy();
        expect(btn.textContent!.length).toBeGreaterThan(0);
      });
    });

    it('renders alternatives as tappable buttons', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      const buttons = screen.getAllByRole('button');
      buttons.forEach((btn) => {
        expect(btn).not.toBeDisabled();
      });
    });

    it('handles empty alternatives array gracefully', () => {
      render(<SlotConflictAlert {...defaultProps} alternatives={[]} />);

      expect(screen.getByText('This time is no longer available')).toBeInTheDocument();
      expect(screen.getByText(/No alternative times available/i)).toBeInTheDocument();
    });
  });

  describe('AC2: One-Tap Alternative Selection', () => {
    it('calls onSelectAlternative when alternative is clicked', () => {
      const onSelectAlternative = jest.fn();
      render(<SlotConflictAlert {...defaultProps} onSelectAlternative={onSelectAlternative} />);

      // Get only the alternative slot buttons (exclude dismiss button)
      const alternativeButtons = screen.getAllByRole('button').filter(
        (btn) => btn.getAttribute('aria-label') !== 'Dismiss'
      );
      fireEvent.click(alternativeButtons[0]);

      expect(onSelectAlternative).toHaveBeenCalledTimes(1);
      expect(onSelectAlternative).toHaveBeenCalledWith(mockAlternatives[0]);
    });

    it('passes the correct slot data when alternative is selected', () => {
      const onSelectAlternative = jest.fn();
      render(<SlotConflictAlert {...defaultProps} onSelectAlternative={onSelectAlternative} />);

      // Get only the alternative slot buttons (exclude dismiss button)
      const alternativeButtons = screen.getAllByRole('button').filter(
        (btn) => btn.getAttribute('aria-label') !== 'Dismiss'
      );
      fireEvent.click(alternativeButtons[2]); // Third alternative button

      expect(onSelectAlternative).toHaveBeenCalledWith(
        expect.objectContaining({
          slotStart: '2025-12-07T19:00:00Z',
          slotEnd: '2025-12-07T21:00:00Z',
          availableTables: 5,
        })
      );
    });

    it('allows selecting any of the displayed alternatives', () => {
      const onSelectAlternative = jest.fn();
      render(<SlotConflictAlert {...defaultProps} onSelectAlternative={onSelectAlternative} />);

      // Get only the alternative slot buttons (exclude dismiss button)
      const alternativeButtons = screen.getAllByRole('button').filter(
        (btn) => btn.getAttribute('aria-label') !== 'Dismiss'
      );

      // Click each alternative
      alternativeButtons.forEach((btn, index) => {
        fireEvent.click(btn);
        expect(onSelectAlternative).toHaveBeenCalledTimes(index + 1);
      });
    });
  });

  describe('Dismiss functionality', () => {
    it('has a dismiss button', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      const dismissBtn = screen.getByRole('button', { name: /dismiss/i });
      expect(dismissBtn).toBeInTheDocument();
    });

    it('calls onDismiss when dismiss button is clicked', () => {
      const onDismiss = jest.fn();
      render(<SlotConflictAlert {...defaultProps} onDismiss={onDismiss} />);

      const dismissBtn = screen.getByRole('button', { name: /dismiss/i });
      fireEvent.click(dismissBtn);

      expect(onDismiss).toHaveBeenCalledTimes(1);
    });
  });

  describe('Accessibility', () => {
    it('has appropriate ARIA attributes', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      const alert = screen.getByRole('alert');
      expect(alert).toBeInTheDocument();
    });

    it('alternative buttons are keyboard accessible', () => {
      render(<SlotConflictAlert {...defaultProps} />);

      const buttons = screen.getAllByRole('button');
      buttons.forEach((btn) => {
        expect(btn).not.toHaveAttribute('tabindex', '-1');
      });
    });

    it('announces error to screen readers', () => {
      const { container } = render(<SlotConflictAlert {...defaultProps} />);

      // Check for aria-live or role="alert"
      const liveRegion = container.querySelector('[aria-live]') ||
                         container.querySelector('[role="alert"]');
      expect(liveRegion).toBeInTheDocument();
    });
  });

  describe('Visual styling', () => {
    it('alternatives have hover states', () => {
      const { container } = render(<SlotConflictAlert {...defaultProps} />);

      const alternatives = container.querySelectorAll('button');
      alternatives.forEach((btn) => {
        const classes = btn.className;
        // Should have hover styling class
        expect(classes).toMatch(/hover:/);
      });
    });

    it('renders with appropriate dark mode support', () => {
      const { container } = render(<SlotConflictAlert {...defaultProps} />);

      const alertDiv = container.firstChild as HTMLElement;
      expect(alertDiv.className).toMatch(/dark:/);
    });
  });
});
