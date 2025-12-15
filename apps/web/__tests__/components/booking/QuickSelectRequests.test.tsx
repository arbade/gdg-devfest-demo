/**
 * Tests for QuickSelectRequests component (Story 4.11 - Task 6)
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuickSelectRequests } from '@/components/booking/QuickSelectRequests';
import type { CommonRequests } from '@repo/shared-types';

describe('QuickSelectRequests', () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const defaultValue: CommonRequests = {};

  describe('AC1: Quick-Select Common Requests', () => {
    it('renders all four quick-select options', () => {
      render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} />);

      expect(screen.getByRole('checkbox', { name: /high chair/i })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /wheelchair access/i })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /celebrating/i })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /dietary restrictions/i })).toBeInTheDocument();
    });

    it('allows selecting multiple options', async () => {
      const user = userEvent.setup();

      const { rerender } = render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} />);

      const highChairBtn = screen.getByRole('checkbox', { name: /high chair/i });

      await user.click(highChairBtn);
      expect(mockOnChange).toHaveBeenCalledWith({ highChair: true });

      mockOnChange.mockClear();

      // Simulate the value being updated
      const updatedValue: CommonRequests = { highChair: true };
      rerender(<QuickSelectRequests value={updatedValue} onChange={mockOnChange} />);

      await user.click(screen.getByRole('checkbox', { name: /wheelchair access/i }));
      expect(mockOnChange).toHaveBeenCalledWith({ highChair: true, wheelchairAccessible: true });
    });

    it('highlights selected options visually', () => {
      const selectedValue: CommonRequests = { highChair: true, wheelchairAccessible: false };

      render(<QuickSelectRequests value={selectedValue} onChange={mockOnChange} />);

      const highChairBtn = screen.getByRole('checkbox', { name: /high chair/i });
      const wheelchairBtn = screen.getByRole('checkbox', { name: /wheelchair access/i });

      expect(highChairBtn).toHaveAttribute('aria-checked', 'true');
      expect(wheelchairBtn).toHaveAttribute('aria-checked', 'false');
    });
  });

  describe('AC3: Celebration Details', () => {
    it('shows celebration sub-options when "Celebrating" is selected', async () => {
      const user = userEvent.setup();

      const { rerender } = render(
        <QuickSelectRequests value={defaultValue} onChange={mockOnChange} />
      );

      const celebratingBtn = screen.getByRole('checkbox', { name: /celebrating/i });
      await user.click(celebratingBtn);

      // Mock the updated value
      const celebrationValue: CommonRequests = { celebration: { type: 'birthday' } };
      rerender(<QuickSelectRequests value={celebrationValue} onChange={mockOnChange} />);

      // Check sub-options are visible
      expect(screen.getByRole('radio', { name: 'Birthday' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Anniversary' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Engagement' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Other' })).toBeInTheDocument();
    });

    it('allows selecting celebration type', async () => {
      const user = userEvent.setup();
      const celebrationValue: CommonRequests = { celebration: { type: 'birthday' } };

      render(<QuickSelectRequests value={celebrationValue} onChange={mockOnChange} />);

      const anniversaryBtn = screen.getByRole('radio', { name: 'Anniversary' });
      await user.click(anniversaryBtn);

      expect(mockOnChange).toHaveBeenCalledWith({
        celebration: { type: 'anniversary' },
      });
    });

    it('shows text input when "Other" celebration type is selected', async () => {
      const user = userEvent.setup();
      const otherCelebrationValue: CommonRequests = { celebration: { type: 'other' } };

      render(<QuickSelectRequests value={otherCelebrationValue} onChange={mockOnChange} />);

      const otherInput = screen.getByLabelText(/celebration details/i);
      expect(otherInput).toBeInTheDocument();

      await user.type(otherInput, 'Graduation');
      expect(mockOnChange).toHaveBeenCalled();
    });

    it('saves celebration details with the request', async () => {
      const user = userEvent.setup();
      const otherCelebrationValue: CommonRequests = {
        celebration: { type: 'other', details: '' },
      };

      render(<QuickSelectRequests value={otherCelebrationValue} onChange={mockOnChange} />);

      const otherInput = screen.getByLabelText(/celebration details/i);
      await user.type(otherInput, 'G');

      expect(mockOnChange).toHaveBeenCalledWith({
        celebration: { type: 'other', details: 'G' },
      });
    });
  });

  describe('AC4: Dietary Restriction Details', () => {
    it('shows dietary restriction sub-options when selected', () => {
      const dietaryValue: CommonRequests = { dietaryRestrictions: {} };

      render(<QuickSelectRequests value={dietaryValue} onChange={mockOnChange} />);

      expect(screen.getByRole('checkbox', { name: 'Vegetarian' })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'Vegan' })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'Gluten-free' })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'Nut allergy' })).toBeInTheDocument();
    });

    it('allows selecting multiple dietary restrictions', async () => {
      const user = userEvent.setup();
      const dietaryValue: CommonRequests = { dietaryRestrictions: {} };

      render(<QuickSelectRequests value={dietaryValue} onChange={mockOnChange} />);

      const vegetarianBtn = screen.getByRole('checkbox', { name: 'Vegetarian' });
      await user.click(vegetarianBtn);

      expect(mockOnChange).toHaveBeenCalledWith({
        dietaryRestrictions: { vegetarian: true },
      });
    });

    it('shows text input for other dietary restrictions', () => {
      const dietaryValue: CommonRequests = { dietaryRestrictions: {} };

      render(<QuickSelectRequests value={dietaryValue} onChange={mockOnChange} />);

      const otherInput = screen.getByLabelText(/other dietary restrictions/i);
      expect(otherInput).toBeInTheDocument();
    });

    it('saves other dietary restriction text', async () => {
      const user = userEvent.setup();
      const dietaryValue: CommonRequests = { dietaryRestrictions: {} };

      render(<QuickSelectRequests value={dietaryValue} onChange={mockOnChange} />);

      const otherInput = screen.getByLabelText(/other dietary restrictions/i);
      await user.type(otherInput, 'S');

      expect(mockOnChange).toHaveBeenCalledWith({
        dietaryRestrictions: { other: 'S' },
      });
    });
  });

  describe('AC8: Accessibility', () => {
    it('options are keyboard navigable with Tab', async () => {
      const user = userEvent.setup();

      render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} />);

      // Tab through options
      await user.tab();
      expect(screen.getByRole('checkbox', { name: /high chair/i })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole('checkbox', { name: /wheelchair access/i })).toHaveFocus();
    });

    it('options can be toggled with Enter key', async () => {
      const user = userEvent.setup();

      render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} />);

      const highChairBtn = screen.getByRole('checkbox', { name: /high chair/i });
      highChairBtn.focus();

      await user.keyboard('{Enter}');
      expect(mockOnChange).toHaveBeenCalledWith({ highChair: true });
    });

    it('options can be toggled with Space key', async () => {
      const user = userEvent.setup();

      render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} />);

      const highChairBtn = screen.getByRole('checkbox', { name: /high chair/i });
      highChairBtn.focus();

      await user.keyboard(' ');
      expect(mockOnChange).toHaveBeenCalledWith({ highChair: true });
    });

    it('has correct ARIA labels', () => {
      render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} />);

      expect(screen.getByRole('group', { name: /common requests/i })).toBeInTheDocument();
    });

    it('announces selected state correctly', () => {
      const selectedValue: CommonRequests = { highChair: true };

      render(<QuickSelectRequests value={selectedValue} onChange={mockOnChange} />);

      const highChairBtn = screen.getByRole('checkbox', { name: /high chair/i });
      expect(highChairBtn).toHaveAttribute('aria-checked', 'true');
    });

    it('has visible focus indicators', async () => {
      const user = userEvent.setup();

      render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} />);

      await user.tab();
      const focusedElement = document.activeElement;

      // Check that the focused element has focus-visible classes
      expect(focusedElement).toHaveClass('focus:ring-2');
    });
  });

  describe('Disabled State', () => {
    it('disables all options when disabled prop is true', () => {
      render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} disabled />);

      const highChairBtn = screen.getByRole('checkbox', { name: /high chair/i });
      const wheelchairBtn = screen.getByRole('checkbox', { name: /wheelchair access/i });

      expect(highChairBtn).toBeDisabled();
      expect(wheelchairBtn).toBeDisabled();
    });

    it('does not call onChange when disabled', async () => {
      const user = userEvent.setup();

      render(<QuickSelectRequests value={defaultValue} onChange={mockOnChange} disabled />);

      const highChairBtn = screen.getByRole('checkbox', { name: /high chair/i });
      await user.click(highChairBtn);

      expect(mockOnChange).not.toHaveBeenCalled();
    });
  });

  describe('Toggle Behavior', () => {
    it('deselects option when clicked again', async () => {
      const user = userEvent.setup();
      const selectedValue: CommonRequests = { highChair: true };

      render(<QuickSelectRequests value={selectedValue} onChange={mockOnChange} />);

      const highChairBtn = screen.getByRole('checkbox', { name: /high chair/i });
      await user.click(highChairBtn);

      expect(mockOnChange).toHaveBeenCalledWith({ highChair: false });
    });

    it('clears celebration when deselected', async () => {
      const user = userEvent.setup();
      const celebrationValue: CommonRequests = { celebration: { type: 'birthday' } };

      render(<QuickSelectRequests value={celebrationValue} onChange={mockOnChange} />);

      const celebratingBtn = screen.getByRole('checkbox', { name: /celebrating/i });
      await user.click(celebratingBtn);

      // Should clear the celebration object
      const calledWith = mockOnChange.mock.calls[0][0];
      expect(calledWith.celebration).toBeUndefined();
    });

    it('clears dietary restrictions when deselected', async () => {
      const user = userEvent.setup();
      const dietaryValue: CommonRequests = { dietaryRestrictions: { vegetarian: true } };

      render(<QuickSelectRequests value={dietaryValue} onChange={mockOnChange} />);

      const dietaryBtn = screen.getByRole('checkbox', { name: /dietary restrictions/i });
      await user.click(dietaryBtn);

      // Should clear the dietaryRestrictions object
      const calledWith = mockOnChange.mock.calls[0][0];
      expect(calledWith.dietaryRestrictions).toBeUndefined();
    });
  });

  describe('Sub-option Keyboard Navigation', () => {
    it('celebration type can be changed with Enter', async () => {
      const user = userEvent.setup();
      const celebrationValue: CommonRequests = { celebration: { type: 'birthday' } };

      render(<QuickSelectRequests value={celebrationValue} onChange={mockOnChange} />);

      const anniversaryBtn = screen.getByRole('radio', { name: 'Anniversary' });
      anniversaryBtn.focus();

      await user.keyboard('{Enter}');

      expect(mockOnChange).toHaveBeenCalledWith({
        celebration: { type: 'anniversary' },
      });
    });

    it('dietary restriction can be toggled with Space', async () => {
      const user = userEvent.setup();
      const dietaryValue: CommonRequests = { dietaryRestrictions: {} };

      render(<QuickSelectRequests value={dietaryValue} onChange={mockOnChange} />);

      const veganBtn = screen.getByRole('checkbox', { name: 'Vegan' });
      veganBtn.focus();

      await user.keyboard(' ');

      expect(mockOnChange).toHaveBeenCalledWith({
        dietaryRestrictions: { vegan: true },
      });
    });
  });
});
