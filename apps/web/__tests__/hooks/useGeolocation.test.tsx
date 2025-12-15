import { renderHook, act } from '@testing-library/react';
import { useGeolocation } from '@/hooks/useGeolocation';

// Mock navigator.geolocation
const mockGeolocation = {
  getCurrentPosition: jest.fn(),
  watchPosition: jest.fn(),
  clearWatch: jest.fn(),
};

describe('useGeolocation', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Set up the mock
    Object.defineProperty(navigator, 'geolocation', {
      value: mockGeolocation,
      configurable: true,
      writable: true,
    });
  });

  describe('initial state', () => {
    it('should have null coordinates initially', () => {
      const { result } = renderHook(() => useGeolocation());

      expect(result.current.coordinates).toBeNull();
    });

    it('should not be loading initially', () => {
      const { result } = renderHook(() => useGeolocation());

      expect(result.current.isLoading).toBe(false);
    });

    it('should have no error initially', () => {
      const { result } = renderHook(() => useGeolocation());

      expect(result.current.error).toBeNull();
    });

    it('should detect geolocation support', () => {
      const { result } = renderHook(() => useGeolocation());

      expect(result.current.isSupported).toBe(true);
    });
  });

  describe('requestLocation', () => {
    it('should set isLoading to true when requesting location', () => {
      const { result } = renderHook(() => useGeolocation());

      act(() => {
        result.current.requestLocation();
      });

      expect(result.current.isLoading).toBe(true);
    });

    it('should call getCurrentPosition', () => {
      const { result } = renderHook(() => useGeolocation());

      act(() => {
        result.current.requestLocation();
      });

      expect(mockGeolocation.getCurrentPosition).toHaveBeenCalled();
    });

    it('should update coordinates on success', () => {
      mockGeolocation.getCurrentPosition.mockImplementation((success) => {
        success({
          coords: {
            latitude: 37.7749,
            longitude: -122.4194,
          },
        });
      });

      const { result } = renderHook(() => useGeolocation());

      act(() => {
        result.current.requestLocation();
      });

      expect(result.current.coordinates).toEqual({
        lat: 37.7749,
        lng: -122.4194,
      });
      expect(result.current.isLoading).toBe(false);
    });

    it('should set error on permission denied', () => {
      mockGeolocation.getCurrentPosition.mockImplementation((_, error) => {
        error({
          code: 1,
          PERMISSION_DENIED: 1,
          message: 'User denied',
        });
      });

      const { result } = renderHook(() => useGeolocation());

      act(() => {
        result.current.requestLocation();
      });

      expect(result.current.error).toBe('Location permission denied');
      expect(result.current.isLoading).toBe(false);
    });

    it('should set error on position unavailable', () => {
      mockGeolocation.getCurrentPosition.mockImplementation((_, error) => {
        error({
          code: 2,
          POSITION_UNAVAILABLE: 2,
          message: 'Position unavailable',
        });
      });

      const { result } = renderHook(() => useGeolocation());

      act(() => {
        result.current.requestLocation();
      });

      expect(result.current.error).toBe('Location unavailable');
    });

    it('should set error on timeout', () => {
      mockGeolocation.getCurrentPosition.mockImplementation((_, error) => {
        error({
          code: 3,
          TIMEOUT: 3,
          message: 'Timeout',
        });
      });

      const { result } = renderHook(() => useGeolocation());

      act(() => {
        result.current.requestLocation();
      });

      expect(result.current.error).toBe('Location request timed out');
    });
  });

  describe('watch mode', () => {
    it('should call watchPosition when watch is true', () => {
      const { result } = renderHook(() => useGeolocation({ watch: true }));

      act(() => {
        result.current.requestLocation();
      });

      expect(mockGeolocation.watchPosition).toHaveBeenCalled();
      expect(mockGeolocation.getCurrentPosition).not.toHaveBeenCalled();
    });
  });

  describe('autoRequest', () => {
    it('should automatically request location when autoRequest is true', () => {
      renderHook(() => useGeolocation({ autoRequest: true }));

      expect(mockGeolocation.getCurrentPosition).toHaveBeenCalled();
    });

    it('should not automatically request when autoRequest is false', () => {
      renderHook(() => useGeolocation({ autoRequest: false }));

      expect(mockGeolocation.getCurrentPosition).not.toHaveBeenCalled();
    });
  });

  describe('clearLocation', () => {
    it('should clear coordinates and error', () => {
      mockGeolocation.getCurrentPosition.mockImplementation((success) => {
        success({
          coords: {
            latitude: 37.7749,
            longitude: -122.4194,
          },
        });
      });

      const { result } = renderHook(() => useGeolocation());

      act(() => {
        result.current.requestLocation();
      });

      expect(result.current.coordinates).not.toBeNull();

      act(() => {
        result.current.clearLocation();
      });

      expect(result.current.coordinates).toBeNull();
      expect(result.current.error).toBeNull();
    });
  });
});
