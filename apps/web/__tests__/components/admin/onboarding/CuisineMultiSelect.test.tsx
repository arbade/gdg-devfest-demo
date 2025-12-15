import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CuisineMultiSelect, CUISINE_TYPES } from '@/components/admin/onboarding/CuisineMultiSelect';

describe('CuisineMultiSelect', () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders empty state when no cuisines selected', () => {
      render(
        <CuisineMultiSelect
          value={[]}
          onChange={mockOnChange}
        />
      );

      // Look for input element
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    it('renders selected cuisines as badges', () => {
      render(
        <CuisineMultiSelect
          value={['Italian', 'Japanese']}
          onChange={mockOnChange}
        />
      );

      expect(screen.getByText('Italian')).toBeInTheDocument();
      expect(screen.getByText('Japanese')).toBeInTheDocument();
    });

    it('shows error message when provided', () => {
      render(
        <CuisineMultiSelect
          value={[]}
          onChange={mockOnChange}
          error="Select at least one cuisine"
        />
      );

      expect(screen.getByText('Select at least one cuisine')).toBeInTheDocument();
    });
  });

  describe('Selection', () => {
    it('removes cuisine when clicking remove button on badge', async () => {
      render(
        <CuisineMultiSelect
          value={['Italian', 'Japanese']}
          onChange={mockOnChange}
        />
      );

      // Find the first remove button (within Italian badge)
      const removeButtons = screen.getAllByRole('button');
      const italianRemoveButton = removeButtons[0]; // First button is remove for first badge
      
      fireEvent.click(italianRemoveButton);

      expect(mockOnChange).toHaveBeenCalledWith(['Japanese']);
    });
  });

  describe('CUISINE_TYPES constant', () => {
    it('has at least 30 cuisine types', () => {
      expect(CUISINE_TYPES.length).toBeGreaterThanOrEqual(30);
    });

    it('includes common cuisine types', () => {
      expect(CUISINE_TYPES).toContain('Italian');
      expect(CUISINE_TYPES).toContain('Japanese');
      expect(CUISINE_TYPES).toContain('Mexican');
      expect(CUISINE_TYPES).toContain('Chinese');
      expect(CUISINE_TYPES).toContain('French');
    });

    it('includes dietary-focused options', () => {
      expect(CUISINE_TYPES).toContain('Vegetarian');
      expect(CUISINE_TYPES).toContain('Vegan');
    });
  });
});

