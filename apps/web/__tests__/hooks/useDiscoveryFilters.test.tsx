import { renderHook, act } from '@testing-library/react';
import { useDiscoveryFilters } from '@/hooks/useDiscoveryFilters';

// Mock Next.js navigation
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
  }),
  usePathname: () => '/discover',
  useSearchParams: () => new URLSearchParams(),
}));

describe('useDiscoveryFilters', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Initial State', () => {
    it('returns default filter values', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      expect(result.current.filters).toEqual({
        query: '',
        cuisine: [],
        priceRange: undefined,
        minRating: undefined,
        location: undefined,
        radius: 10,
      });
    });

    it('hasActiveFilters is false initially', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      expect(result.current.hasActiveFilters).toBe(false);
    });
  });

  describe('Filter Setters', () => {
    it('setQuery updates query filter', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setQuery('pizza');
      });

      expect(result.current.filters.query).toBe('pizza');
      expect(result.current.hasActiveFilters).toBe(true);
    });

    it('setCuisine updates cuisine filter', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setCuisine(['Italian', 'Japanese']);
      });

      expect(result.current.filters.cuisine).toEqual(['Italian', 'Japanese']);
      expect(result.current.hasActiveFilters).toBe(true);
    });

    it('setPriceRange updates price filter', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setPriceRange(2);
      });

      expect(result.current.filters.priceRange).toBe(2);
      expect(result.current.hasActiveFilters).toBe(true);
    });

    it('setMinRating updates rating filter', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setMinRating(4);
      });

      expect(result.current.filters.minRating).toBe(4);
      expect(result.current.hasActiveFilters).toBe(true);
    });

    it('setLocation updates location filter', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setLocation({
          coordinates: { lat: 37.7749, lng: -122.4194 },
          displayName: 'San Francisco',
          isCurrentLocation: true,
        });
      });

      expect(result.current.filters.location).toEqual({
        coordinates: { lat: 37.7749, lng: -122.4194 },
        displayName: 'San Francisco',
        isCurrentLocation: true,
      });
    });

    it('setRadius updates radius filter', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setRadius(25);
      });

      expect(result.current.filters.radius).toBe(25);
    });
  });

  describe('Clear Filters', () => {
    it('clearFilters resets non-location filters', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setQuery('test');
        result.current.setCuisine(['Italian']);
        result.current.setPriceRange(3);
        result.current.setLocation({
          coordinates: { lat: 37.7749, lng: -122.4194 },
          displayName: 'SF',
          isCurrentLocation: false,
        });
      });

      act(() => {
        result.current.clearFilters();
      });

      expect(result.current.filters.query).toBe('');
      expect(result.current.filters.cuisine).toEqual([]);
      expect(result.current.filters.priceRange).toBeUndefined();
      // Location should be preserved
      expect(result.current.filters.location?.displayName).toBe('SF');
    });

    it('clearAll resets all filters including location', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setQuery('test');
        result.current.setLocation({
          coordinates: { lat: 37.7749, lng: -122.4194 },
          displayName: 'SF',
          isCurrentLocation: false,
        });
      });

      act(() => {
        result.current.clearAll();
      });

      expect(result.current.filters.query).toBe('');
      expect(result.current.filters.location).toBeUndefined();
    });
  });

  describe('URL Synchronization', () => {
    it('updates URL when filters change', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setQuery('sushi');
      });

      // URL should be updated via router.replace
      expect(mockReplace).toHaveBeenCalled();
    });

    it('includes query param in URL', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setQuery('italian');
      });

      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('q=italian'),
        expect.any(Object)
      );
    });

    it('includes cuisine param in URL', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setCuisine(['Italian', 'Japanese']);
      });

      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('cuisine=Italian%2CJapanese'),
        expect.any(Object)
      );
    });

    it('includes price param in URL', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setPriceRange(3);
      });

      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('price=3'),
        expect.any(Object)
      );
    });

    it('includes rating param in URL', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setMinRating(4);
      });

      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('rating=4'),
        expect.any(Object)
      );
    });

    it('includes location params in URL', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setLocation({
          coordinates: { lat: 37.7749, lng: -122.4194 },
          displayName: 'San Francisco',
          isCurrentLocation: false,
        });
      });

      const lastCall = mockReplace.mock.calls[mockReplace.mock.calls.length - 1][0];
      expect(lastCall).toContain('lat=37.7749');
      expect(lastCall).toContain('lng=-122.4194');
    });

    it('uses scroll: false for URL updates', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setQuery('test');
      });

      expect(mockReplace).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ scroll: false })
      );
    });
  });

  describe('hasActiveFilters', () => {
    it('is true when query is set', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setQuery('test');
      });

      expect(result.current.hasActiveFilters).toBe(true);
    });

    it('is true when cuisine is set', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setCuisine(['Italian']);
      });

      expect(result.current.hasActiveFilters).toBe(true);
    });

    it('is true when priceRange is set', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setPriceRange(2);
      });

      expect(result.current.hasActiveFilters).toBe(true);
    });

    it('is true when minRating is set', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setMinRating(3.5);
      });

      expect(result.current.hasActiveFilters).toBe(true);
    });

    it('is false when only location is set', () => {
      const { result } = renderHook(() => useDiscoveryFilters());

      act(() => {
        result.current.setLocation({
          coordinates: { lat: 37.7749, lng: -122.4194 },
          displayName: 'SF',
          isCurrentLocation: true,
        });
      });

      // Location alone doesn't count as "active filters"
      expect(result.current.hasActiveFilters).toBe(false);
    });
  });
});
