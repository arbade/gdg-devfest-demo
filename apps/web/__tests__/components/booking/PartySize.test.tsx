import { render, screen, fireEvent } from '@testing-library/react';
import { PartySize } from '@/components/booking/PartySize';

describe('PartySize', () => {
  const defaultProps = {
    value: 2,
    onChange: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders with default value', () => {
      render(<PartySize {...defaultProps} />);

      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('Guests')).toBeInTheDocument();
    });

    it('renders increment and decrement buttons', () => {
      render(<PartySize {...defaultProps} />);

      expect(
        screen.getByRole('button', { name: /decrease party size/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /increase party size/i })
      ).toBeInTheDocument();
    });

    it('displays current value', () => {
      render(<PartySize {...defaultProps} value={5} />);

      expect(screen.getByText('5')).toBeInTheDocument();
    });
  });

  describe('increment/decrement', () => {
    it('calls onChange with incremented value when + is clicked', () => {
      const onChange = jest.fn();
      render(<PartySize value={2} onChange={onChange} />);

      fireEvent.click(
        screen.getByRole('button', { name: /increase party size/i })
      );

      expect(onChange).toHaveBeenCalledWith(3);
    });

    it('calls onChange with decremented value when - is clicked', () => {
      const onChange = jest.fn();
      render(<PartySize value={3} onChange={onChange} />);

      fireEvent.click(
        screen.getByRole('button', { name: /decrease party size/i })
      );

      expect(onChange).toHaveBeenCalledWith(2);
    });

    it('does not decrement below minimum (1)', () => {
      const onChange = jest.fn();
      render(<PartySize value={1} onChange={onChange} min={1} />);

      const decrementButton = screen.getByRole('button', {
        name: /decrease party size/i,
      });

      expect(decrementButton).toBeDisabled();
      fireEvent.click(decrementButton);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('does not increment above maximum (20)', () => {
      const onChange = jest.fn();
      render(<PartySize value={20} onChange={onChange} max={20} />);

      const incrementButton = screen.getByRole('button', {
        name: /increase party size/i,
      });

      expect(incrementButton).toBeDisabled();
      fireEvent.click(incrementButton);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('respects custom min value', () => {
      const onChange = jest.fn();
      render(<PartySize value={5} onChange={onChange} min={5} />);

      const decrementButton = screen.getByRole('button', {
        name: /decrease party size/i,
      });

      expect(decrementButton).toBeDisabled();
    });

    it('respects custom max value', () => {
      const onChange = jest.fn();
      render(<PartySize value={10} onChange={onChange} max={10} />);

      const incrementButton = screen.getByRole('button', {
        name: /increase party size/i,
      });

      expect(incrementButton).toBeDisabled();
    });
  });

  describe('disabled state', () => {
    it('disables both buttons when disabled prop is true', () => {
      render(<PartySize {...defaultProps} disabled />);

      expect(
        screen.getByRole('button', { name: /decrease party size/i })
      ).toBeDisabled();
      expect(
        screen.getByRole('button', { name: /increase party size/i })
      ).toBeDisabled();
    });
  });

  describe('accessibility', () => {
    it('has accessible labels for buttons', () => {
      render(<PartySize {...defaultProps} value={5} />);

      expect(
        screen.getByRole('button', { name: 'Decrease party size to 4 guests' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Increase party size to 6 guests' })
      ).toBeInTheDocument();
    });

    it('has status role for value display', () => {
      render(<PartySize {...defaultProps} />);

      expect(screen.getByRole('status')).toHaveTextContent('2');
    });

    it('announces value changes with aria-live', () => {
      render(<PartySize {...defaultProps} />);

      const valueDisplay = screen.getByRole('status');
      expect(valueDisplay).toHaveAttribute('aria-live', 'polite');
      expect(valueDisplay).toHaveAttribute('aria-atomic', 'true');
    });
  });
});
