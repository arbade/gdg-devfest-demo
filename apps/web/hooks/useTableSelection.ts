import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TableAvailabilityDto, TableSelectionQueryDto } from '@repo/shared-types';
import { getAvailableTables } from '@/lib/api/table';

export function useTableSelection(
  restaurantId: string,
  accessToken?: string,
  enabled = false
) {
  const [query, setQuery] = useState<TableSelectionQueryDto>({});

  const {
    data: availableTables = [],
    isLoading,
    error,
    refetch,
  } = useQuery<TableAvailabilityDto[]>({
    queryKey: ['availableTables', restaurantId, query],
    queryFn: () => getAvailableTables(restaurantId, query, accessToken),
    enabled: enabled && !!restaurantId && !!accessToken,
    staleTime: 30000, // 30 seconds
    retry: (failureCount, error) => {
      // Don't retry on 4xx errors (client errors)
      if (error instanceof Error && error.message.includes('4')) {
        return false;
      }
      // Retry up to 2 times for other errors
      return failureCount < 2;
    },
    onError: (error) => {
      console.error('Failed to load available tables:', error);
    },
  });

  const updateQuery = (newQuery: Partial<TableSelectionQueryDto>) => {
    setQuery(prev => ({ ...prev, ...newQuery }));
  };

  const getTablesForPartySize = (partySize: number) => {
    return availableTables.filter(table =>
      table.capacity >= partySize &&
      table.minCapacity <= partySize &&
      table.isAvailable
    );
  };

  // Provide fallback empty array when there's an error
  const safeAvailableTables = error ? [] : availableTables;

  return {
    availableTables: safeAvailableTables,
    isLoading,
    error: error?.message || null,
    refetch,
    updateQuery,
    getTablesForPartySize,
    query,
    hasError: !!error,
  };
}
