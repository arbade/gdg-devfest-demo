import { renderHook, waitFor } from '@testing-library/react';
import { useTableSelection } from '../useTableSelection';
import { TableAvailabilityDto } from '@repo/shared-types';

// Mock the API call
jest.mock('@/lib/api/table', () => ({
  getAvailableTables: jest.fn(),
}));

const mockGetAvailableTables = require('@/lib/api/table').getAvailableTables;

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

describe('useTableSelection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches available tables when enabled', async () => {
    mockGetAvailableTables.mockResolvedValue(mockTables);

    const { result } = renderHook(() =>
      useTableSelection('rest-1', 'token-123', true)
    );

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockGetAvailableTables).toHaveBeenCalledWith(
      'rest-1',
      {},
      'token-123'
    );

    expect(result.current.availableTables).toEqual(mockTables);
  });

  it('does not fetch when not enabled', () => {
    const { result } = renderHook(() =>
      useTableSelection('rest-1', 'token-123', false)
    );

    expect(result.current.isLoading).toBe(false);
    expect(mockGetAvailableTables).not.toHaveBeenCalled();
  });

  it('does not fetch when no access token', () => {
    const { result } = renderHook(() =>
      useTableSelection('rest-1', undefined, true)
    );

    expect(result.current.isLoading).toBe(false);
    expect(mockGetAvailableTables).not.toHaveBeenCalled();
  });

  it('updates query when updateQuery is called', async () => {
    mockGetAvailableTables.mockResolvedValue(mockTables);

    const { result } = renderHook(() =>
      useTableSelection('rest-1', 'token-123', true)
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    result.current.updateQuery({ partySize: 4 });

    expect(mockGetAvailableTables).toHaveBeenCalledWith(
      'rest-1',
      { partySize: 4 },
      'token-123'
    );
  });

  it('filters tables for party size correctly', async () => {
    mockGetAvailableTables.mockResolvedValue(mockTables);

    const { result } = renderHook(() =>
      useTableSelection('rest-1', 'token-123', true)
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const tablesFor4 = result.current.getTablesForPartySize(4);

    // Should return tables that can accommodate 4 people and are available
    expect(tablesFor4).toHaveLength(2);
    expect(tablesFor4[0].id).toBe('table-1'); // capacity 4
    expect(tablesFor4[1].id).toBe('table-2'); // capacity 6
  });

  it('excludes tables that cannot accommodate party size', async () => {
    mockGetAvailableTables.mockResolvedValue(mockTables);

    const { result } = renderHook(() =>
      useTableSelection('rest-1', 'token-123', true)
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const tablesFor4 = result.current.getTablesForPartySize(4);

    // Table 3 has capacity 2, so should not be included
    const tableIds = tablesFor4.map(t => t.id);
    expect(tableIds).not.toContain('table-3');
  });

  it('only includes available tables', async () => {
    mockGetAvailableTables.mockResolvedValue(mockTables);

    const { result } = renderHook(() =>
      useTableSelection('rest-1', 'token-123', true)
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const tablesFor2 = result.current.getTablesForPartySize(2);

    // Should include table-3 (occupied) because we're checking all tables,
    // but getTablesForPartySize filters by availability
    const tableIds = tablesFor2.map(t => t.id);
    expect(tableIds).not.toContain('table-3'); // Not available
  });

  it('handles API errors gracefully', async () => {
    const error = new Error('API Error');
    mockGetAvailableTables.mockRejectedValue(error);

    const { result } = renderHook(() =>
      useTableSelection('rest-1', 'token-123', true)
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBe('API Error');
    expect(result.current.availableTables).toEqual([]);
  });

  it('provides refetch function', async () => {
    mockGetAvailableTables.mockResolvedValue(mockTables);

    const { result } = renderHook(() =>
      useTableSelection('rest-1', 'token-123', true)
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    result.current.refetch();

    expect(mockGetAvailableTables).toHaveBeenCalledTimes(2);
  });
});
