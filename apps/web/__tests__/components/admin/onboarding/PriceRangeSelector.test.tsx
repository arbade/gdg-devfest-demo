import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { PriceRangeSelector } from '@/components/admin/onboarding/PriceRangeSelector';

describe('PriceRangeSelector', () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders all 4 price range options', () => {
      render(
        <PriceRangeSelector
          value={2}
          onChange={mockOnChange}
        />
      );

      expect(screen.getByText('$')).toBeInTheDocument();
      expect(screen.getByText('$$')).toBeInTheDocument();
      expect(screen.getByText('$$$')).toBeInTheDocument();
      expect(screen.getByText('$$$$')).toBeInTheDocument();
    });

    it('shows descriptions for each price range', () => {
      render(
        <PriceRangeSelector
          value={2}
          onChange={mockOnChange}
        />
      );

      expect(screen.getByText('Budget-friendly')).toBeInTheDocument();
      expect(screen.getByText('Moderate')).toBeInTheDocument();
      expect(screen.getByText('Upscale')).toBeInTheDocument();
      expect(screen.getByText('Fine Dining')).toBeInTheDocument();
    });

    it('highlights the selected price range', () => {
      render(
        <PriceRangeSelector
          value={3}
          onChange={mockOnChange}
        />
      );

      const buttons = screen.getAllByRole('button');
      // Third button ($$$ - Upscale) should be selected
      expect(buttons[2]).toHaveClass('border-blue-600');
      expect(buttons[2]).toHaveClass('bg-blue-50');
    });

    it('shows error message when provided', () => {
      render(
        <PriceRangeSelector
          value={0}
          onChange={mockOnChange}
          error="Select a price range"
        />
      );

      expect(screen.getByText('Select a price range')).toBeInTheDocument();
    });
  });

  describe('Selection', () => {
    it('calls onChange with correct value when clicking a price range', () => {
      render(
        <PriceRangeSelector
          value={2}
          onChange={mockOnChange}
        />
      );

      const upscaleButton = screen.getByText('$$$').closest('button');
      fireEvent.click(upscaleButton!);

      expect(mockOnChange).toHaveBeenCalledWith(3);
    });

    it('calls onChange when clicking each option', () => {
      render(
        <PriceRangeSelector
          value={2}
          onChange={mockOnChange}
        />
      );

      const buttons = screen.getAllByRole('button');

      fireEvent.click(buttons[0]); // $
      expect(mockOnChange).toHaveBeenCalledWith(1);

      fireEvent.click(buttons[1]); // $$
      expect(mockOnChange).toHaveBeenCalledWith(2);

      fireEvent.click(buttons[2]); // $$$
      expect(mockOnChange).toHaveBeenCalledWith(3);

      fireEvent.click(buttons[3]); // $$$$
      expect(mockOnChange).toHaveBeenCalledWith(4);
    });
  });

  describe('Disabled State', () => {
    it('does not call onChange when disabled', () => {
      render(
        <PriceRangeSelector
          value={2}
          onChange={mockOnChange}
          disabled
        />
      );

      const buttons = screen.getAllByRole('button');
      fireEvent.click(buttons[0]);

      expect(mockOnChange).not.toHaveBeenCalled();
    });

    it('shows disabled styling when disabled', () => {
      render(
        <PriceRangeSelector
          value={2}
          onChange={mockOnChange}
          disabled
        />
      );

      const buttons = screen.getAllByRole('button');
      buttons.forEach(button => {
        expect(button).toBeDisabled();
        expect(button).toHaveClass('opacity-50');
      });
    });
  });

  describe('Accessibility', () => {
    it('all buttons are type="button"', () => {
      render(
        <PriceRangeSelector
          value={2}
          onChange={mockOnChange}
        />
      );

      const buttons = screen.getAllByRole('button');
      buttons.forEach(button => {
        expect(button).toHaveAttribute('type', 'button');
      });
    });
  });
});

