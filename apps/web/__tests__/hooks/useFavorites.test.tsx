import { renderHook, act, waitFor } from '@testing-library/react';
import { useFavorites } from '@/hooks/useFavorites';

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock auth context
const mockUseAuth = jest.fn();
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock favorites API
const mockGetFavorites = jest.fn();
const mockAddFavorite = jest.fn();
const mockRemoveFavorite = jest.fn();

jest.mock('@/lib/api/favorites', () => ({
  getFavorites: (...args: unknown[]) => mockGetFavorites(...args),
  addFavorite: (...args: unknown[]) => mockAddFavorite(...args),
  removeFavorite: (...args: unknown[]) => mockRemoveFavorite(...args),
}));

describe('useFavorites', () => {
  const mockAccessToken = 'test-access-token';
  const mockRestaurantId = '123e4567-e89b-12d3-a456-426614174000';

  const mockFavorite = {
    id: 'fav-1',
    userId: 'user-1',
    restaurantId: mockRestaurantId,
    createdAt: '2025-01-01T00:00:00Z',
    restaurant: {
      id: mockRestaurantId,
      name: 'Test Restaurant',
      slug: 'test-restaurant',
      cuisine: ['Italian'],
      priceRange: 2,
      rating: 4.5,
      reviewCount: 100,
      photos: ['photo.jpg'],
      address: { city: 'San Francisco' },
    },
  };

  const mockPaginatedResponse = {
    data: [mockFavorite],
    meta: {
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      accessToken: mockAccessToken,
    });
    mockGetFavorites.mockResolvedValue(mockPaginatedResponse);
    mockAddFavorite.mockResolvedValue(mockFavorite);
    mockRemoveFavorite.mockResolvedValue(undefined);
  });

  describe('initial state', () => {
    it('should initialize with empty favorites when not authenticated', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        accessToken: null,
      });

      const { result } = renderHook(() => useFavorites());

      expect(result.current.favorites).toEqual([]);
      expect(result.current.total).toBe(0);
      expect(result.current.isLoading).toBe(false);
    });

    it('should auto-load favorites when authenticated (Task 4.4)', async () => {
      const { result } = renderHook(() => useFavorites());

      // Wait for auto-load to complete
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(mockGetFavorites).toHaveBeenCalledWith(mockAccessToken, 1, 20);
      expect(result.current.favorites).toEqual([mockFavorite]);
    });
  });

  describe('isFavorite', () => {
    it('should return false for non-favorited restaurant', async () => {
      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      expect(result.current.isFavorite('non-existent-id')).toBe(false);
    });

    it('should return true for favorited restaurant', async () => {
      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      expect(result.current.isFavorite(mockRestaurantId)).toBe(true);
    });
  });

  describe('refresh', () => {
    it('should fetch favorites from API when authenticated', async () => {
      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      expect(mockGetFavorites).toHaveBeenCalledWith(mockAccessToken, 1, 20);
      expect(result.current.favorites).toEqual([mockFavorite]);
      expect(result.current.total).toBe(1);
    });

    it('should not fetch when not authenticated', async () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        accessToken: null,
      });

      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      expect(mockGetFavorites).not.toHaveBeenCalled();
      expect(result.current.favorites).toEqual([]);
    });

    it('should set error on API failure', async () => {
      mockGetFavorites.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      expect(result.current.error).toBe('Network error');
    });
  });

  describe('addToFavorites', () => {
    it('should add restaurant to favorites with optimistic update', async () => {
      mockGetFavorites.mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });

      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      // Initial state - no favorites
      expect(result.current.favorites).toHaveLength(0);

      await act(async () => {
        await result.current.addToFavorites(mockRestaurantId);
      });

      expect(mockAddFavorite).toHaveBeenCalledWith(mockAccessToken, mockRestaurantId);
      // Optimistic update should have added it
      expect(result.current.isFavorite(mockRestaurantId)).toBe(true);
    });

    it('should rollback on API error', async () => {
      mockGetFavorites.mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
      mockAddFavorite.mockRejectedValue(new Error('API error'));

      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      await act(async () => {
        await result.current.addToFavorites(mockRestaurantId);
      });

      // Should have rolled back
      expect(result.current.isFavorite(mockRestaurantId)).toBe(false);
      expect(result.current.error).toBe('API error');
    });

    it('should return false and set error when not authenticated', async () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        accessToken: null,
      });

      const { result } = renderHook(() => useFavorites());

      let success: boolean;
      await act(async () => {
        success = await result.current.addToFavorites(mockRestaurantId);
      });

      expect(success!).toBe(false);
      expect(result.current.error).toBe('Please log in to add favorites');
    });
  });

  describe('removeFromFavorites', () => {
    it('should remove restaurant from favorites with optimistic update', async () => {
      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      // Initial state - has favorite
      expect(result.current.isFavorite(mockRestaurantId)).toBe(true);

      await act(async () => {
        await result.current.removeFromFavorites(mockRestaurantId);
      });

      expect(mockRemoveFavorite).toHaveBeenCalledWith(mockAccessToken, mockRestaurantId);
      expect(result.current.isFavorite(mockRestaurantId)).toBe(false);
    });

    it('should rollback on API error', async () => {
      mockRemoveFavorite.mockRejectedValue(new Error('API error'));

      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      await act(async () => {
        await result.current.removeFromFavorites(mockRestaurantId);
      });

      // Should have rolled back
      expect(result.current.isFavorite(mockRestaurantId)).toBe(true);
      expect(result.current.error).toBe('API error');
    });
  });

  describe('toggleFavorite', () => {
    it('should add to favorites when not favorited', async () => {
      mockGetFavorites.mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });

      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      await act(async () => {
        await result.current.toggleFavorite(mockRestaurantId);
      });

      expect(mockAddFavorite).toHaveBeenCalled();
      expect(mockRemoveFavorite).not.toHaveBeenCalled();
    });

    it('should remove from favorites when favorited', async () => {
      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      await act(async () => {
        await result.current.toggleFavorite(mockRestaurantId);
      });

      expect(mockRemoveFavorite).toHaveBeenCalled();
      expect(mockAddFavorite).not.toHaveBeenCalled();
    });
  });

  describe('pagination', () => {
    it('should track hasMore correctly', async () => {
      mockGetFavorites.mockResolvedValue({
        data: [mockFavorite],
        meta: { total: 25, page: 1, limit: 20, totalPages: 2 },
      });

      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      expect(result.current.hasMore).toBe(true);
    });

    it('should load more favorites', async () => {
      mockGetFavorites
        .mockResolvedValueOnce({
          data: [mockFavorite],
          meta: { total: 25, page: 1, limit: 20, totalPages: 2 },
        })
        .mockResolvedValueOnce({
          data: [{ ...mockFavorite, id: 'fav-2', restaurantId: 'rest-2' }],
          meta: { total: 25, page: 2, limit: 20, totalPages: 2 },
        });

      const { result } = renderHook(() => useFavorites());

      await act(async () => {
        await result.current.refresh();
      });

      await act(async () => {
        await result.current.loadMore();
      });

      expect(mockGetFavorites).toHaveBeenCalledWith(mockAccessToken, 2, 20);
      expect(result.current.favorites).toHaveLength(2);
    });
  });
});
