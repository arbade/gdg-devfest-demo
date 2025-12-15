import { TableAvailabilityDto } from '@repo/shared-types';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { TableSelectionDialog } from '../TableSelectionDialog';

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const mockTables: TableAvailabilityDto[] = [
  {
    id: 'table-1',
    name: 'Table 1',
    capacity: 4,
    minCapacity: 2,
    location: 'Indoor',
    status: 'available',
    isAvailable: true,
  },
  {
    id: 'table-2',
    name: 'Table 2',
    capacity: 6,
    minCapacity: 2,
    location: 'Patio',
    status: 'available',
    isAvailable: true,
  },
  {
    id: 'table-3',
    name: 'Table 3',
    capacity: 2,
    minCapacity: 1,
    location: 'Bar',
    status: 'occupied',
    isAvailable: false,
    unavailableReason: 'Currently occupied',
  },
];

describe('TableSelectionDialog', () => {
  const defaultProps = {
    open: true,
    onOpenChange: jest.fn(),
    waitlistEntryId: 'entry-1',
    partySize: 4,
    restaurantId: 'rest-1',
    availableTables: mockTables,
    isLoading: false,
    onConfirm: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders dialog with correct title', () => {
    render(<TableSelectionDialog {...defaultProps} />);

    expect(screen.getByText('Seat Guest - Party of 4')).toBeInTheDocument();
  });

  it('shows loading state when isLoading is true', () => {
    render(<TableSelectionDialog {...defaultProps} isLoading={true} />);

    expect(screen.getByText('Loading available tables...')).toBeInTheDocument();
  });

  it('displays available tables that can accommodate party size', () => {
    render(<TableSelectionDialog {...defaultProps} />);

    expect(screen.getByText('Table 1')).toBeInTheDocument();
    expect(screen.getByText('Table 2')).toBeInTheDocument();
    expect(screen.getByText('Available Tables (2)')).toBeInTheDocument();
  });

  it('does not display tables that cannot accommodate party size', () => {
    render(<TableSelectionDialog {...defaultProps} />);

    expect(screen.queryByText('Table 3')).not.toBeInTheDocument();
  });

  it('shows occupied tables in separate section', () => {
    render(<TableSelectionDialog {...defaultProps} />);

    expect(screen.getByText('Currently Occupied (1)')).toBeInTheDocument();
  });

  it('shows no suitable tables message when none available', () => {
    const noSuitableTables = mockTables.filter(t => t.id === 'table-3'); // Only occupied table
    render(
      <TableSelectionDialog
        {...defaultProps}
        availableTables={noSuitableTables}
      />
    );

    expect(screen.getByText('No Suitable Tables Available')).toBeInTheDocument();
  });

  it('allows table selection', () => {
    render(<TableSelectionDialog {...defaultProps} />);

    const table1 = screen.getByText('Table 1').closest('div');
    fireEvent.click(table1!);

    // Should show checkmark or selection indicator
    expect(table1).toHaveClass('ring-primary');
  });

  it('calls onConfirm when confirming selection', async () => {
    const mockOnConfirm = jest.fn();
    render(
      <TableSelectionDialog
        {...defaultProps}
        onConfirm={mockOnConfirm}
      />
    );

    // Select table
    const table1 = screen.getByText('Table 1').closest('div');
    fireEvent.click(table1!);

    // Click confirm button
    const confirmButton = screen.getByText('Seat Guest');
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalledWith('entry-1', 'table-1');
    });
  });

  it('disables confirm button when no table selected', () => {
    render(<TableSelectionDialog {...defaultProps} />);

    const confirmButton = screen.getByText('Seat Guest');
    expect(confirmButton).toBeDisabled();
  });

  it('calls onOpenChange when cancel is clicked', () => {
    const mockOnOpenChange = jest.fn();
    render(
      <TableSelectionDialog
        {...defaultProps}
        onOpenChange={mockOnOpenChange}
      />
    );

    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);

    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  it('displays table capacity and location', () => {
    render(<TableSelectionDialog {...defaultProps} />);

    expect(screen.getByText('4 seats')).toBeInTheDocument();
    expect(screen.getByText('Indoor')).toBeInTheDocument();
    expect(screen.getByText('Patio')).toBeInTheDocument();
  });

  it('shows table status badges', () => {
    render(<TableSelectionDialog {...defaultProps} />);

    // Available tables should show some indication they're selectable
    const availableTables = screen.getByText('Available Tables (2)');
    expect(availableTables).toBeInTheDocument();
  });
});
