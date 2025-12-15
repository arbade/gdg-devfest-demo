import { useState, useEffect, useCallback, useRef } from 'react';
import { getReservationList, ReservationListItem, ReservationListQuery } from '@/lib/api/dashboard';
import { useWebSocket } from '@/hooks/useWebSocket';
import { toast } from 'sonner';

interface UseRealtimeReservationsOptions {
  query: ReservationListQuery;
  accessToken?: string;
  pollingInterval?: number;
  enabled?: boolean;
  onReservationUpdate?: (reservationId: string, action: string) => void;
  onTableUpdate?: (tableId: string, status: string) => void;
  preferWebSocket?: boolean; // Whether to prefer WebSocket over polling
}

interface PaginatedReservationList {
  data: ReservationListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function useRealtimeReservations({
  query,
  accessToken,
  pollingInterval = 30000, // 30 seconds fallback
  enabled = true,
  onReservationUpdate,
  onTableUpdate,
  preferWebSocket = true,
}: UseRealtimeReservationsOptions) {
  const [data, setData] = useState<PaginatedReservationList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionMode, setConnectionMode] = useState<'websocket' | 'polling'>('polling');

  // Use WebSocket hook
  const { service: wsService, connectionStatus, isSupported: wsSupported } = useWebSocket({
    enabled: enabled && preferWebSocket && !!accessToken,
  });

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastQueryRef = useRef<ReservationListQuery>(query);

  // Determine connection mode
  const isWebSocketMode = wsSupported && preferWebSocket && connectionStatus.isConnected;
  const isConnected = isWebSocketMode;

  // Update connection mode
  useEffect(() => {
    setConnectionMode(isWebSocketMode ? 'websocket' : 'polling');
  }, [isWebSocketMode]);

  // WebSocket event handlers with error boundaries
  const handleReservationCreated = useCallback((data: any) => {
    try {
      if (data.reservation) {
        // Add new reservation to the list if it matches current filters
        setData(prevData => {
          if (!prevData) return prevData;

          const newReservation = data.reservation;
          // Check if reservation matches current query filters
          const matchesQuery = checkReservationMatchesQuery(newReservation, query);

          if (matchesQuery) {
            const updatedData = {
              ...prevData,
              data: [newReservation, ...prevData.data],
              pagination: {
                ...prevData.pagination,
                total: prevData.pagination.total + 1,
              },
            };
            return updatedData;
          }

          return prevData;
        });

        onReservationUpdate?.(data.reservationId, 'created');
        toast.success(`New reservation: ${data.reservation.guestName}`);
      }
    } catch (error) {
      console.error('Error handling reservation_created event:', error);
      toast.error('Failed to process new reservation update');
    }
  }, [query, onReservationUpdate]);

  const handleReservationUpdated = useCallback((data: any) => {
    if (data.reservation) {
      // Update existing reservation in the list
      setData(prevData => {
        if (!prevData) return prevData;

        const updatedData = {
          ...prevData,
          data: prevData.data.map(reservation =>
            reservation.id === data.reservationId ? { ...reservation, ...data.reservation } : reservation
          ),
        };
        return updatedData;
      });

      onReservationUpdate?.(data.reservationId, 'updated');
    }
  }, [onReservationUpdate]);

  const handleReservationStatusChanged = useCallback((eventType: string) => {
    return (data: any) => {
      try {
        if (data.reservation) {
          setData(prevData => {
            if (!prevData) return prevData;

            const updatedData = {
              ...prevData,
              data: prevData.data.map(reservation =>
                reservation.id === data.reservationId ? { ...reservation, ...data.reservation } : reservation
              ),
            };
            return updatedData;
          });

          onReservationUpdate?.(data.reservationId, eventType.replace('reservation_', ''));
        }
      } catch (error) {
        console.error(`Error handling ${eventType} event:`, error);
        toast.error(`Failed to process reservation ${eventType.replace('reservation_', '')} update`);
      }
    };
  }, [onReservationUpdate]);

  const handleTableStatusChanged = useCallback((data: any) => {
    try {
      onTableUpdate?.(data.tableId, data.newStatus);
    } catch (error) {
      console.error('Error handling table_status_changed event:', error);
      toast.error('Failed to process table status update');
    }
  }, [onTableUpdate]);

  // Helper function to check if reservation matches query filters
  const checkReservationMatchesQuery = (reservation: ReservationListItem, query: ReservationListQuery): boolean => {
    // Check status filter
    if (query.status && query.status !== 'all') {
      if (reservation.status !== query.status) {
        return false;
      }
    }

    // Check date filter
    if (query.date) {
      const reservationDate = new Date(reservation.slotStart).toDateString();
      const queryDate = new Date(query.date).toDateString();
      if (reservationDate !== queryDate) {
        return false;
      }
    }

    // Check search filter
    if (query.search) {
      const searchTerm = query.search.toLowerCase();
      const searchableText = `${reservation.guestName} ${reservation.confirmationCode}`.toLowerCase();
      if (!searchableText.includes(searchTerm)) {
        return false;
      }
    }

    return true;
  };

  // Register WebSocket event handlers
  useEffect(() => {
    if (!isWebSocketMode) return;

    wsService.on('reservation_created', handleReservationCreated);
    wsService.on('reservation_updated', handleReservationUpdated);
    wsService.on('reservation_confirmed', handleReservationStatusChanged('reservation_confirmed'));
    wsService.on('reservation_seated', handleReservationStatusChanged('reservation_seated'));
    wsService.on('reservation_cancelled', handleReservationStatusChanged('reservation_cancelled'));
    wsService.on('table_status_changed', handleTableStatusChanged);

    return () => {
      wsService.off('reservation_created', handleReservationCreated);
      wsService.off('reservation_updated', handleReservationUpdated);
      wsService.off('reservation_confirmed', handleReservationStatusChanged('reservation_confirmed'));
      wsService.off('reservation_seated', handleReservationStatusChanged('reservation_seated'));
      wsService.off('reservation_cancelled', handleReservationStatusChanged('reservation_cancelled'));
      wsService.off('table_status_changed', handleTableStatusChanged);
    };
  }, [wsService, isWebSocketMode, handleReservationCreated, handleReservationUpdated, handleReservationStatusChanged, handleTableStatusChanged]);

  // Polling fallback when WebSocket is not available
  useEffect(() => {
    if (!enabled || isWebSocketMode) {
      // Stop polling if WebSocket is active
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Start polling
    fetchData(); // Initial fetch
    intervalRef.current = setInterval(fetchData, pollingInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled, isWebSocketMode, pollingInterval, fetchData]);

  // Refetch when query changes
  useEffect(() => {
    const queryChanged = JSON.stringify(lastQueryRef.current) !== JSON.stringify(query);
    if (queryChanged) {
      lastQueryRef.current = query;
      if (!isWebSocketMode) {
        fetchData();
      }
    }
  }, [query, isWebSocketMode, fetchData]);

  // Initial data load
  useEffect(() => {
    if (enabled && accessToken && !isWebSocketMode) {
      fetchData();
    }
  }, [enabled, accessToken, isWebSocketMode, fetchData]);

  return {
    data,
    loading,
    error,
    isConnected,
    connectionMode,
    refetch: fetchData,
  };
};

  const fetchData = useCallback(async () => {
    if (!accessToken || !enabled) return;

    try {
      setError(null);
      const result = await getReservationList(query, accessToken);
      setData(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch reservations';
      setError(errorMessage);
      console.error('Reservation list fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [query, accessToken, enabled]);

  // Remove old WebSocket code - replaced with new WebSocket service
    if (!enabled || !accessToken) return;

    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3007';
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return; // Already connected
    }

    wsRef.current = new WebSocket(`${wsUrl}/dashboard?token=${accessToken}`);

    wsRef.current.onopen = () => {
      setIsConnected(true);
      setError(null);
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      console.log('WebSocket connected for reservations');
    };

    wsRef.current.onmessage = (event) => {
      try {
        const update = JSON.parse(event.data);
        console.log('Reservation WebSocket update:', update);

        // Handle reservation updates
        if (update.type === 'reservation_created' ||
            update.type === 'reservation_updated' ||
            update.type === 'reservation_cancelled' ||
            update.type === 'reservation_seated') {
          // Refresh the reservation list
          fetchData();

          // Notify about recently updated reservation
          const action = update.type.split('_')[1]; // created, updated, cancelled, seated
          if (update.payload?.reservationId && onReservationUpdate) {
            onReservationUpdate(update.payload.reservationId, action);
          }

          // Show toast notification
          const actionText = action === 'seated' ? 'marked as seated' : action;
          toast(`Reservation ${actionText}`, {
            description: `${update.payload.guestName || 'Guest'} - Party of ${update.payload.partySize || update.payload.partySize}`,
          });
        }

        // Handle table status updates
        if (update.type === 'table_status_changed') {
          // Refresh the reservation list (which includes floor map data)
          fetchData();

          // Show toast notification for table status changes
          toast(`Table status changed`, {
            description: `Table ${update.payload.tableId} is now ${update.payload.newStatus}`,
          });
        }
      } catch (err) {
        console.error('WebSocket message parse error:', err);
      }
    };

    wsRef.current.onclose = () => {
      setIsConnected(false);
      console.log('WebSocket disconnected for reservations');
      toast('Real-time updates disconnected', {
        description: 'Attempting to reconnect...',
      });
      // Attempt to reconnect after 5 seconds
      reconnectTimeoutRef.current = setTimeout(connectWebSocket, 5000);
    };

    wsRef.current.onerror = (error) => {
      console.error('WebSocket error:', error);
      setError('Real-time connection failed');
      setIsConnected(false);
      if (wsRef.current) {
        wsRef.current.close(); // Force close to trigger onclose and reconnect logic
      }
    };
  }, [accessToken, enabled, fetchData]);

  const refetch = useCallback(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!enabled) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      return;
    }

    // Initial fetch
    fetchData();

    // Set up polling as a fallback or initial data load
    intervalRef.current = setInterval(fetchData, pollingInterval);

    // Attempt WebSocket connection
    connectWebSocket();

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, [fetchData, connectWebSocket, pollingInterval, enabled]);

  return {
    data,
    loading,
    error,
    isConnected,
    connectionMode,
    refetch: fetchData,
  };
}
