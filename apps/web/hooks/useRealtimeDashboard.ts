import { useState, useEffect, useCallback, useRef } from 'react';
import { getDashboardOverview } from '@/lib/api/dashboard';
import { useWebSocket } from '@/hooks/useWebSocket';
import { toast } from 'sonner';

interface DashboardOverview {
  currentCovers: number;
  pendingReservations: number;
  waitlistCount: number;
  nextArrivals: Array<{
    id: string;
    time: string;
    partySize: number;
    customerName: string;
    tableId?: string;
    status: string;
    priority: 'high' | 'medium' | 'low';
    isOverdue: boolean;
  }>;
  keyMetrics: {
    totalReservationsToday: number;
    averagePartySize: number;
    utilizationRate: number;
    noShowRate: number;
  };
  alerts: Array<{
    id: string;
    type: string;
    message: string;
    severity: 'low' | 'medium' | 'high';
  }>;
}

interface UseRealtimeDashboardOptions {
  accessToken?: string;
  pollingInterval?: number;
  enabled?: boolean;
  preferWebSocket?: boolean;
}

export function useRealtimeDashboard({
  accessToken,
  pollingInterval = 30000, // 30 seconds fallback
  enabled = true,
  preferWebSocket = true,
}: UseRealtimeDashboardOptions = {}) {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionMode, setConnectionMode] = useState<'websocket' | 'polling'>('polling');
  const previousAlertsRef = useRef<string[]>([]);

  // Use WebSocket hook
  const { service: wsService, connectionStatus, isSupported: wsSupported } = useWebSocket({
    enabled: enabled && preferWebSocket && !!accessToken,
  });

  // Determine connection mode
  const isWebSocketMode = wsSupported && preferWebSocket && connectionStatus.isConnected;
  const isConnected = isWebSocketMode;

  // Update connection mode
  useEffect(() => {
    setConnectionMode(isWebSocketMode ? 'websocket' : 'polling');
  }, [isWebSocketMode]);

  // WebSocket event handlers for dashboard metrics with error boundaries
  const handleReservationCreated = useCallback((data: any) => {
    try {
      // Refresh dashboard data when reservations change
      fetchData();
    } catch (error) {
      console.error('Error handling reservation_created event in dashboard:', error);
      toast.error('Failed to update dashboard metrics');
    }
  }, [fetchData]);

  const handleReservationStatusChanged = useCallback((data: any) => {
    try {
      // Refresh dashboard data when reservation status changes
      fetchData();
    } catch (error) {
      console.error('Error handling reservation status change event in dashboard:', error);
      toast.error('Failed to update dashboard metrics');
    }
  }, [fetchData]);

  const handleWaitlistChanged = useCallback((data: any) => {
    try {
      // Refresh dashboard data when waitlist changes
      fetchData();
    } catch (error) {
      console.error('Error handling waitlist change event in dashboard:', error);
      toast.error('Failed to update dashboard metrics');
    }
  }, [fetchData]);

  // Register WebSocket event handlers
  useEffect(() => {
    if (!isWebSocketMode) return;

    wsService.on('reservation_created', handleReservationCreated);
    wsService.on('reservation_updated', handleReservationStatusChanged);
    wsService.on('reservation_confirmed', handleReservationStatusChanged);
    wsService.on('reservation_seated', handleReservationStatusChanged);
    wsService.on('reservation_cancelled', handleReservationStatusChanged);
    wsService.on('waitlist_entry_added', handleWaitlistChanged);
    wsService.on('waitlist_entry_updated', handleWaitlistChanged);
    wsService.on('waitlist_entry_removed', handleWaitlistChanged);
    wsService.on('waitlist_entry_seated', handleWaitlistChanged);

    return () => {
      wsService.off('reservation_created', handleReservationCreated);
      wsService.off('reservation_updated', handleReservationStatusChanged);
      wsService.off('reservation_confirmed', handleReservationStatusChanged);
      wsService.off('reservation_seated', handleReservationStatusChanged);
      wsService.off('reservation_cancelled', handleReservationStatusChanged);
      wsService.off('waitlist_entry_added', handleWaitlistChanged);
      wsService.off('waitlist_entry_updated', handleWaitlistChanged);
      wsService.off('waitlist_entry_removed', handleWaitlistChanged);
      wsService.off('waitlist_entry_seated', handleWaitlistChanged);
    };
  }, [wsService, isWebSocketMode, handleReservationCreated, handleReservationStatusChanged, handleWaitlistChanged]);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const fetchData = useCallback(async () => {
    if (!accessToken || !enabled) return;

    try {
      setError(null);
      const overview = await getDashboardOverview(accessToken);

      // Check for new alerts and show notifications
      const currentAlertIds = overview.alerts.map(alert => alert.id);
      const previousAlertIds = previousAlertsRef.current;
      const newAlerts = overview.alerts.filter(alert => !previousAlertIds.includes(alert.id));

      // Show toast notifications for new high-priority alerts
      newAlerts.forEach(alert => {
        if (alert.severity === 'high') {
          toast.error(alert.message);
        }
      });

      previousAlertsRef.current = currentAlertIds;
      setData(overview);
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setLoading(false);
      setIsConnected(false);
    }
  }, [accessToken, enabled]);

  const connectWebSocket = useCallback(() => {
    if (!accessToken || !enabled) return;

    try {
      // Connect to WebSocket service
      const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3007';
      wsRef.current = new WebSocket(`${wsUrl}/dashboard?token=${accessToken}`);

      wsRef.current.onopen = () => {
        setIsConnected(true);
        setError(null);
        console.log('WebSocket connected for real-time dashboard updates');
      };

      wsRef.current.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === 'reservation_updated' || message.type === 'reservation_created' || message.type === 'reservation_cancelled') {
            // Refresh dashboard data when reservations change
            fetchData();
          }

          // Handle real-time alerts
          if (message.payload?.alerts) {
            message.payload.alerts.forEach((alert: any) => {
              if (alert.severity === 'high') {
                toast.error(alert.message);
              }
            });
          }
        } catch (err) {
          console.error('WebSocket message parse error:', err);
        }
      };

      wsRef.current.onclose = (event) => {
        setIsConnected(false);
        console.log('WebSocket disconnected:', event.code, event.reason);

        // Attempt to reconnect after 5 seconds if not a deliberate close
        if (event.code !== 1000) {
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log('Attempting WebSocket reconnection...');
            connectWebSocket();
          }, 5000);
        }
      };

      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        setError('Real-time connection failed');
        setIsConnected(false);
      };
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      setError('Failed to establish real-time connection');
      setIsConnected(false);
    }
  }, [accessToken, enabled, toast, fetchData]);

  useEffect(() => {
    if (!enabled) return;

    // Initial data fetch
    fetchData();

    // Attempt WebSocket connection
    connectWebSocket();

    // Fallback to polling if WebSocket fails
    pollingIntervalRef.current = setInterval(fetchData, pollingInterval);

    return () => {
      // Cleanup
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [fetchData, connectWebSocket, pollingInterval, enabled]);

  const refetch = useCallback(() => {
    fetchData();
  }, [fetchData]);

  return {
    data,
    loading,
    error,
    isConnected,
    connectionMode,
    refetch,
  };
}
