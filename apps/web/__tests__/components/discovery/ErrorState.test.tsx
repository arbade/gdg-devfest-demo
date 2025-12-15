import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorState } from '@/components/discovery/ErrorState';

describe('ErrorState', () => {
  describe('Rendering', () => {
    it('renders error message', () => {
      render(<ErrorState />);

      expect(
        screen.getByText(/unable to load restaurants/i)
      ).toBeInTheDocument();
    });

    it('renders default error description', () => {
      render(<ErrorState />);

      expect(
        screen.getByText(/something went wrong while loading restaurants/i)
      ).toBeInTheDocument();
    });

    it('renders custom error message', () => {
      render(<ErrorState message="Network connection failed" />);

      expect(screen.getByText(/network connection failed/i)).toBeInTheDocument();
    });

    it('renders warning icon', () => {
      render(<ErrorState />);

      // Icon container with destructive styling
      const iconContainer = document.querySelector('.bg-destructive\\/10');
      expect(iconContainer).toBeInTheDocument();
    });

    it('has proper accessibility role', () => {
      render(<ErrorState />);

      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    it('has aria-live assertive for immediate announcement', () => {
      render(<ErrorState />);

      const alert = screen.getByRole('alert');
      expect(alert).toHaveAttribute('aria-live', 'assertive');
    });
  });

  describe('Retry Action', () => {
    it('renders retry button when onRetry provided', () => {
      const onRetry = jest.fn();
      render(<ErrorState onRetry={onRetry} />);

      expect(
        screen.getByRole('button', { name: /try again/i })
      ).toBeInTheDocument();
    });

    it('does not render retry button when no onRetry', () => {
      render(<ErrorState />);

      expect(
        screen.queryByRole('button', { name: /try again/i })
      ).not.toBeInTheDocument();
    });

    it('calls onRetry when retry button clicked', () => {
      const onRetry = jest.fn();
      render(<ErrorState onRetry={onRetry} />);

      fireEvent.click(screen.getByRole('button', { name: /try again/i }));

      expect(onRetry).toHaveBeenCalled();
    });

    it('retry button has refresh icon', () => {
      const onRetry = jest.fn();
      render(<ErrorState onRetry={onRetry} />);

      const button = screen.getByRole('button', { name: /try again/i });
      const svg = button.querySelector('svg');
      expect(svg).toBeInTheDocument();
    });
  });

  describe('Help Text', () => {
    it('renders help text about persisting issues', () => {
      render(<ErrorState />);

      expect(
        screen.getByText(/if this problem persists/i)
      ).toBeInTheDocument();
    });

    it('suggests refreshing the page', () => {
      render(<ErrorState />);

      expect(screen.getByText(/refreshing the page/i)).toBeInTheDocument();
    });

    it('suggests checking internet connection', () => {
      render(<ErrorState />);

      expect(screen.getByText(/internet connection/i)).toBeInTheDocument();
    });
  });

  describe('Styling', () => {
    it('applies custom className', () => {
      render(<ErrorState className="custom-error-class" />);

      const container = screen.getByRole('alert');
      expect(container).toHaveClass('custom-error-class');
    });

    it('centers content', () => {
      render(<ErrorState />);

      const container = screen.getByRole('alert');
      expect(container).toHaveClass('flex');
      expect(container).toHaveClass('flex-col');
      expect(container).toHaveClass('items-center');
      expect(container).toHaveClass('justify-center');
    });

    it('has adequate padding', () => {
      render(<ErrorState />);

      const container = screen.getByRole('alert');
      expect(container).toHaveClass('py-16');
      expect(container).toHaveClass('px-4');
    });
  });

  describe('Text Alignment', () => {
    it('centers text content', () => {
      render(<ErrorState />);

      const container = screen.getByRole('alert');
      expect(container).toHaveClass('text-center');
    });
  });
});
