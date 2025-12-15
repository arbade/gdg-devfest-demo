import { renderHook, act, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';

// Mock the WebSocket service
const mockWebSocketService = {
  connect: jest.fn(),
  disconnect: jest.fn(),
  on: jest.fn(),
  off: jest.fn(),
  getConnectionStatus: jest.fn(),
  isWebSocketAvailable: jest.fn(),
  ping: jest.fn(),
};

jest.mock('../../lib/websocket', () => ({
  getWebSocketService: jest.fn(() => mockWebSocketService),
}));

// Mock useAuth
const mockUseAuth = jest.fn();

jest.mock('../../lib/auth/auth-context', () => ({
  useAuth: mockUseAuth,
}));

import { useWebSocket } from '../useWebSocket';

describe('useWebSocket', () => {
  const mockUser = {
    restaurantIds: ['rest-1', 'rest-2'],
  };
  const mockToken = 'mock-jwt-token';

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseAuth.mockReturnValue({
      accessToken: mockToken,
      user: mockUser,
    });

    mockWebSocketService.getConnectionStatus.mockReturnValue({
      isConnected: false,
      isConnecting: false,
      connectionAttempts: 0,
    });

    mockWebSocketService.isWebSocketAvailable.mockReturnValue(true);
  });

  describe('initialization', () => {
    it('should return WebSocket service and connection status', () => {
      const { result } = renderHook(() => useWebSocket());

      expect(result.current.service).toBe(mockWebSocketService);
      expect(result.current.connectionStatus).toEqual(expect.objectContaining({
        isConnected: false,
        isConnecting: false,
        connectionAttempts: 0,
      }));
      expect(result.current.isSupported).toBe(true);
    });

    it('should auto-connect when enabled and tokens are available', async () => {
      mockWebSocketService.connect.mockResolvedValue(undefined);

      renderHook(() => useWebSocket({ enabled: true }));

      await waitFor(() => {
        expect(mockWebSocketService.connect).toHaveBeenCalledWith(mockToken, mockUser.restaurantIds);
      });
    });

    it('should not auto-connect when disabled', () => {
      renderHook(() => useWebSocket({ enabled: false }));

      expect(mockWebSocketService.connect).not.toHaveBeenCalled();
    });

    it('should not auto-connect without access token', () => {
      mockUseAuth.mockReturnValue({
        accessToken: null,
        user: mockUser,
      });

      renderHook(() => useWebSocket({ enabled: true }));

      expect(mockWebSocketService.connect).not.toHaveBeenCalled();
    });

    it('should not auto-connect without restaurant IDs', () => {
      mockUseAuth.mockReturnValue({
        accessToken: mockToken,
        user: { restaurantIds: [] },
      });

      renderHook(() => useWebSocket({ enabled: true }));

      expect(mockWebSocketService.connect).not.toHaveBeenCalled();
    });
  });

  describe('connection management', () => {
    it('should call connect method', async () => {
      mockWebSocketService.connect.mockResolvedValue(undefined);

      const { result } = renderHook(() => useWebSocket());

      await act(async () => {
        await result.current.connect();
      });

      expect(mockWebSocketService.connect).toHaveBeenCalledWith(mockToken, mockUser.restaurantIds);
    });

    it('should call disconnect method', () => {
      const { result } = renderHook(() => useWebSocket());

      act(() => {
        result.current.disconnect();
      });

      expect(mockWebSocketService.disconnect).toHaveBeenCalled();
    });

    it('should expose event handler methods', () => {
      const { result } = renderHook(() => useWebSocket());
      const handler = jest.fn();

      act(() => {
        result.current.on('test_event', handler);
        result.current.off('test_event', handler);
      });

      expect(mockWebSocketService.on).toHaveBeenCalledWith('test_event', handler);
      expect(mockWebSocketService.off).toHaveBeenCalledWith('test_event', handler);
    });

    it('should call ping method', async () => {
      mockWebSocketService.ping.mockResolvedValue(true);

      const { result } = renderHook(() => useWebSocket());

      const pingResult = await result.current.ping();

      expect(mockWebSocketService.ping).toHaveBeenCalled();
      expect(pingResult).toBe(true);
    });
  });

  describe('connection status monitoring', () => {
    it('should update connection status periodically', async () => {
      jest.useFakeTimers();

      mockWebSocketService.getConnectionStatus.mockReturnValue({
        isConnected: true,
        isConnecting: false,
        connectionAttempts: 1,
      });

      const { result } = renderHook(() => useWebSocket());

      // Initial status
      expect(result.current.connectionStatus.isConnected).toBe(false);

      // Advance timers to trigger status check
      act(() => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => {
        expect(result.current.connectionStatus.isConnected).toBe(true);
      });

      jest.useRealTimers();
    });

    it('should call onConnectionChange callback when status changes', () => {
      const onConnectionChange = jest.fn();

      mockWebSocketService.getConnectionStatus.mockReturnValue({
        isConnected: true,
        isConnecting: false,
        connectionAttempts: 1,
      });

      renderHook(() => useWebSocket({
        onConnectionChange,
        enabled: false, // Disable auto-connect for this test
      }));

      expect(onConnectionChange).toHaveBeenCalledWith(
        expect.objectContaining({
          isConnected: true,
          connectionAttempts: 1,
        })
      );
    });
  });

  describe('callbacks', () => {
    it('should call onConnected when connection is established', () => {
      const onConnected = jest.fn();
      const onDisconnected = jest.fn();

      mockWebSocketService.getConnectionStatus.mockReturnValue({
        isConnected: true,
        isConnecting: false,
        connectionAttempts: 1,
        lastConnected: new Date(),
      });

      renderHook(() => useWebSocket({
        onConnected,
        onDisconnected,
        enabled: false,
      }));

      expect(onConnected).toHaveBeenCalled();
      expect(onDisconnected).not.toHaveBeenCalled();
    });

    it('should call onDisconnected when connection is lost', () => {
      const onConnected = jest.fn();
      const onDisconnected = jest.fn();

      // First render with connected status
      mockWebSocketService.getConnectionStatus.mockReturnValueOnce({
        isConnected: true,
        isConnecting: false,
        connectionAttempts: 1,
        lastConnected: new Date(),
      });

      const { rerender } = renderHook(() => useWebSocket({
        onConnected,
        onDisconnected,
        enabled: false,
      }));

      // Second render with disconnected status
      mockWebSocketService.getConnectionStatus.mockReturnValue({
        isConnected: false,
        isConnecting: false,
        connectionAttempts: 1,
        lastDisconnected: new Date(),
      });

      rerender();

      expect(onDisconnected).toHaveBeenCalled();
    });
  });

  describe('cleanup', () => {
    it('should disconnect on unmount when autoReconnect is false', () => {
      const { unmount } = renderHook(() => useWebSocket({
        autoReconnect: false,
        enabled: false,
      }));

      unmount();

      expect(mockWebSocketService.disconnect).toHaveBeenCalled();
    });

    it('should not disconnect on unmount when autoReconnect is true', () => {
      const { unmount } = renderHook(() => useWebSocket({
        autoReconnect: true,
        enabled: false,
      }));

      unmount();

      expect(mockWebSocketService.disconnect).not.toHaveBeenCalled();
    });

    it('should disconnect when access token becomes invalid', () => {
      const { rerender } = renderHook(() => useWebSocket({ enabled: false }));

      // Change auth state to invalid
      mockUseAuth.mockReturnValue({
        accessToken: null,
        user: mockUser,
      });

      rerender();

      expect(mockWebSocketService.disconnect).toHaveBeenCalled();
    });
  });
});
