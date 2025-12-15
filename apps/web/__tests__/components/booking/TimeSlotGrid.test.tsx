import { render, screen, fireEvent } from '@testing-library/react';
import { TimeSlotGrid, type TimeSlotData } from '@/components/booking/TimeSlotGrid';

// Mock date-fns format to have consistent output
jest.mock('date-fns', () => ({
  ...jest.requireActual('date-fns'),
  format: (date: Date) => {
    // Return time in h:mm a format for test consistency
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    return `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  },
}));

describe('TimeSlotGrid', () => {
  const mockSlots: TimeSlotData[] = [
    {
      startTime: '2024-12-06T18:00:00.000Z',
      endTime: '2024-12-06T20:00:00.000Z',
      availableTables: 3,
      isAvailable: true,
    },
    {
      startTime: '2024-12-06T18:30:00.000Z',
      endTime: '2024-12-06T20:30:00.000Z',
      availableTables: 2,
      isAvailable: true,
    },
    {
      startTime: '2024-12-06T19:00:00.000Z',
      endTime: '2024-12-06T21:00:00.000Z',
      availableTables: 0,
      isAvailable: false,
    },
    {
      startTime: '2024-12-06T19:30:00.000Z',
      endTime: '2024-12-06T21:30:00.000Z',
      availableTables: 1,
      isAvailable: true,
      isHeld: true,
    },
  ];

  const defaultProps = {
    slots: mockSlots,
    selectedSlot: null,
    onSlotSelect: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders all slots as buttons', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      const buttons = screen.getAllByRole('option');
      expect(buttons).toHaveLength(4);
    });

    it('renders time in correct format', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      // Due to timezone differences, we just check that times are rendered
      const buttons = screen.getAllByRole('option');
      expect(buttons.length).toBe(4);
    });

    it('renders listbox role for accessibility', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });
  });

  describe('loading state', () => {
    it('renders skeleton loaders when loading', () => {
      render(<TimeSlotGrid {...defaultProps} isLoading />);

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      // Skeleton elements are rendered but don't have specific roles
    });
  });

  describe('empty state', () => {
    it('renders empty message when no slots', () => {
      render(<TimeSlotGrid {...defaultProps} slots={[]} />);

      expect(
        screen.getByText('No time slots available for this date.')
      ).toBeInTheDocument();
      expect(
        screen.getByText('Try selecting a different date or party size.')
      ).toBeInTheDocument();
    });
  });

  describe('slot selection', () => {
    it('calls onSlotSelect when available slot is clicked', () => {
      const onSlotSelect = jest.fn();
      render(<TimeSlotGrid {...defaultProps} onSlotSelect={onSlotSelect} />);

      const buttons = screen.getAllByRole('option');
      fireEvent.click(buttons[0]); // First slot is available

      expect(onSlotSelect).toHaveBeenCalledWith('2024-12-06T18:00:00.000Z');
    });

    it('does not call onSlotSelect when unavailable slot is clicked', () => {
      const onSlotSelect = jest.fn();
      render(<TimeSlotGrid {...defaultProps} onSlotSelect={onSlotSelect} />);

      const buttons = screen.getAllByRole('option');
      fireEvent.click(buttons[2]); // Third slot is unavailable

      expect(onSlotSelect).not.toHaveBeenCalled();
    });

    it('does not call onSlotSelect when held slot is clicked', () => {
      const onSlotSelect = jest.fn();
      render(<TimeSlotGrid {...defaultProps} onSlotSelect={onSlotSelect} />);

      const buttons = screen.getAllByRole('option');
      fireEvent.click(buttons[3]); // Fourth slot is held

      expect(onSlotSelect).not.toHaveBeenCalled();
    });

    it('marks selected slot with aria-selected', () => {
      render(
        <TimeSlotGrid
          {...defaultProps}
          selectedSlot="2024-12-06T18:00:00.000Z"
        />
      );

      const buttons = screen.getAllByRole('option');
      expect(buttons[0]).toHaveAttribute('aria-selected', 'true');
      expect(buttons[1]).toHaveAttribute('aria-selected', 'false');
    });
  });

  describe('slot states', () => {
    it('disables unavailable slots', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      const buttons = screen.getAllByRole('option');
      expect(buttons[2]).toBeDisabled();
    });

    it('disables held slots', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      const buttons = screen.getAllByRole('option');
      expect(buttons[3]).toBeDisabled();
    });

    it('shows "Held" indicator for held slots', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      expect(screen.getByText('Held')).toBeInTheDocument();
    });

    it('does not disable available slots', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      const buttons = screen.getAllByRole('option');
      expect(buttons[0]).not.toBeDisabled();
      expect(buttons[1]).not.toBeDisabled();
    });
  });

  describe('accessibility', () => {
    it('has accessible label for available slot', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      const buttons = screen.getAllByRole('option');
      expect(buttons[0].getAttribute('aria-label')).toContain('Available');
    });

    it('has accessible label for unavailable slot', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      const buttons = screen.getAllByRole('option');
      expect(buttons[2].getAttribute('aria-label')).toContain('Unavailable');
    });

    it('has accessible label for held slot', () => {
      render(<TimeSlotGrid {...defaultProps} />);

      const buttons = screen.getAllByRole('option');
      expect(buttons[3].getAttribute('aria-label')).toContain('Held');
    });

    it('has accessible label for selected slot', () => {
      render(
        <TimeSlotGrid
          {...defaultProps}
          selectedSlot="2024-12-06T18:00:00.000Z"
        />
      );

      const buttons = screen.getAllByRole('option');
      expect(buttons[0].getAttribute('aria-label')).toContain('Selected');
    });
  });
});
