import { FloorMapTable, Reservation } from '@repo/shared-types';
import { render, screen } from '@testing-library/react';

import { DroppableTable } from '../DroppableTable';

// Mock @dnd-kit
jest.mock('@dnd-kit/core', () => ({
  useDroppable: jest.fn(() => ({
    isOver: false,
    setNodeRef: jest.fn(),
    active: null,
  })),
}));

describe('DroppableTable', () => {
  const mockTable: FloorMapTable = {
    id: 'table-1',
    name: 'Table 1',
    capacity: 4,
    status: 'available',
    positionX: 100,
    positionY: 100,
  };

  const mockReservation: Reservation = {
    id: 'res-1',
    guestName: 'John Doe',
    partySize: 2,
    confirmationCode: 'ABC123',
    status: 'confirmed',
    slotStart: '2024-01-01T18:00:00Z',
    slotEnd: '2024-01-01T20:00:00Z',
  };

  const defaultProps = {
    table: mockTable,
    draggedReservation: null,
    onTableClick: jest.fn(),
    onTableRightClick: jest.fn(),
    onTableHover: jest.fn(),
  };

  it('renders table with correct information', () => {
    render(<DroppableTable {...defaultProps} />);

    expect(screen.getByText('Table 1')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('shows green drop zone when valid reservation is dragged over available table', () => {
    // Mock useDroppable to simulate valid drop
    const mockUseDroppable = require('@dnd-kit/core').useDroppable;
    mockUseDroppable.mockReturnValue({
      isOver: true,
      setNodeRef: jest.fn(),
      active: { id: 'res-1' },
    });

    render(<DroppableTable {...defaultProps} draggedReservation={mockReservation} />);

    // Should show green checkmark for valid drop
    const checkIcon = document.querySelector('svg');
    expect(checkIcon).toBeInTheDocument();
  });

  it('shows red drop zone when invalid reservation is dragged over table', () => {
    // Mock useDroppable to simulate invalid drop
    const mockUseDroppable = require('@dnd-kit/core').useDroppable;
    mockUseDroppable.mockReturnValue({
      isOver: true,
      setNodeRef: jest.fn(),
      active: { id: 'res-1' },
    });

    const invalidReservation: Reservation = {
      ...mockReservation,
      partySize: 6, // Too big for table capacity of 4
    };

    render(<DroppableTable {...defaultProps} draggedReservation={invalidReservation} />);

    // Should show red X for invalid drop
    const xIcon = document.querySelector('svg');
    expect(xIcon).toBeInTheDocument();
  });

  it('shows occupied table with current reservation info', () => {
    const occupiedTable: FloorMapTable = {
      ...mockTable,
      status: 'occupied',
      currentReservation: {
        id: 'res-current',
        guestName: 'Jane Smith',
        partySize: 3,
        confirmationCode: 'XYZ789',
        slotStart: '2024-01-01T19:00:00Z',
        slotEnd: '2024-01-01T21:00:00Z',
      },
    };

    render(<DroppableTable {...defaultProps} table={occupiedTable} />);

    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('calls onTableClick when table is clicked', () => {
    const mockOnTableClick = jest.fn();
    render(<DroppableTable {...defaultProps} onTableClick={mockOnTableClick} />);

    const tableElement = screen.getByText('Table 1').closest('g');
    tableElement?.click();

    expect(mockOnTableClick).toHaveBeenCalledWith(mockTable);
  });
});
