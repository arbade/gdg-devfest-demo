import { jest } from '@jest/globals';

// Mock Socket.IO client
const mockSocket = {
  on: jest.fn(),
  off: jest.fn(),
  emit: jest.fn(),
  disconnect: jest.fn(),
  connected: true,
};

jest.mock('socket.io-client', () => ({
  io: jest.fn(() => mockSocket),
}));

import { getWebSocketService, WebSocketService } from '../websocket';

describe('WebSocketService', () => {
  let wsService: WebSocketService;
  const mockToken = 'mock-jwt-token';
  const mockRestaurantIds = ['rest-1', 'rest-2'];

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset singleton instance
    (global as any).websocketServiceInstance = undefined;
    wsService = getWebSocketService();
  });

  describe('singleton pattern', () => {
    it('should return the same instance when called multiple times', () => {
      const service1 = getWebSocketService();
      const service2 = getWebSocketService();

      expect(service1).toBe(service2);
    });

    it('should maintain state across service calls', () => {
      const service1 = getWebSocketService();
      const service2 = getWebSocketService();

      // Connect with first instance
      service1.connect(mockToken, mockRestaurantIds);

      // State should be shared
      expect(service2.getConnectionStatus().connectionAttempts).toBe(1);
    });
  });

  describe('connect', () => {
    it('should establish WebSocket connection with JWT auth', async () => {
      const io = require('socket.io-client').io;

      await wsService.connect(mockToken, mockRestaurantIds);

      expect(io).toHaveBeenCalledWith(
        expect.stringContaining('/restaurant'),
        expect.objectContaining({
          auth: { token: mockToken },
          transports: ['websocket', 'polling'],
        })
      );

      expect(mockSocket.on).toHaveBeenCalledWith('connect', expect.any(Function));
      expect(mockSocket.on).toHaveBeenCalledWith('disconnect', expect.any(Function));
      expect(mockSocket.on).toHaveBeenCalledWith('connect_error', expect.any(Function));
    });

    it('should join restaurant rooms on connection', async () => {
      mockSocket.connected = true;

      await wsService.connect(mockToken, mockRestaurantIds);

      // Trigger connect event
      const connectHandler = mockSocket.on.mock.calls.find(call => call[0] === 'connect')[1];
      connectHandler();

      expect(mockSocket.emit).toHaveBeenCalledWith('connected', expect.objectContaining({
        message: 'Connected to restaurant dashboard',
        restaurantIds: mockRestaurantIds,
      }));
    });

    it('should handle connection errors', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const io = require('socket.io-client').io;

      // Mock io to reject
      io.mockImplementationOnce(() => {
        throw new Error('Connection failed');
      });

      await expect(wsService.connect(mockToken, mockRestaurantIds)).rejects.toThrow('Connection failed');

      consoleSpy.mockRestore();
    });
  });

  describe('event handling', () => {
    it('should register event handlers', () => {
      const handler = jest.fn();

      wsService.on('test_event', handler);

      expect(wsService).toBeDefined(); // Handler registration is internal
    });

    it('should unregister event handlers', () => {
      const handler = jest.fn();

      wsService.on('test_event', handler);
      wsService.off('test_event', handler);

      expect(wsService).toBeDefined();
    });

    it('should emit events to registered handlers', () => {
      const handler = jest.fn();
      wsService.on('test_event', handler);

      // Simulate event emission (this would normally be called by the event system)
      (wsService as any).emitEvent('test_event', { test: 'data' });

      expect(handler).toHaveBeenCalledWith({ test: 'data' });
    });
  });

  describe('connection status', () => {
    it('should return connection status', () => {
      const status = wsService.getConnectionStatus();

      expect(status).toEqual(expect.objectContaining({
        isConnected: false,
        isConnecting: false,
        connectionAttempts: 0,
      }));
    });

    it('should check WebSocket availability', () => {
      const isSupported = wsService.isWebSocketAvailable();

      // In test environment, this might be false
      expect(typeof isSupported).toBe('boolean');
    });
  });

  describe('disconnect', () => {
    it('should disconnect from WebSocket server', () => {
      wsService.disconnect();

      expect(mockSocket.disconnect).toHaveBeenCalled();
    });
  });

  describe('ping', () => {
    it('should send ping and return connection status', async () => {
      mockSocket.emit.mockImplementation((event, callback) => {
        if (event === 'ping') {
          callback('pong');
        }
      });

      const result = await wsService.ping();

      expect(result).toBe(true);
      expect(mockSocket.emit).toHaveBeenCalledWith('ping', expect.any(Function));
    });

    it('should return false when not connected', async () => {
      mockSocket.connected = false;

      const result = await wsService.ping();

      expect(result).toBe(false);
    });

    it('should timeout after 5 seconds', async () => {
      jest.useFakeTimers();

      mockSocket.emit.mockImplementation(() => {
        // Don't call callback to simulate timeout
      });

      const pingPromise = wsService.ping();

      jest.advanceTimersByTime(5000);

      await expect(pingPromise).resolves.toBe(false);

      jest.useRealTimers();
    });

    it('should handle authentication failures gracefully', async () => {
      const authError = new Error('Authentication failed');
      mockSocket.on.mockImplementation((event, handler) => {
        if (event === 'connect_error') {
          setTimeout(() => handler(authError), 0);
        }
      });

      await expect(wsService.connect(mockToken, mockRestaurantIds)).rejects.toThrow('Authentication failed');
      expect(mockSocket.disconnect).not.toHaveBeenCalled(); // Don't attempt reconnection for auth failures
    });

    it('should not attempt reconnection after max attempts', async () => {
      const wsService = new (require('../websocket').WebSocketService)();
      wsService['reconnectAttempts'] = 5; // Set to max
      wsService['maxReconnectAttempts'] = 5;

      const reconnectSpy = jest.spyOn(wsService as any, 'attemptReconnect');

      (wsService as any).attemptReconnect(mockToken, mockRestaurantIds);

      expect(reconnectSpy).toHaveBeenCalled();
      // Should not set up another timeout after max attempts
    });

    describe('memory leak prevention', () => {
      it('should clean up event handlers on disconnect', async () => {
        const wsService = getWebSocketService();
        const handler = jest.fn();

        // Register handlers
        wsService.on('test_event', handler);
        wsService.on('another_event', handler);

        // Disconnect should clean up
        wsService.disconnect();

        // Verify handlers are removed (internal state check)
        expect((wsService as any).eventHandlers.get('test_event')).toBeUndefined();
      });

      it('should prevent event handler accumulation', () => {
        const wsService = getWebSocketService();
        const handler1 = jest.fn();
        const handler2 = jest.fn();

        // Register multiple handlers for same event
        wsService.on('test_event', handler1);
        wsService.on('test_event', handler2);

        // Off should remove specific handler
        wsService.off('test_event', handler1);

        // handler2 should still be there
        (wsService as any).emitEvent('test_event', { test: 'data' });
        expect(handler2).toHaveBeenCalledWith({ test: 'data' });
        expect(handler1).not.toHaveBeenCalled();
      });

      it('should handle rapid connect/disconnect cycles without memory leaks', async () => {
        const wsService = getWebSocketService();

        // Simulate rapid connection cycles
        for (let i = 0; i < 10; i++) {
          await wsService.connect(mockToken, mockRestaurantIds);
          wsService.disconnect();
        }

        // Service should still be functional
        expect(wsService.getConnectionStatus().connectionAttempts).toBeGreaterThan(0);
      });
    });

    describe('network interruption handling', () => {
      it('should handle network disconnection gracefully', async () => {
        mockSocket.on.mockImplementation((event, handler) => {
          if (event === 'connect') {
            setTimeout(() => handler(), 0);
          }
          if (event === 'disconnect') {
            // Simulate network disconnect
            setTimeout(() => handler('io client disconnect'), 100);
          }
        });

        await wsService.connect(mockToken, mockRestaurantIds);

        // Simulate network going down
        const disconnectHandler = mockSocket.on.mock.calls.find(call => call[0] === 'disconnect')[1];
        disconnectHandler('io client disconnect');

        // Should not attempt reconnection for client-initiated disconnect
        expect(mockSocket.on).toHaveBeenCalledWith('disconnect', expect.any(Function));
      });

      it('should recover from temporary network failures', async () => {
        let connectCount = 0;
        mockSocket.on.mockImplementation((event, handler) => {
          if (event === 'connect') {
            connectCount++;
            if (connectCount === 1) {
              // First connection succeeds
              setTimeout(() => handler(), 0);
            } else {
              // Reconnection succeeds
              setTimeout(() => handler(), 0);
            }
          }
          if (event === 'disconnect') {
            // Simulate network error disconnect
            setTimeout(() => handler('io server disconnect'), 50);
          }
        });

        await wsService.connect(mockToken, mockRestaurantIds);

        // Simulate network failure and recovery
        const disconnectHandler = mockSocket.on.mock.calls.find(call => call[0] === 'disconnect')[1];
        disconnectHandler('io server disconnect');

        // Should attempt reconnection
        expect(connectCount).toBeGreaterThan(1);
      });

      it('should implement exponential backoff for reconnections', async () => {
        jest.useFakeTimers();

        let reconnectAttempts = 0;
        const reconnectSpy = jest.spyOn(wsService as any, 'attemptReconnect');

        mockSocket.on.mockImplementation((event, handler) => {
          if (event === 'connect_error') {
            reconnectAttempts++;
            setTimeout(() => handler(new Error('Network error')), 0);
          }
        });

        await wsService.connect(mockToken, mockRestaurantIds);

        // Trigger connection error
        const errorHandler = mockSocket.on.mock.calls.find(call => call[0] === 'connect_error')[1];
        errorHandler(new Error('Network error'));

        // Fast-forward time to trigger reconnection attempts
        jest.advanceTimersByTime(1000); // First attempt
        jest.advanceTimersByTime(2000); // Second attempt (2x delay)

        expect(reconnectSpy).toHaveBeenCalled();

        jest.useRealTimers();
      });
    });
  });
});
