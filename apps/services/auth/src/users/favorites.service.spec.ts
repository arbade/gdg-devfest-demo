import { NotFoundException } from '@nestjs/common';
import { FavoritesService } from './favorites.service';

// Mock PrismaClient
const mockPrismaClient = {
  $connect: jest.fn(),
  $disconnect: jest.fn(),
  userFavorite: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  restaurant: {
    findFirst: jest.fn(),
  },
};

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => mockPrismaClient),
}));

describe('FavoritesService', () => {
  let service: FavoritesService;

  const mockUserId = '123e4567-e89b-12d3-a456-426614174000';
  const mockRestaurantId = '223e4567-e89b-12d3-a456-426614174001';

  const mockRestaurant = {
    id: mockRestaurantId,
    name: 'Test Restaurant',
    slug: 'test-restaurant',
    cuisine: ['Italian', 'Pizza'],
    priceRange: 2,
    rating: 4.5,
    reviewCount: 100,
    photos: ['photo1.jpg', 'photo2.jpg'],
    address: { city: 'San Francisco', state: 'CA' },
    deletedAt: null,
  };

  const mockFavorite = {
    id: '323e4567-e89b-12d3-a456-426614174002',
    userId: mockUserId,
    restaurantId: mockRestaurantId,
    createdAt: new Date('2025-01-01'),
    restaurant: mockRestaurant,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FavoritesService();
  });

  describe('getFavorites', () => {
    it('should return paginated favorites with restaurant details', async () => {
      mockPrismaClient.userFavorite.findMany.mockResolvedValue([mockFavorite]);
      mockPrismaClient.userFavorite.count.mockResolvedValue(1);

      const result = await service.getFavorites(mockUserId, { page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].restaurantId).toBe(mockRestaurantId);
      expect(result.data[0].restaurant.name).toBe('Test Restaurant');
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(20);
    });

    it('should use default pagination when not provided', async () => {
      mockPrismaClient.userFavorite.findMany.mockResolvedValue([]);
      mockPrismaClient.userFavorite.count.mockResolvedValue(0);

      await service.getFavorites(mockUserId);

      expect(mockPrismaClient.userFavorite.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 20,
        })
      );
    });

    it('should enforce maximum limit of 50', async () => {
      mockPrismaClient.userFavorite.findMany.mockResolvedValue([]);
      mockPrismaClient.userFavorite.count.mockResolvedValue(0);

      await service.getFavorites(mockUserId, { limit: 100 });

      expect(mockPrismaClient.userFavorite.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 50,
        })
      );
    });

    it('should return empty array when user has no favorites', async () => {
      mockPrismaClient.userFavorite.findMany.mockResolvedValue([]);
      mockPrismaClient.userFavorite.count.mockResolvedValue(0);

      const result = await service.getFavorites(mockUserId);

      expect(result.data).toHaveLength(0);
      expect(result.meta.total).toBe(0);
    });
  });

  describe('addFavorite', () => {
    it('should create a new favorite when restaurant exists', async () => {
      mockPrismaClient.restaurant.findFirst.mockResolvedValue(mockRestaurant);
      mockPrismaClient.userFavorite.findUnique.mockResolvedValue(null);
      mockPrismaClient.userFavorite.create.mockResolvedValue(mockFavorite);

      const result = await service.addFavorite(mockUserId, mockRestaurantId);

      expect(result.restaurantId).toBe(mockRestaurantId);
      expect(result.restaurant.name).toBe('Test Restaurant');
      expect(mockPrismaClient.userFavorite.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            userId: mockUserId,
            restaurantId: mockRestaurantId,
          },
        })
      );
    });

    it('should return existing favorite when already favorited (idempotent)', async () => {
      mockPrismaClient.restaurant.findFirst.mockResolvedValue(mockRestaurant);
      mockPrismaClient.userFavorite.findUnique.mockResolvedValue(mockFavorite);

      const result = await service.addFavorite(mockUserId, mockRestaurantId);

      expect(result.restaurantId).toBe(mockRestaurantId);
      expect(mockPrismaClient.userFavorite.create).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when restaurant does not exist', async () => {
      mockPrismaClient.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.addFavorite(mockUserId, mockRestaurantId)).rejects.toThrow(
        NotFoundException
      );
    });

    it('should throw NotFoundException when restaurant is deleted', async () => {
      mockPrismaClient.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.addFavorite(mockUserId, mockRestaurantId)).rejects.toThrow(
        NotFoundException
      );
    });
  });

  describe('removeFavorite', () => {
    it('should delete favorite when it exists', async () => {
      mockPrismaClient.userFavorite.findUnique.mockResolvedValue(mockFavorite);
      mockPrismaClient.userFavorite.delete.mockResolvedValue(mockFavorite);

      await expect(service.removeFavorite(mockUserId, mockRestaurantId)).resolves.not.toThrow();

      expect(mockPrismaClient.userFavorite.delete).toHaveBeenCalledWith({
        where: {
          userId_restaurantId: {
            userId: mockUserId,
            restaurantId: mockRestaurantId,
          },
        },
      });
    });

    it('should throw NotFoundException when favorite does not exist', async () => {
      mockPrismaClient.userFavorite.findUnique.mockResolvedValue(null);

      await expect(service.removeFavorite(mockUserId, mockRestaurantId)).rejects.toThrow(
        NotFoundException
      );
    });
  });

  describe('isFavorited', () => {
    it('should return true when restaurant is favorited', async () => {
      mockPrismaClient.userFavorite.findUnique.mockResolvedValue(mockFavorite);

      const result = await service.isFavorited(mockUserId, mockRestaurantId);

      expect(result).toBe(true);
    });

    it('should return false when restaurant is not favorited', async () => {
      mockPrismaClient.userFavorite.findUnique.mockResolvedValue(null);

      const result = await service.isFavorited(mockUserId, mockRestaurantId);

      expect(result).toBe(false);
    });
  });

  describe('getFavoriteIds', () => {
    it('should return array of restaurant IDs', async () => {
      mockPrismaClient.userFavorite.findMany.mockResolvedValue([
        { restaurantId: 'id1' },
        { restaurantId: 'id2' },
        { restaurantId: 'id3' },
      ]);

      const result = await service.getFavoriteIds(mockUserId);

      expect(result).toEqual(['id1', 'id2', 'id3']);
    });

    it('should return empty array when no favorites', async () => {
      mockPrismaClient.userFavorite.findMany.mockResolvedValue([]);

      const result = await service.getFavoriteIds(mockUserId);

      expect(result).toEqual([]);
    });
  });
});
