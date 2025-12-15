/**
 * Tests for AddToCalendarButton component (Story 4.10 - Task 6)
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddToCalendarButton, type AddToCalendarReservation } from '@/components/booking/AddToCalendarButton';

// Mock calendar-export module
const mockAddToCalendar = jest.fn();
const mockCreateCalendarEvent = jest.fn();

jest.mock('@/lib/calendar-export', () => ({
  createCalendarEvent: (...args: unknown[]) => mockCreateCalendarEvent(...args),
  addToCalendar: (...args: unknown[]) => mockAddToCalendar(...args),
}));

describe('AddToCalendarButton', () => {
  const mockReservation: AddToCalendarReservation = {
    confirmationCode: 'ABC123',
    restaurant: {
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
    guestName: 'John Doe',
    specialRequests: 'Window table please',
  };

  const mockOnSuccess = jest.fn();
  const mockOnError = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateCalendarEvent.mockReturnValue({
      title: 'Dinner at The Olive Terrace',
      description: 'Test description',
      location: '123 Main St, San Francisco, CA 94105',
      startTime: new Date('2024-01-20T19:00:00Z'),
      endTime: new Date('2024-01-20T20:30:00Z'),
    });
    mockAddToCalendar.mockReturnValue({ success: true });
  });

  describe('AC1: Calendar Options Display', () => {
    it('renders Add to Calendar button', () => {
      render(<AddToCalendarButton reservation={mockReservation} />);

      expect(screen.getByRole('button', { name: /add to calendar/i })).toBeInTheDocument();
    });

    it('shows dropdown with three calendar options when clicked', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      expect(screen.getByText('Google Calendar')).toBeInTheDocument();
      expect(screen.getByText('Apple Calendar')).toBeInTheDocument();
      expect(screen.getByText('Outlook')).toBeInTheDocument();
    });

    it('has correct ARIA attributes on trigger button', () => {
      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button).toHaveAttribute('aria-haspopup', 'menu');
    });

    it('updates aria-expanded when menu opens', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      expect(button).toHaveAttribute('aria-expanded', 'true');
    });
  });

  describe('AC2: Google Calendar Integration', () => {
    it('calls addToCalendar with google provider when selected', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const googleOption = screen.getByRole('menuitem', { name: /google calendar/i });
      await user.click(googleOption);

      expect(mockAddToCalendar).toHaveBeenCalledWith(
        expect.any(Object),
        'google'
      );
    });
  });

  describe('AC3: Apple/Outlook Calendar Integration', () => {
    it('calls addToCalendar with apple provider when selected', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const appleOption = screen.getByRole('menuitem', { name: /apple calendar/i });
      await user.click(appleOption);

      expect(mockAddToCalendar).toHaveBeenCalledWith(
        expect.any(Object),
        'apple'
      );
    });

    it('calls addToCalendar with outlook provider when selected', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const outlookOption = screen.getByRole('menuitem', { name: /outlook/i });
      await user.click(outlookOption);

      expect(mockAddToCalendar).toHaveBeenCalledWith(
        expect.any(Object),
        'outlook'
      );
    });
  });

  describe('AC4: Calendar Event Details', () => {
    it('passes correct reservation data to createCalendarEvent', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const googleOption = screen.getByRole('menuitem', { name: /google calendar/i });
      await user.click(googleOption);

      expect(mockCreateCalendarEvent).toHaveBeenCalledWith({
        restaurantName: 'The Olive Terrace',
        address: '123 Main St, San Francisco, CA 94105',
        phone: '+14155551234',
        confirmationCode: 'ABC123',
        slotStart: '2024-01-20T19:00:00Z',
        slotEnd: '2024-01-20T20:30:00Z',
        partySize: 4,
        guestName: 'John Doe',
        specialRequests: 'Window table please',
      });
    });

    it('handles missing address gracefully', async () => {
      const user = userEvent.setup();
      const reservationNoAddress: AddToCalendarReservation = {
        ...mockReservation,
        restaurant: {
          name: 'The Olive Terrace',
        },
      };

      render(<AddToCalendarButton reservation={reservationNoAddress} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const googleOption = screen.getByRole('menuitem', { name: /google calendar/i });
      await user.click(googleOption);

      expect(mockCreateCalendarEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          address: 'Address not available',
        })
      );
    });
  });

  describe('AC6: Button Accessibility', () => {
    it('menu items have correct role', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const menuItems = screen.getAllByRole('menuitem');
      expect(menuItems).toHaveLength(3);
    });

    it('supports keyboard navigation with arrow keys', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const menuItems = screen.getAllByRole('menuitem');

      // First item should be focused initially
      expect(menuItems[0]).toHaveFocus();

      // Navigate down
      await user.keyboard('{ArrowDown}');
      expect(menuItems[1]).toHaveFocus();

      // Navigate down again
      await user.keyboard('{ArrowDown}');
      expect(menuItems[2]).toHaveFocus();

      // Wrap around to first
      await user.keyboard('{ArrowDown}');
      expect(menuItems[0]).toHaveFocus();

      // Navigate up (should go to last)
      await user.keyboard('{ArrowUp}');
      expect(menuItems[2]).toHaveFocus();
    });

    it('closes menu on Escape key', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      expect(screen.getByRole('menu')).toBeInTheDocument();

      await user.keyboard('{Escape}');

      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    it('returns focus to trigger button after Escape key closes menu', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      // Menu should be open with first item focused
      const menuItems = screen.getAllByRole('menuitem');
      expect(menuItems[0]).toHaveFocus();

      // Press Escape
      await user.keyboard('{Escape}');

      // Focus should return to the trigger button
      expect(button).toHaveFocus();
    });

    it('selects option on Enter key', async () => {
      const user = userEvent.setup();

      render(
        <AddToCalendarButton
          reservation={mockReservation}
          onSuccess={mockOnSuccess}
        />
      );

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      // First option (Google) is focused
      await user.keyboard('{Enter}');

      expect(mockAddToCalendar).toHaveBeenCalledWith(
        expect.any(Object),
        'google'
      );
    });
  });

  describe('AC7: Error Handling', () => {
    it('calls onError callback when calendar export fails', async () => {
      const user = userEvent.setup();
      mockAddToCalendar.mockReturnValue({ success: false, error: 'Pop-up blocked' });

      render(
        <AddToCalendarButton
          reservation={mockReservation}
          onError={mockOnError}
        />
      );

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const googleOption = screen.getByRole('menuitem', { name: /google calendar/i });
      await user.click(googleOption);

      expect(mockOnError).toHaveBeenCalledWith('Pop-up blocked');
    });

    it('displays error message when export fails', async () => {
      const user = userEvent.setup();
      mockAddToCalendar.mockReturnValue({ success: false, error: 'Test error message' });

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const googleOption = screen.getByRole('menuitem', { name: /google calendar/i });
      await user.click(googleOption);

      expect(screen.getByRole('alert')).toHaveTextContent('Test error message');
    });

    it('calls onSuccess callback when export succeeds', async () => {
      const user = userEvent.setup();

      render(
        <AddToCalendarButton
          reservation={mockReservation}
          onSuccess={mockOnSuccess}
        />
      );

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      const googleOption = screen.getByRole('menuitem', { name: /google calendar/i });
      await user.click(googleOption);

      expect(mockOnSuccess).toHaveBeenCalledWith('google');
    });
  });

  describe('Size Variants', () => {
    it('renders with default size and applies size-specific styling', () => {
      const { rerender } = render(<AddToCalendarButton reservation={mockReservation} size="default" />);

      const defaultButton = screen.getByRole('button', { name: /add to calendar/i });
      // Test that button renders without error and has expected class structure
      expect(defaultButton).toBeInTheDocument();
      expect(defaultButton).toHaveClass('h-10'); // Tailwind default height class

      // Test that different sizes produce different styling
      rerender(<AddToCalendarButton reservation={mockReservation} size="sm" />);
      const smallButton = screen.getByRole('button', { name: /add to calendar/i });
      expect(smallButton).toHaveClass('h-8');

      rerender(<AddToCalendarButton reservation={mockReservation} size="lg" />);
      const largeButton = screen.getByRole('button', { name: /add to calendar/i });
      expect(largeButton).toHaveClass('h-12');
    });

    it('applies different height classes for each size variant', () => {
      // This test validates that size prop produces visually distinct buttons
      // by checking the specific Tailwind height classes used in the implementation
      const sizes = ['sm', 'default', 'lg'] as const;
      const expectedClasses = ['h-8', 'h-10', 'h-12'];

      sizes.forEach((size, index) => {
        const { unmount } = render(<AddToCalendarButton reservation={mockReservation} size={size} />);
        const button = screen.getByRole('button', { name: /add to calendar/i });
        expect(button).toHaveClass(expectedClasses[index]);
        unmount();
      });
    });
  });

  describe('Custom Trigger', () => {
    it('renders custom trigger when provided', () => {
      render(
        <AddToCalendarButton
          reservation={mockReservation}
          trigger={<span data-testid="custom-trigger">Custom Button</span>}
        />
      );

      expect(screen.getByTestId('custom-trigger')).toBeInTheDocument();
      // Custom trigger wrapper should have aria-label for accessibility
      const triggerWrapper = screen.getByRole('button', { name: /add to calendar/i });
      expect(triggerWrapper).toBeInTheDocument();
      // The custom content should be inside the wrapper
      expect(triggerWrapper).toContainElement(screen.getByTestId('custom-trigger'));
    });

    it('custom trigger wrapper has proper ARIA attributes', () => {
      render(
        <AddToCalendarButton
          reservation={mockReservation}
          trigger={<span>Custom</span>}
        />
      );

      const triggerWrapper = screen.getByRole('button', { name: /add to calendar/i });
      expect(triggerWrapper).toHaveAttribute('aria-haspopup', 'menu');
      expect(triggerWrapper).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('Menu Behavior', () => {
    it('closes menu after selection', async () => {
      const user = userEvent.setup();

      render(<AddToCalendarButton reservation={mockReservation} />);

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      expect(screen.getByRole('menu')).toBeInTheDocument();

      const googleOption = screen.getByRole('menuitem', { name: /google calendar/i });
      await user.click(googleOption);

      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    it('closes menu when clicking outside', async () => {
      const user = userEvent.setup();

      render(
        <div>
          <AddToCalendarButton reservation={mockReservation} />
          <button>Outside Button</button>
        </div>
      );

      const button = screen.getByRole('button', { name: /add to calendar/i });
      await user.click(button);

      expect(screen.getByRole('menu')).toBeInTheDocument();

      const outsideButton = screen.getByRole('button', { name: /outside button/i });
      await user.click(outsideButton);

      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
  });
});
