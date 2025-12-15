import { renderHook, act } from '@testing-library/react';
import { useRealtimeReservations } from '@/hooks/useRealtimeReservations';

// Mock WebSocket
class MockWebSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: any) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: ((error: any) => void) | null = null;
  readyState = 0; // CONNECTING

  constructor() {
    // Simulate connection
    setTimeout(() => {
      this.readyState = 1; // OPEN
      if (this.onopen) this.onopen();
    }, 10);
  }

  send() {}
  close() {
    this.readyState = 3; // CLOSED
    if (this.onclose) this.onclose();
  }
}

// Mock the WebSocket constructor
global.WebSocket = MockWebSocket as any;

describe('WebSocket Reservation Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should handle reservation updates via WebSocket', async () => {
    const mockOnReservationUpdate = jest.fn();
    const query = { date: '2024-12-15' };

    const { result } = renderHook(() =>
      useRealtimeReservations({
        query,
        accessToken: 'mock-token',
        onReservationUpdate: mockOnReservationUpdate,
        enabled: true,
      })
    );

    // Wait for WebSocket connection
    await new Promise(resolve => setTimeout(resolve, 50));

    // Simulate WebSocket message
    const mockWS = (global.WebSocket as any).mock.instances[0];
    const mockMessage = {
      type: 'reservation_updated',
      payload: {
        id: 'res-123',
        guestName: 'John Doe',
        partySize: 4,
      },
    };

    act(() => {
      if (mockWS.onmessage) {
        mockWS.onmessage({ data: JSON.stringify(mockMessage) });
      }
    });

    // Verify callback was called
    expect(mockOnReservationUpdate).toHaveBeenCalledWith('res-123', 'updated');

    // Verify connection status
    expect(result.current.isConnected).toBe(true);
  });

  test('should handle WebSocket connection errors', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    const { result } = renderHook(() =>
      useRealtimeReservations({
        query: { date: '2024-12-15' },
        accessToken: 'mock-token',
        enabled: true,
      })
    );

    // Wait for connection attempt
    await new Promise(resolve => setTimeout(resolve, 50));

    // Simulate WebSocket error
    const mockWS = (global.WebSocket as any).mock.instances[0];

    act(() => {
      if (mockWS.onerror) {
        mockWS.onerror(new Error('Connection failed'));
      }
    });

    // Verify error state
    expect(result.current.error).toContain('Real-time connection failed');

    consoleSpy.mockRestore();
  });

  test('should handle WebSocket reconnection', async () => {
    const { result } = renderHook(() =>
      useRealtimeReservations({
        query: { date: '2024-12-15' },
        accessToken: 'mock-token',
        enabled: true,
      })
    );

    // Wait for initial connection
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(result.current.isConnected).toBe(true);

    // Simulate disconnection
    const mockWS = (global.WebSocket as any).mock.instances[0];
    act(() => {
      if (mockWS.onclose) {
        mockWS.onclose();
      }
    });

    // Should attempt reconnection
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(global.WebSocket).toHaveBeenCalledTimes(2); // Initial + reconnection
  });
});
