import { render, screen, fireEvent } from '@testing-library/react';
import {
  FilterChips,
  CUISINE_TYPES,
  PRICE_RANGES,
  RATING_OPTIONS,
} from '@/components/discovery/FilterChips';

describe('FilterChips', () => {
  describe('Rendering', () => {
    it('renders all filter chips', () => {
      render(<FilterChips />);

      expect(screen.getByRole('button', { name: /cuisine/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /price/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /rating/i })).toBeInTheDocument();
    });

    it('has proper aria role group', () => {
      render(<FilterChips />);

      expect(screen.getByRole('group', { name: /filter options/i })).toBeInTheDocument();
    });

    it('does not show clear all button when no filters active', () => {
      render(<FilterChips hasActiveFilters={false} />);

      expect(
        screen.queryByRole('button', { name: /clear all/i })
      ).not.toBeInTheDocument();
    });

    it('shows clear all button when filters are active', () => {
      render(<FilterChips hasActiveFilters={true} />);

      expect(
        screen.getByRole('button', { name: /clear all/i })
      ).toBeInTheDocument();
    });
  });

  describe('Cuisine Filter', () => {
    it('opens cuisine popover when clicked', () => {
      render(<FilterChips />);

      fireEvent.click(screen.getByRole('button', { name: /cuisine/i }));

      expect(screen.getByText('Cuisine Type')).toBeInTheDocument();
      // Should show cuisine options
      CUISINE_TYPES.slice(0, 3).forEach((cuisine) => {
        expect(screen.getByText(cuisine)).toBeInTheDocument();
      });
    });

    it('shows selected cuisines count in chip', () => {
      render(
        <FilterChips
          cuisine={['Italian', 'Japanese']}
          onCuisineChange={() => {}}
        />
      );

      expect(screen.getByRole('button', { name: /2 cuisines/i })).toBeInTheDocument();
    });

    it('shows single cuisine name when one selected', () => {
      render(
        <FilterChips cuisine={['Italian']} onCuisineChange={() => {}} />
      );

      // Check for the chip button showing the cuisine
      const cuisineButton = screen.getByRole('button', { name: /italian/i });
      expect(cuisineButton).toBeInTheDocument();
    });

    it('calls onCuisineChange when cuisine is toggled', () => {
      const onCuisineChange = jest.fn();
      render(
        <FilterChips cuisine={[]} onCuisineChange={onCuisineChange} />
      );

      // Open popover
      fireEvent.click(screen.getByRole('button', { name: /cuisine/i }));

      // Click on Italian checkbox
      const italianLabel = screen.getByText('Italian');
      fireEvent.click(italianLabel);

      expect(onCuisineChange).toHaveBeenCalledWith(['Italian']);
    });

    it('removes cuisine when already selected', () => {
      const onCuisineChange = jest.fn();
      render(
        <FilterChips
          cuisine={['Italian', 'Japanese']}
          onCuisineChange={onCuisineChange}
        />
      );

      // Open popover
      fireEvent.click(screen.getByRole('button', { name: /2 cuisines/i }));

      // Click on Italian to deselect
      const italianLabel = screen.getByText('Italian');
      fireEvent.click(italianLabel);

      expect(onCuisineChange).toHaveBeenCalledWith(['Japanese']);
    });

    it('shows clear cuisine filter button when cuisines selected', () => {
      render(
        <FilterChips
          cuisine={['Italian']}
          onCuisineChange={() => {}}
        />
      );

      // Open popover
      fireEvent.click(screen.getByRole('button', { name: /italian/i }));

      expect(
        screen.getByRole('button', { name: /clear cuisine filter/i })
      ).toBeInTheDocument();
    });
  });

  describe('Price Range Filter', () => {
    it('opens price popover when clicked', () => {
      render(<FilterChips />);

      fireEvent.click(screen.getByRole('button', { name: /price/i }));

      expect(screen.getByText('Price Range')).toBeInTheDocument();
      // Should show all price range options
      PRICE_RANGES.forEach((option) => {
        expect(screen.getByText(option.label)).toBeInTheDocument();
      });
    });

    it('shows selected price range in chip', () => {
      render(
        <FilterChips priceRange={2} onPriceRangeChange={() => {}} />
      );

      // Should show $$ in the chip
      expect(screen.getByRole('button', { name: /\$\$/i })).toBeInTheDocument();
    });

    it('calls onPriceRangeChange when price is selected', () => {
      const onPriceRangeChange = jest.fn();
      render(<FilterChips onPriceRangeChange={onPriceRangeChange} />);

      // Open popover
      fireEvent.click(screen.getByRole('button', { name: /price/i }));

      // Click on $$ option
      const moderateButton = screen.getByRole('button', { name: /moderate/i });
      fireEvent.click(moderateButton);

      expect(onPriceRangeChange).toHaveBeenCalledWith(2);
    });

    it('deselects price range when clicking selected option', () => {
      const onPriceRangeChange = jest.fn();
      render(
        <FilterChips
          priceRange={2}
          onPriceRangeChange={onPriceRangeChange}
        />
      );

      // Open popover
      fireEvent.click(screen.getByRole('button', { name: /\$\$/i }));

      // Click on the already selected $$ option
      const moderateButton = screen.getByRole('button', { name: /moderate/i });
      fireEvent.click(moderateButton);

      expect(onPriceRangeChange).toHaveBeenCalledWith(undefined);
    });
  });

  describe('Rating Filter', () => {
    it('opens rating popover when clicked', () => {
      render(<FilterChips />);

      fireEvent.click(screen.getByRole('button', { name: /rating/i }));

      expect(screen.getByText('Minimum Rating')).toBeInTheDocument();
      // Should show rating options
      RATING_OPTIONS.forEach((option) => {
        expect(screen.getByText(option.label)).toBeInTheDocument();
      });
    });

    it('shows selected rating in chip', () => {
      render(<FilterChips minRating={4} onMinRatingChange={() => {}} />);

      expect(
        screen.getByRole('button', { name: /4\+ stars/i })
      ).toBeInTheDocument();
    });

    it('calls onMinRatingChange when rating is selected', () => {
      const onMinRatingChange = jest.fn();
      render(<FilterChips onMinRatingChange={onMinRatingChange} />);

      // Open popover
      fireEvent.click(screen.getByRole('button', { name: /rating/i }));

      // Click on 4+ Stars option
      fireEvent.click(screen.getByRole('button', { name: /4\+ stars/i }));

      expect(onMinRatingChange).toHaveBeenCalledWith(4);
    });

    it('deselects rating when clicking selected option', () => {
      const onMinRatingChange = jest.fn();
      render(
        <FilterChips minRating={4} onMinRatingChange={onMinRatingChange} />
      );

      // Open popover - click the active chip
      fireEvent.click(screen.getByRole('button', { name: /4\+ stars/i }));

      // Click on the already selected 4+ Stars option in popover
      const buttons = screen.getAllByRole('button', { name: /4\+ stars/i });
      // The second one should be in the popover
      fireEvent.click(buttons[1]);

      expect(onMinRatingChange).toHaveBeenCalledWith(undefined);
    });
  });

  describe('Clear All', () => {
    it('calls onClearAll when clear all is clicked', () => {
      const onClearAll = jest.fn();
      render(
        <FilterChips
          hasActiveFilters={true}
          onClearAll={onClearAll}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /clear all/i }));

      expect(onClearAll).toHaveBeenCalled();
    });
  });

  describe('Active State Styling', () => {
    it('applies active styling to cuisine chip when cuisines selected', () => {
      render(
        <FilterChips cuisine={['Italian']} onCuisineChange={() => {}} />
      );

      const chip = screen.getByRole('button', { name: /italian/i });
      expect(chip).toHaveClass('border-brand-primary');
    });

    it('applies active styling to price chip when price selected', () => {
      render(
        <FilterChips priceRange={2} onPriceRangeChange={() => {}} />
      );

      const chip = screen.getByRole('button', { name: /\$\$/i });
      expect(chip).toHaveClass('border-brand-primary');
    });

    it('applies active styling to rating chip when rating selected', () => {
      render(
        <FilterChips minRating={4} onMinRatingChange={() => {}} />
      );

      const chip = screen.getByRole('button', { name: /4\+ stars/i });
      expect(chip).toHaveClass('border-brand-primary');
    });
  });
});
