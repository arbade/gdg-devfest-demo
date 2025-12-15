import { Injectable, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient, UserFavorite as PrismaUserFavorite } from '@prisma/client';

/**
 * Pagination DTO for favorites list
 */
export interface PaginationDto {
  page?: number;
  limit?: number;
}

/**
 * User favorite with restaurant details
 */
export interface UserFavoriteWithRestaurant {
  id: string;
  userId: string;
  restaurantId: string;
  createdAt: Date;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    cuisine: string[];
    priceRange: number;
    rating: number;
    reviewCount: number;
    photos: string[];
    address: Record<string, unknown>;
  };
}

/**
 * Paginated favorites response
 */
export interface PaginatedFavoritesResponse {
  data: UserFavoriteWithRestaurant[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class FavoritesService implements OnModuleInit, OnModuleDestroy {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  async onModuleInit() {
    await this.prisma.$connect();
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }

  /**
   * Get all favorites for a user with pagination
   * @param userId - User ID
   * @param pagination - Pagination parameters
   * @returns Paginated list of favorites with restaurant details
   */
  async getFavorites(
    userId: string,
    pagination: PaginationDto = {}
  ): Promise<PaginatedFavoritesResponse> {
    const page = Math.max(1, pagination.page || 1);
    const limit = Math.min(50, Math.max(1, pagination.limit || 20));
    const skip = (page - 1) * limit;

    const [favorites, total] = await Promise.all([
      this.prisma.userFavorite.findMany({
        where: { userId },
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              slug: true,
              cuisine: true,
              priceRange: true,
              rating: true,
              reviewCount: true,
              photos: true,
              address: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.userFavorite.count({ where: { userId } }),
    ]);

    return {
      data: favorites.map(this.mapToFavoriteWithRestaurant),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Add a restaurant to user's favorites
   * @param userId - User ID
   * @param restaurantId - Restaurant ID to add
   * @returns Created favorite record
   * @throws NotFoundException if restaurant doesn't exist
   */
  async addFavorite(userId: string, restaurantId: string): Promise<UserFavoriteWithRestaurant> {
    // Validate restaurant exists and is not deleted
    const restaurant = await this.prisma.restaurant.findFirst({
      where: {
        id: restaurantId,
        deletedAt: null,
      },
    });

    if (!restaurant) {
      throw new NotFoundException(`Restaurant with ID ${restaurantId} not found`);
    }

    // Check if already favorited (idempotent operation)
    const existingFavorite = await this.prisma.userFavorite.findUnique({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            slug: true,
            cuisine: true,
            priceRange: true,
            rating: true,
            reviewCount: true,
            photos: true,
            address: true,
          },
        },
      },
    });

    if (existingFavorite) {
      // Return existing favorite (idempotent)
      return this.mapToFavoriteWithRestaurant(existingFavorite);
    }

    // Create new favorite
    const favorite = await this.prisma.userFavorite.create({
      data: {
        userId,
        restaurantId,
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            slug: true,
            cuisine: true,
            priceRange: true,
            rating: true,
            reviewCount: true,
            photos: true,
            address: true,
          },
        },
      },
    });

    return this.mapToFavoriteWithRestaurant(favorite);
  }

  /**
   * Remove a restaurant from user's favorites
   * @param userId - User ID
   * @param restaurantId - Restaurant ID to remove
   * @throws NotFoundException if favorite doesn't exist
   */
  async removeFavorite(userId: string, restaurantId: string): Promise<void> {
    const favorite = await this.prisma.userFavorite.findUnique({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
    });

    if (!favorite) {
      throw new NotFoundException('Favorite not found');
    }

    await this.prisma.userFavorite.delete({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
    });
  }

  /**
   * Check if a restaurant is favorited by user
   * @param userId - User ID
   * @param restaurantId - Restaurant ID
   * @returns True if favorited
   */
  async isFavorited(userId: string, restaurantId: string): Promise<boolean> {
    const favorite = await this.prisma.userFavorite.findUnique({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
    });

    return !!favorite;
  }

  /**
   * Get all favorite restaurant IDs for a user (for quick lookup)
   * @param userId - User ID
   * @returns Array of restaurant IDs
   */
  async getFavoriteIds(userId: string): Promise<string[]> {
    const favorites = await this.prisma.userFavorite.findMany({
      where: { userId },
      select: { restaurantId: true },
    });

    return favorites.map((f) => f.restaurantId);
  }

  private mapToFavoriteWithRestaurant(
    favorite: PrismaUserFavorite & {
      restaurant: {
        id: string;
        name: string;
        slug: string;
        cuisine: string[];
        priceRange: number;
        rating: number;
        reviewCount: number;
        photos: string[];
        address: unknown;
      };
    }
  ): UserFavoriteWithRestaurant {
    return {
      id: favorite.id,
      userId: favorite.userId,
      restaurantId: favorite.restaurantId,
      createdAt: favorite.createdAt,
      restaurant: {
        id: favorite.restaurant.id,
        name: favorite.restaurant.name,
        slug: favorite.restaurant.slug,
        cuisine: favorite.restaurant.cuisine,
        priceRange: favorite.restaurant.priceRange,
        rating: favorite.restaurant.rating,
        reviewCount: favorite.restaurant.reviewCount,
        photos: favorite.restaurant.photos,
        address: favorite.restaurant.address as Record<string, unknown>,
      },
    };
  }
}
