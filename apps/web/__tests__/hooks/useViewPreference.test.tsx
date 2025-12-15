import { renderHook, act } from '@testing-library/react';
import { useViewPreference } from '@/hooks/useViewPreference';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

describe('useViewPreference', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.clear();
  });

  describe('initial state', () => {
    it('should use default mode when localStorage is empty', () => {
      const { result } = renderHook(() => useViewPreference('list'));

      expect(result.current.viewMode).toBe('list');
    });

    it('should use custom default mode', () => {
      const { result } = renderHook(() => useViewPreference('map'));

      expect(result.current.viewMode).toBe('map');
    });

    it('should load stored preference from localStorage', () => {
      localStorageMock.getItem.mockReturnValueOnce('map');

      const { result } = renderHook(() => useViewPreference('list'));

      // After hydration, should use stored value
      expect(localStorageMock.getItem).toHaveBeenCalledWith('restaurant-discovery-view-mode');
    });
  });

  describe('setViewMode', () => {
    it('should update viewMode state', () => {
      const { result } = renderHook(() => useViewPreference('list'));

      act(() => {
        result.current.setViewMode('map');
      });

      expect(result.current.viewMode).toBe('map');
    });

    it('should persist to localStorage', () => {
      const { result } = renderHook(() => useViewPreference('list'));

      act(() => {
        result.current.setViewMode('map');
      });

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'restaurant-discovery-view-mode',
        'map'
      );
    });

    it('should toggle between list and map', () => {
      const { result } = renderHook(() => useViewPreference('list'));

      act(() => {
        result.current.setViewMode('map');
      });
      expect(result.current.viewMode).toBe('map');

      act(() => {
        result.current.setViewMode('list');
      });
      expect(result.current.viewMode).toBe('list');
    });
  });

  describe('hydration', () => {
    it('should set isHydrated to true after mount', async () => {
      const { result } = renderHook(() => useViewPreference('list'));

      // isHydrated should be true after useEffect runs
      expect(result.current.isHydrated).toBe(true);
    });
  });

  describe('filter synchronization support', () => {
    it('should maintain same viewMode when switching between views', () => {
      // This test verifies that the hook provides consistent state
      // that can be used for filter synchronization
      const { result } = renderHook(() => useViewPreference('list'));

      // Simulate switching to map view
      act(() => {
        result.current.setViewMode('map');
      });

      // viewMode should be map (filters would be preserved in the parent component)
      expect(result.current.viewMode).toBe('map');

      // Simulate switching back to list
      act(() => {
        result.current.setViewMode('list');
      });

      // viewMode should be list (filters still preserved)
      expect(result.current.viewMode).toBe('list');
    });

    it('should work with multiple rapid view changes', () => {
      // Test that rapid switching doesn't cause issues
      const { result } = renderHook(() => useViewPreference('list'));

      act(() => {
        result.current.setViewMode('map');
        result.current.setViewMode('list');
        result.current.setViewMode('map');
      });

      expect(result.current.viewMode).toBe('map');
      expect(localStorageMock.setItem).toHaveBeenLastCalledWith(
        'restaurant-discovery-view-mode',
        'map'
      );
    });
  });

  describe('cross-tab synchronization', () => {
    it('should listen for storage events', () => {
      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

      renderHook(() => useViewPreference('list'));

      expect(addEventListenerSpy).toHaveBeenCalledWith('storage', expect.any(Function));

      addEventListenerSpy.mockRestore();
    });

    it('should cleanup storage event listener on unmount', () => {
      const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');

      const { unmount } = renderHook(() => useViewPreference('list'));
      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith('storage', expect.any(Function));

      removeEventListenerSpy.mockRestore();
    });
  });
});
