/**
 * User Favorites type definitions
 * @module @repo/shared-types/favorite
 */

import { BaseEntity, UUID } from './common';
import { RestaurantSummary } from './restaurant';

/**
 * User favorite entity (API-safe version)
 */
export interface UserFavorite extends BaseEntity {
  /** User ID who favorited */
  userId: UUID;
  /** Restaurant ID that was favorited */
  restaurantId: UUID;
}

/**
 * User favorite with restaurant details for list display
 */
export interface UserFavoriteWithRestaurant extends UserFavorite {
  /** Restaurant summary for display */
  restaurant: RestaurantSummary;
}

/**
 * Response from adding a favorite
 */
export interface AddFavoriteResponse {
  /** The created favorite record */
  favorite: UserFavorite;
  /** Success message */
  message: string;
}

/**
 * Response from listing favorites
 */
export interface ListFavoritesResponse {
  /** List of favorites with restaurant details */
  favorites: UserFavoriteWithRestaurant[];
  /** Total count for pagination */
  total: number;
  /** Current page */
  page: number;
  /** Items per page */
  limit: number;
}

/**
 * Pagination parameters for favorites list
 */
export interface FavoritesPaginationDto {
  /** Page number (1-indexed) */
  page?: number;
  /** Items per page */
  limit?: number;
}
