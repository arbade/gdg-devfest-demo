/**
 * Favorites API client functions (Story 3.8)
 * Handles favorites-related API calls
 */

import { ApiError, NetworkError } from './auth';

/**
 * API base URL - reads from environment or defaults to localhost
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * Restaurant summary in favorite response
 */
export interface FavoriteRestaurant {
  id: string;
  name: string;
  slug: string;
  cuisine: string[];
  priceRange: number;
  rating: number;
  reviewCount: number;
  photos: string[];
  address: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
}

/**
 * User favorite entity
 */
export interface UserFavorite {
  id: string;
  userId: string;
  restaurantId: string;
  createdAt: string;
  restaurant: FavoriteRestaurant;
}

/**
 * Paginated favorites response
 */
export interface PaginatedFavoritesResponse {
  data: UserFavorite[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/**
 * Get user's favorite restaurants (AC3)
 *
 * @param accessToken - JWT access token for authorization
 * @param page - Page number (default: 1)
 * @param limit - Items per page (default: 20, max: 50)
 * @returns Promise with paginated favorites
 * @throws ApiError for backend errors
 * @throws NetworkError for connection issues
 */
export async function getFavorites(
  accessToken: string,
  page = 1,
  limit = 20
): Promise<PaginatedFavoritesResponse> {
  try {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });

    const response = await fetch(`${API_BASE}/api/v1/users/me/favorites?${params}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    const data = await response.json();

    if (!response.ok) {
      const errorCode = data.error?.code || 'UNKNOWN_ERROR';
      const errorMessage = data.error?.message || 'Failed to load favorites';
      throw new ApiError(errorCode, errorMessage);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Add restaurant to favorites (AC1)
 *
 * @param accessToken - JWT access token for authorization
 * @param restaurantId - Restaurant UUID to add
 * @returns Promise with created favorite
 * @throws ApiError for backend errors (restaurant not found, etc.)
 * @throws NetworkError for connection issues
 */
export async function addFavorite(
  accessToken: string,
  restaurantId: string
): Promise<UserFavorite> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/users/me/favorites/${restaurantId}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    const data = await response.json();

    if (!response.ok) {
      const errorCode = data.error?.code || 'UNKNOWN_ERROR';
      const errorMessage = data.error?.message || 'Failed to add to favorites';
      throw new ApiError(errorCode, errorMessage);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Remove restaurant from favorites (AC2)
 *
 * @param accessToken - JWT access token for authorization
 * @param restaurantId - Restaurant UUID to remove
 * @throws ApiError for backend errors (favorite not found, etc.)
 * @throws NetworkError for connection issues
 */
export async function removeFavorite(
  accessToken: string,
  restaurantId: string
): Promise<void> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/users/me/favorites/${restaurantId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    if (!response.ok) {
      // Try to get error details if response has body
      let errorCode = 'UNKNOWN_ERROR';
      let errorMessage = 'Failed to remove from favorites';

      try {
        const data = await response.json();
        errorCode = data.error?.code || errorCode;
        errorMessage = data.error?.message || errorMessage;
      } catch {
        // No body in response (204), which is expected
      }

      if (response.status !== 204) {
        throw new ApiError(errorCode, errorMessage);
      }
    }
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Get user-friendly error message for favorite operations
 */
export function getFavoriteErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'RESTAURANT_NOT_FOUND':
        return 'Restaurant not found. It may have been removed.';
      case 'FAVORITE_NOT_FOUND':
        return 'This restaurant is not in your favorites.';
      case 'UNAUTHORIZED':
        return 'Please log in to manage favorites.';
      default:
        return error.message || 'Something went wrong. Please try again.';
    }
  }

  if (error instanceof NetworkError) {
    return 'Unable to connect to the server. Please check your internet connection.';
  }

  return 'Something went wrong. Please try again.';
}
