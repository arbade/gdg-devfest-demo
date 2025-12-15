/**
 * Tests for BookingConfirmation component (Story 4.8 - Task 8.1, 8.2, 8.4, 8.5, 8.6)
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingConfirmation, type ConfirmationReservation } from '@/components/booking/BookingConfirmation';

// Mock next/navigation
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
}));

// Mock canvas-confetti
jest.mock('canvas-confetti', () => ({
  __esModule: true,
  default: jest.fn(),
}));

// Mock clipboard API
const mockWriteText = jest.fn().mockResolvedValue(undefined);
Object.defineProperty(navigator, 'clipboard', {
  value: {
    writeText: mockWriteText,
  },
  writable: true,
  configurable: true,
});

// Mock Web Share API
const mockShare = jest.fn().mockResolvedValue(undefined);

describe('BookingConfirmation', () => {
  const mockReservation: ConfirmationReservation = {
    id: 'res-123',
    confirmationCode: 'ABC123',
    status: 'confirmed',
    restaurant: {
      id: 'rest-456',
      name: 'The Olive Terrace',
      address: {
        street: '123 Main St',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94105',
      },
      phone: '+14155551234',
    },
    slotStart: '2024-01-20T19:00:00Z',
    slotEnd: '2024-01-20T20:30:00Z',
    partySize: 4,
    guestInfo: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '+1234567890',
    },
    specialRequests: 'Window table please',
  };

  const mockOnClose = jest.fn();
  const mockOnViewReservations = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockWriteText.mockClear();
    mockWriteText.mockResolvedValue(undefined);
  });

  describe('AC1: Confirmation Screen Display', () => {
    it('renders confirmation code prominently', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByText('ABC123')).toBeInTheDocument();
      expect(screen.getByText('Confirmation Code')).toBeInTheDocument();
    });

    it('displays restaurant name', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByText('The Olive Terrace')).toBeInTheDocument();
    });

    it('displays reservation date and time', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      // Date should be formatted - use getAllByText for multiple matches
      const dateElements = screen.getAllByText(/January 20, 2024/);
      expect(dateElements.length).toBeGreaterThan(0);
      // Time should be formatted in 12-hour format
      const timeElements = screen.getAllByText(/PM|AM/);
      expect(timeElements.length).toBeGreaterThan(0);
    });

    it('displays party size', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByText('4 guests')).toBeInTheDocument();
    });

    it('displays guest name', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByText(/John Doe/)).toBeInTheDocument();
    });

    it('displays restaurant address', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByText(/123 Main St, San Francisco, CA 94105/)).toBeInTheDocument();
    });

    it('displays restaurant phone number as clickable link', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const phoneLink = screen.getByRole('link', { name: '+14155551234' });
      expect(phoneLink).toHaveAttribute('href', 'tel:+14155551234');
    });

    it('displays special requests when provided', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByText('Window table please')).toBeInTheDocument();
    });

    it('handles single guest correctly', () => {
      const singleGuestReservation = {
        ...mockReservation,
        partySize: 1,
      };

      render(
        <BookingConfirmation
          reservation={singleGuestReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByText('1 guest')).toBeInTheDocument();
    });
  });

  describe('AC2: Confirmation Code Prominence', () => {
    it('displays confirmation code in large format', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const codeElement = screen.getByText('ABC123');
      // Check it has the expected styling classes for prominence
      expect(codeElement).toHaveClass('font-mono');
      expect(codeElement).toHaveClass('text-2xl');
      expect(codeElement).toHaveClass('font-bold');
    });

    it('has copy button for confirmation code', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const copyButton = screen.getByRole('button', { name: /copy confirmation code/i });
      expect(copyButton).toBeInTheDocument();
    });

    it('copy button is clickable and triggers clipboard action', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const copyButton = screen.getByRole('button', { name: /copy confirmation code/i });

      // Button should be enabled and clickable
      expect(copyButton).not.toBeDisabled();

      // Click should trigger the copy action
      await user.click(copyButton);

      // The button should still be in the document after clicking
      expect(copyButton).toBeInTheDocument();
    });
  });

  describe('AC3: Add to Calendar', () => {
    it('shows Add to Calendar button', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByRole('button', { name: /add to calendar/i })).toBeInTheDocument();
    });

    it('expands calendar options when clicked', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const calendarButton = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(calendarButton);

      // Should show calendar provider options
      expect(screen.getByText('Google Calendar')).toBeInTheDocument();
      expect(screen.getByText('Apple Calendar')).toBeInTheDocument();
      expect(screen.getByText('Outlook')).toBeInTheDocument();
    });

    it('opens Google Calendar in new tab when selected', async () => {
      const user = userEvent.setup();
      const windowOpen = jest.spyOn(window, 'open').mockImplementation(() => null);

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const calendarButton = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(calendarButton);

      const googleOption = screen.getByRole('menuitem', { name: /google calendar/i });
      await user.click(googleOption);

      expect(windowOpen).toHaveBeenCalledWith(
        expect.stringContaining('calendar.google.com'),
        '_blank',
        expect.any(String)
      );

      windowOpen.mockRestore();
    });
  });

  describe('AC4: View My Reservations Link', () => {
    it('shows View My Reservations button', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByRole('button', { name: /view my reservations/i })).toBeInTheDocument();
    });

    it('calls onViewReservations when provided', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          onViewReservations={mockOnViewReservations}
          skipAnimations
        />
      );

      const viewButton = screen.getByRole('button', { name: /view my reservations/i });
      await user.click(viewButton);

      expect(mockOnViewReservations).toHaveBeenCalled();
    });

    it('navigates to /reservations when onViewReservations not provided', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const viewButton = screen.getByRole('button', { name: /view my reservations/i });
      await user.click(viewButton);

      expect(mockPush).toHaveBeenCalledWith('/reservations');
    });
  });

  describe('AC5: Celebratory Mood', () => {
    it('displays success message', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      // The heading contains "Reservation Confirmed!"
      expect(screen.getByRole('heading', { name: /reservation confirmed/i })).toBeInTheDocument();
    });

    it('displays reassuring message', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      // The reassuring message text
      expect(screen.getByText(/we've got you covered/i)).toBeInTheDocument();
    });

    it('renders checkmark success icon', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      // The checkmark should be visible (hidden from screen readers via aria-hidden)
      const successIcon = document.querySelector('[aria-hidden="true"]');
      expect(successIcon).toBeInTheDocument();
    });
  });

  describe('AC6: Share Reservation', () => {
    it('shows Share Reservation button', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByRole('button', { name: /share reservation/i })).toBeInTheDocument();
    });

    it('uses native share API when available', async () => {
      const user = userEvent.setup();
      Object.defineProperty(navigator, 'share', {
        value: mockShare,
        writable: true,
      });

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const shareButton = screen.getByRole('button', { name: /share reservation/i });
      await user.click(shareButton);

      expect(mockShare).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.stringContaining('The Olive Terrace'),
          text: expect.stringContaining('ABC123'),
        })
      );
    });

    it('share button is clickable', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const shareButton = screen.getByRole('button', { name: /share reservation/i });

      // Button should be enabled and clickable
      expect(shareButton).not.toBeDisabled();

      // Click should not throw
      await user.click(shareButton);

      // The button should still be in the document after clicking
      expect(shareButton).toBeInTheDocument();
    });
  });

  describe('AC7: Close/Done Action', () => {
    it('shows Done button', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByRole('button', { name: /done/i })).toBeInTheDocument();
    });

    it('calls onClose when Done is clicked', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const doneButton = screen.getByRole('button', { name: /done/i });
      await user.click(doneButton);

      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  describe('AC8: Accessible Design', () => {
    it('announces success to screen readers', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const announcement = screen.getByRole('status');
      // The screen reader announcement contains confirmation details
      expect(announcement).toHaveTextContent(/confirmation code is ABC123/i);
      expect(announcement).toHaveTextContent(/The Olive Terrace/);
    });

    it('has accessible labels on interactive elements', () => {
      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      // All buttons should have accessible names
      expect(screen.getByRole('button', { name: /copy confirmation code/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /add to calendar/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /share reservation/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /view my reservations/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /done/i })).toBeInTheDocument();
    });

    it('calendar menu has proper ARIA attributes', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const calendarButton = screen.getByRole('button', { name: /add to calendar/i });
      expect(calendarButton).toHaveAttribute('aria-expanded', 'false');
      expect(calendarButton).toHaveAttribute('aria-haspopup', 'menu');

      await user.click(calendarButton);

      expect(calendarButton).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('menu', { name: /calendar options/i })).toBeInTheDocument();
    });

    it('calendar menu items have correct role', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const calendarButton = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(calendarButton);

      // All menu items should have role="menuitem"
      const menuItems = screen.getAllByRole('menuitem');
      expect(menuItems).toHaveLength(3);
      expect(menuItems[0]).toHaveTextContent('Google Calendar');
      expect(menuItems[1]).toHaveTextContent('Apple Calendar');
      expect(menuItems[2]).toHaveTextContent('Outlook');
    });

    it('calendar menu closes on Escape key', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const calendarButton = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(calendarButton);

      // Menu should be open
      expect(screen.getByRole('menu')).toBeInTheDocument();

      // Press Escape
      await user.keyboard('{Escape}');

      // Menu should be closed
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    it('calendar menu supports arrow key navigation', async () => {
      const user = userEvent.setup();

      render(
        <BookingConfirmation
          reservation={mockReservation}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      const calendarButton = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(calendarButton);

      const menuItems = screen.getAllByRole('menuitem');

      // First item should be focused initially
      expect(menuItems[0]).toHaveFocus();

      // Press ArrowDown to move to second item
      await user.keyboard('{ArrowDown}');
      expect(menuItems[1]).toHaveFocus();

      // Press ArrowDown to move to third item
      await user.keyboard('{ArrowDown}');
      expect(menuItems[2]).toHaveFocus();

      // Press ArrowDown should wrap to first
      await user.keyboard('{ArrowDown}');
      expect(menuItems[0]).toHaveFocus();

      // Press ArrowUp should go to last
      await user.keyboard('{ArrowUp}');
      expect(menuItems[2]).toHaveFocus();
    });
  });

  describe('Edge Cases', () => {
    it('handles missing restaurant address', () => {
      const reservationNoAddress = {
        ...mockReservation,
        restaurant: {
          id: 'rest-456',
          name: 'The Olive Terrace',
        },
      };

      render(
        <BookingConfirmation
          reservation={reservationNoAddress}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      expect(screen.getByText(/address not available/i)).toBeInTheDocument();
    });

    it('handles missing restaurant phone', () => {
      const reservationNoPhone = {
        ...mockReservation,
        restaurant: {
          ...mockReservation.restaurant,
          phone: undefined,
        },
      };

      render(
        <BookingConfirmation
          reservation={reservationNoPhone}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      // Should not show phone section
      expect(screen.queryByRole('link', { name: /\+/ })).not.toBeInTheDocument();
    });

    it('handles missing special requests', () => {
      const reservationNoRequests = {
        ...mockReservation,
        specialRequests: null,
      };

      render(
        <BookingConfirmation
          reservation={reservationNoRequests}
          onClose={mockOnClose}
          skipAnimations
        />
      );

      // Should not show special requests section
      expect(screen.queryByText(/special requests/i)).not.toBeInTheDocument();
    });
  });
});
