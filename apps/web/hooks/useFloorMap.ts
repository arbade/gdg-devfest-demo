import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getFloorMap, FloorMapData, FloorMapTable } from '@/lib/api/dashboard';

export function useFloorMap(accessToken?: string) {
  const [floorMapData, setFloorMapData] = useState<FloorMapData | null>(null);

  const {
    data,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['floor-map'],
    queryFn: () => getFloorMap(accessToken),
    enabled: !!accessToken,
    refetchInterval: 30000, // Refetch every 30 seconds for real-time updates
  });

  useEffect(() => {
    if (data) {
      setFloorMapData(data);
    }
  }, [data]);

  // Function to update table status in local state (for optimistic updates)
  const updateTableStatus = (tableId: string, newStatus: FloorMapTable['status']) => {
    setFloorMapData(prevData => {
      if (!prevData) return prevData;

      return {
        ...prevData,
        tables: prevData.tables.map(table =>
          table.id === tableId
            ? { ...table, status: newStatus }
            : table
        ),
      };
    });
  };

  // Function to update table reservation data
  const updateTableReservation = (
    tableId: string,
    reservation: FloorMapTable['currentReservation']
  ) => {
    setFloorMapData(prevData => {
      if (!prevData) return prevData;

      return {
        ...prevData,
        tables: prevData.tables.map(table =>
          table.id === tableId
            ? { ...table, currentReservation: reservation }
            : table
        ),
      };
    });
  };

  return {
    floorMapData,
    isLoading,
    error,
    refetch,
    updateTableStatus,
    updateTableReservation,
  };
}
