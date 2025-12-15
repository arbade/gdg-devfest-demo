'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth/auth-context';
import {
  getFavorites,
  addFavorite,
  removeFavorite,
  type UserFavorite,
  type PaginatedFavoritesResponse,
} from '@/lib/api/favorites';

/**
 * Return type for useFavorites hook
 */
export interface UseFavoritesReturn {
  /** List of user favorites */
  favorites: UserFavorite[];
  /** Total count of favorites */
  total: number;
  /** Whether favorites are loading */
  isLoading: boolean;
  /** Whether an operation is in progress */
  isOperating: boolean;
  /** Error message if operation failed */
  error: string | null;
  /** Check if a restaurant is favorited (O(1) lookup) */
  isFavorite: (restaurantId: string) => boolean;
  /** Toggle favorite status for a restaurant */
  toggleFavorite: (restaurantId: string) => Promise<boolean>;
  /** Add a restaurant to favorites */
  addToFavorites: (restaurantId: string) => Promise<boolean>;
  /** Remove a restaurant from favorites */
  removeFromFavorites: (restaurantId: string) => Promise<boolean>;
  /** Refresh favorites list */
  refresh: () => Promise<void>;
  /** Load more favorites (pagination) */
  loadMore: () => Promise<void>;
  /** Whether there are more favorites to load */
  hasMore: boolean;
}

/**
 * Hook for managing user favorites (Story 3.8)
 *
 * Features:
 * - Automatic loading of favorites on mount when authenticated
 * - Optimistic UI updates with rollback on error
 * - O(1) favorite lookup via Set
 * - Pagination support
 * - Error handling with user-friendly messages
 *
 * @returns Favorites state and operations
 */
export function useFavorites(): UseFavoritesReturn {
  const { accessToken, isAuthenticated } = useAuth();

  const [favorites, setFavorites] = useState<UserFavorite[]>([]);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isOperating, setIsOperating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Track previous auth state to detect login/logout (Task 4.4, 4.5)
  const prevAuthRef = useRef<boolean>(false);
  const hasInitializedRef = useRef<boolean>(false);

  // O(1) lookup using Set
  const favoriteIds = useMemo(
    () => new Set(favorites.map((f) => f.restaurantId)),
    [favorites]
  );

  /**
   * Check if a restaurant is favorited (O(1))
   */
  const isFavorite = useCallback(
    (restaurantId: string): boolean => favoriteIds.has(restaurantId),
    [favoriteIds]
  );

  /**
   * Load favorites from API
   */
  const loadFavorites = useCallback(
    async (page = 1, append = false): Promise<void> => {
      if (!isAuthenticated || !accessToken) {
        setFavorites([]);
        setTotal(0);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response: PaginatedFavoritesResponse = await getFavorites(
          accessToken,
          page,
          20
        );

        if (append) {
          setFavorites((prev) => [...prev, ...response.data]);
        } else {
          setFavorites(response.data);
        }

        setTotal(response.meta.total);
        setCurrentPage(page);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to load favorites';
        setError(message);
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, accessToken]
  );

  /**
   * Refresh favorites list (reload from page 1)
   */
  const refresh = useCallback(async (): Promise<void> => {
    await loadFavorites(1, false);
  }, [loadFavorites]);

  /**
   * Load more favorites (next page)
   */
  const loadMore = useCallback(async (): Promise<void> => {
    if (isLoading) return;
    await loadFavorites(currentPage + 1, true);
  }, [isLoading, currentPage, loadFavorites]);

  /**
   * Whether there are more favorites to load
   */
  const hasMore = favorites.length < total;

  /**
   * Auto-sync favorites on login, clear on logout (Task 4.4, 4.5)
   */
  useEffect(() => {
    const wasAuthenticated = prevAuthRef.current;
    const nowAuthenticated = isAuthenticated && !!accessToken;

    // Detect login: was not authenticated, now is
    if (!wasAuthenticated && nowAuthenticated && !hasInitializedRef.current) {
      hasInitializedRef.current = true;
      loadFavorites(1, false);
    }

    // Detect logout: was authenticated, now is not
    if (wasAuthenticated && !nowAuthenticated) {
      setFavorites([]);
      setTotal(0);
      setCurrentPage(1);
      setError(null);
      hasInitializedRef.current = false;
    }

    prevAuthRef.current = nowAuthenticated;
  }, [isAuthenticated, accessToken, loadFavorites]);

  /**
   * Add a restaurant to favorites with optimistic update
   */
  const addToFavorites = useCallback(
    async (restaurantId: string): Promise<boolean> => {
      if (!isAuthenticated || !accessToken) {
        setError('Please log in to add favorites');
        toast.error('Please log in to add favorites');
        return false;
      }

      // Optimistic update
      const optimisticFavorite: UserFavorite = {
        id: `temp-${Date.now()}`,
        userId: '',
        restaurantId,
        createdAt: new Date().toISOString(),
        restaurant: {
          id: restaurantId,
          name: '',
          slug: '',
          cuisine: [],
          priceRange: 0,
          rating: 0,
          reviewCount: 0,
          photos: [],
          address: {},
        },
      };

      setFavorites((prev) => [optimisticFavorite, ...prev]);
      setTotal((prev) => prev + 1);
      setIsOperating(true);
      setError(null);

      try {
        const newFavorite = await addFavorite(accessToken, restaurantId);

        // Replace optimistic entry with real data
        setFavorites((prev) =>
          prev.map((f) =>
            f.restaurantId === restaurantId ? newFavorite : f
          )
        );

        // Success toast (AC1)
        toast.success('Added to favorites', {
          description: 'Restaurant saved to your favorites.',
        });

        return true;
      } catch (err) {
        // Rollback on error
        setFavorites((prev) =>
          prev.filter((f) => f.restaurantId !== restaurantId)
        );
        setTotal((prev) => prev - 1);

        const message =
          err instanceof Error ? err.message : 'Failed to add to favorites';
        setError(message);
        toast.error('Failed to add to favorites', {
          description: message,
        });
        return false;
      } finally {
        setIsOperating(false);
      }
    },
    [isAuthenticated, accessToken]
  );

  /**
   * Remove a restaurant from favorites with optimistic update
   */
  const removeFromFavorites = useCallback(
    async (restaurantId: string): Promise<boolean> => {
      if (!isAuthenticated || !accessToken) {
        setError('Please log in to manage favorites');
        toast.error('Please log in to manage favorites');
        return false;
      }

      // Store for rollback
      const previousFavorites = favorites;
      const previousTotal = total;

      // Optimistic update
      setFavorites((prev) =>
        prev.filter((f) => f.restaurantId !== restaurantId)
      );
      setTotal((prev) => prev - 1);
      setIsOperating(true);
      setError(null);

      try {
        await removeFavorite(accessToken, restaurantId);

        // Success toast (AC2)
        toast.success('Removed from favorites', {
          description: 'Restaurant removed from your favorites.',
        });

        return true;
      } catch (err) {
        // Rollback on error
        setFavorites(previousFavorites);
        setTotal(previousTotal);

        const message =
          err instanceof Error
            ? err.message
            : 'Failed to remove from favorites';
        setError(message);
        toast.error('Failed to remove from favorites', {
          description: message,
        });
        return false;
      } finally {
        setIsOperating(false);
      }
    },
    [isAuthenticated, accessToken, favorites, total]
  );

  /**
   * Toggle favorite status for a restaurant
   */
  const toggleFavorite = useCallback(
    async (restaurantId: string): Promise<boolean> => {
      if (isFavorite(restaurantId)) {
        return removeFromFavorites(restaurantId);
      } else {
        return addToFavorites(restaurantId);
      }
    },
    [isFavorite, addToFavorites, removeFromFavorites]
  );

  return {
    favorites,
    total,
    isLoading,
    isOperating,
    error,
    isFavorite,
    toggleFavorite,
    addToFavorites,
    removeFromFavorites,
    refresh,
    loadMore,
    hasMore,
  };
}
