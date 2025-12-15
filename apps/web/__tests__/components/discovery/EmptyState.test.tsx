import { render, screen, fireEvent } from '@testing-library/react';
import { EmptyState } from '@/components/discovery/EmptyState';

describe('EmptyState', () => {
  describe('Rendering', () => {
    it('renders empty state message', () => {
      render(<EmptyState />);

      expect(screen.getByText(/no restaurants found/i)).toBeInTheDocument();
    });

    it('renders search icon', () => {
      render(<EmptyState />);

      // Icon container with muted styling
      const iconContainer = document.querySelector('.rounded-full.bg-muted');
      expect(iconContainer).toBeInTheDocument();
    });

    it('has proper accessibility role', () => {
      render(<EmptyState />);

      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('has aria-live for screen readers', () => {
      render(<EmptyState />);

      const status = screen.getByRole('status');
      expect(status).toHaveAttribute('aria-live', 'polite');
    });
  });

  describe('Message Variations', () => {
    it('shows filter-specific message when filters are active', () => {
      render(<EmptyState hasFilters={true} />);

      expect(
        screen.getByText(/try adjusting your search criteria/i)
      ).toBeInTheDocument();
    });

    it('shows general message when no filters', () => {
      render(<EmptyState hasFilters={false} />);

      expect(
        screen.getByText(/try searching for a different location/i)
      ).toBeInTheDocument();
    });
  });

  describe('Actions', () => {
    it('shows clear filters button when filters active', () => {
      const onClearFilters = jest.fn();
      render(
        <EmptyState hasFilters={true} onClearFilters={onClearFilters} />
      );

      expect(
        screen.getByRole('button', { name: /clear all filters/i })
      ).toBeInTheDocument();
    });

    it('calls onClearFilters when button clicked', () => {
      const onClearFilters = jest.fn();
      render(
        <EmptyState hasFilters={true} onClearFilters={onClearFilters} />
      );

      fireEvent.click(
        screen.getByRole('button', { name: /clear all filters/i })
      );

      expect(onClearFilters).toHaveBeenCalled();
    });

    it('shows search near me button when onUseLocation provided', () => {
      const onUseLocation = jest.fn();
      render(<EmptyState onUseLocation={onUseLocation} />);

      expect(
        screen.getByRole('button', { name: /search near me/i })
      ).toBeInTheDocument();
    });

    it('calls onUseLocation when button clicked', () => {
      const onUseLocation = jest.fn();
      render(<EmptyState onUseLocation={onUseLocation} />);

      fireEvent.click(screen.getByRole('button', { name: /search near me/i }));

      expect(onUseLocation).toHaveBeenCalled();
    });

    it('does not show clear filters when no callback provided', () => {
      render(<EmptyState hasFilters={true} />);

      expect(
        screen.queryByRole('button', { name: /clear all filters/i })
      ).not.toBeInTheDocument();
    });
  });

  describe('Suggestions', () => {
    it('renders suggestions list', () => {
      render(<EmptyState />);

      expect(screen.getByText(/suggestions/i)).toBeInTheDocument();
      expect(
        screen.getByText(/try searching for a different cuisine type/i)
      ).toBeInTheDocument();
      expect(
        screen.getByText(/expand your search radius/i)
      ).toBeInTheDocument();
    });
  });

  describe('Styling', () => {
    it('applies custom className', () => {
      render(<EmptyState className="custom-class" />);

      const container = screen.getByRole('status');
      expect(container).toHaveClass('custom-class');
    });

    it('centers content vertically and horizontally', () => {
      render(<EmptyState />);

      const container = screen.getByRole('status');
      expect(container).toHaveClass('flex');
      expect(container).toHaveClass('flex-col');
      expect(container).toHaveClass('items-center');
      expect(container).toHaveClass('justify-center');
    });
  });
});
