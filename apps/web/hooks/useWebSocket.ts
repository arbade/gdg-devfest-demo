/**
 * React hook for WebSocket connection management
 * Story 7.12: Real-time WebSocket Updates
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { getWebSocketService, WebSocketService, WebSocketConnectionStatus, WebSocketEventHandler } from '@/lib/websocket';
import { useAuth } from '@/lib/auth/auth-context';

export interface UseWebSocketOptions {
  /** Whether to enable WebSocket connection */
  enabled?: boolean;
  /** Callback when connection status changes */
  onConnectionChange?: (status: WebSocketConnectionStatus) => void;
  /** Callback when connection is established */
  onConnected?: () => void;
  /** Callback when connection is lost */
  onDisconnected?: () => void;
  /** Auto-reconnect on connection loss */
  autoReconnect?: boolean;
}

export interface UseWebSocketReturn {
  /** WebSocket service instance */
  service: WebSocketService;
  /** Current connection status */
  connectionStatus: WebSocketConnectionStatus;
  /** Whether WebSocket is supported */
  isSupported: boolean;
  /** Connect to WebSocket server */
  connect: () => Promise<void>;
  /** Disconnect from WebSocket server */
  disconnect: () => void;
  /** Register event handler */
  on: (event: string, handler: WebSocketEventHandler) => void;
  /** Unregister event handler */
  off: (event: string, handler: WebSocketEventHandler) => void;
  /** Send ping to test connection */
  ping: () => Promise<boolean>;
}

/**
 * Hook for managing WebSocket connections with authentication
 */
export function useWebSocket(options: UseWebSocketOptions = {}): UseWebSocketReturn {
  const {
    enabled = true,
    onConnectionChange,
    onConnected,
    onDisconnected,
    autoReconnect = true,
  } = options;

  const { accessToken, user } = useAuth();
  const [connectionStatus, setConnectionStatus] = useState<WebSocketConnectionStatus>({
    isConnected: false,
    isConnecting: false,
    connectionAttempts: 0,
  });

  const serviceRef = useRef<WebSocketService>(getWebSocketService());
  const connectionAttemptedRef = useRef(false);

  // Update connection status and notify callbacks
  const updateConnectionStatus = useCallback((status: WebSocketConnectionStatus) => {
    setConnectionStatus(status);
    onConnectionChange?.(status);

    if (status.isConnected && !connectionStatus.isConnected) {
      onConnected?.();
    } else if (!status.isConnected && connectionStatus.isConnected) {
      onDisconnected?.();
    }
  }, [connectionStatus.isConnected, onConnectionChange, onConnected, onDisconnected]);

  // Connect to WebSocket server
  const connect = useCallback(async (): Promise<void> => {
    if (!enabled || !accessToken || !user?.restaurantIds?.length) {
      return;
    }

    try {
      updateConnectionStatus({
        ...connectionStatus,
        isConnecting: true,
      });

      await serviceRef.current.connect(accessToken, user.restaurantIds);

      const status = serviceRef.current.getConnectionStatus();
      updateConnectionStatus(status);
    } catch (error) {
      console.error('WebSocket connection failed:', error);
      updateConnectionStatus({
        ...connectionStatus,
        isConnected: false,
        isConnecting: false,
      });
      throw error;
    }
  }, [enabled, accessToken, user?.restaurantIds, connectionStatus, updateConnectionStatus]);

  // Disconnect from WebSocket server
  const disconnect = useCallback(() => {
    serviceRef.current.disconnect();
    updateConnectionStatus({
      isConnected: false,
      isConnecting: false,
      connectionAttempts: 0,
    });
  }, [updateConnectionStatus]);

  // Auto-connect when dependencies are ready
  useEffect(() => {
    if (enabled && accessToken && user?.restaurantIds?.length && !connectionAttemptedRef.current) {
      connectionAttemptedRef.current = true;
      connect().catch((error) => {
        console.warn('Initial WebSocket connection failed, will retry:', error);
      });
    }
  }, [enabled, accessToken, user?.restaurantIds, connect]);

  // Monitor connection status
  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(() => {
      const status = serviceRef.current.getConnectionStatus();
      if (
        status.isConnected !== connectionStatus.isConnected ||
        status.isConnecting !== connectionStatus.isConnecting ||
        status.connectionAttempts !== connectionStatus.connectionAttempts
      ) {
        updateConnectionStatus(status);
      }
    }, 1000); // Check every second

    return () => clearInterval(interval);
  }, [enabled, connectionStatus, updateConnectionStatus]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (!autoReconnect) {
        disconnect();
      }
    };
  }, [autoReconnect, disconnect]);

  // Disconnect when token becomes invalid
  useEffect(() => {
    if (!accessToken && connectionStatus.isConnected) {
      disconnect();
      connectionAttemptedRef.current = false;
    }
  }, [accessToken, connectionStatus.isConnected, disconnect]);

  return {
    service: serviceRef.current,
    connectionStatus,
    isSupported: serviceRef.current.isWebSocketAvailable(),
    connect,
    disconnect,
    on: serviceRef.current.on.bind(serviceRef.current),
    off: serviceRef.current.off.bind(serviceRef.current),
    ping: serviceRef.current.ping.bind(serviceRef.current),
  };
}
