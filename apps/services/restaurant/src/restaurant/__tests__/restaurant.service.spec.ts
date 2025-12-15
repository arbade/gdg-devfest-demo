import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';

import { RestaurantService } from '../restaurant.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRestaurantDto } from '../dto/create-restaurant.dto';
import { UpdateRestaurantDto, RestaurantStatusEnum } from '../dto/update-restaurant.dto';
import { RestaurantSortField, SortDirection } from '../dto/restaurant-query.dto';

// Mock data
const mockRestaurant = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'The Golden Fork',
  slug: 'the-golden-fork',
  description: 'A fine dining experience',
  cuisine: ['Italian', 'Mediterranean'],
  priceRange: 3,
  address: {
    street: '123 Main St',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94102',
    country: 'US',
  },
  latitude: 37.7749,
  longitude: -122.4194,
  timezone: 'America/Los_Angeles',
  rating: 4.5,
  reviewCount: 128,
  photos: ['https://example.com/photo1.jpg'],
  settings: {
    minPartySize: 1,
    maxPartySize: 10,
    defaultDuration: 90,
    slotInterval: 15,
    advanceBookingDays: 30,
    cancellationDeadlineHours: 24,
    autoConfirm: true,
    requireCreditCard: false,
  },
  operatingHours: [],
  status: 'active',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

const mockCreateDto: CreateRestaurantDto = {
  name: 'The Golden Fork',
  description: 'A fine dining experience',
  cuisine: ['Italian', 'Mediterranean'],
  priceRange: 3,
  address: {
    street: '123 Main St',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94102',
    country: 'US',
  },
  location: {
    lat: 37.7749,
    lng: -122.4194,
  },
  timezone: 'America/Los_Angeles',
};

describe('RestaurantService', () => {
  let service: RestaurantService;
  let prisma: PrismaService;

  const mockPrismaService = {
    restaurant: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RestaurantService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<RestaurantService>(RestaurantService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a restaurant successfully', async () => {
      mockPrismaService.restaurant.findUnique.mockResolvedValue(null);
      mockPrismaService.restaurant.create.mockResolvedValue(mockRestaurant);

      const result = await service.create(mockCreateDto);

      expect(result).toBeDefined();
      expect(result.name).toBe(mockRestaurant.name);
      expect(result.slug).toBe(mockRestaurant.slug);
      expect(mockPrismaService.restaurant.create).toHaveBeenCalledTimes(1);
    });

    it('should generate unique slug if base slug exists', async () => {
      // First call returns existing restaurant, second returns null
      mockPrismaService.restaurant.findUnique
        .mockResolvedValueOnce({ slug: 'the-golden-fork' })
        .mockResolvedValueOnce(null);
      mockPrismaService.restaurant.create.mockResolvedValue({
        ...mockRestaurant,
        slug: 'the-golden-fork-1',
      });

      const result = await service.create(mockCreateDto);

      expect(result.slug).toBe('the-golden-fork-1');
    });

    it('should use default settings when not provided', async () => {
      mockPrismaService.restaurant.findUnique.mockResolvedValue(null);
      mockPrismaService.restaurant.create.mockResolvedValue(mockRestaurant);

      await service.create(mockCreateDto);

      const createCall = mockPrismaService.restaurant.create.mock.calls[0][0];
      expect(createCall.data.settings).toHaveProperty('minPartySize', 1);
      expect(createCall.data.settings).toHaveProperty('maxPartySize', 10);
    });

    it('should merge custom settings with defaults', async () => {
      mockPrismaService.restaurant.findUnique.mockResolvedValue(null);
      mockPrismaService.restaurant.create.mockResolvedValue(mockRestaurant);

      const dtoWithSettings: CreateRestaurantDto = {
        ...mockCreateDto,
        settings: { maxPartySize: 20 },
      };

      await service.create(dtoWithSettings);

      const createCall = mockPrismaService.restaurant.create.mock.calls[0][0];
      expect(createCall.data.settings).toHaveProperty('maxPartySize', 20);
      expect(createCall.data.settings).toHaveProperty('minPartySize', 1);
    });
  });

  describe('findAll', () => {
    it('should return paginated restaurants', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(1);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(20);
      expect(result.meta.total).toBe(1);
      expect(result.meta.totalPages).toBe(1);
    });

    it('should filter by cuisine', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(1);

      await service.findAll({ cuisine: ['Italian'], page: 1, limit: 20 });

      const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
      expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
    });

    // === Story 3.3: Filter by Cuisine Type Tests ===

    describe('cuisine filter functionality', () => {
      it('should filter by single cuisine using hasSome operator', async () => {
        const italianRestaurant = { ...mockRestaurant, cuisine: ['Italian'] };
        mockPrismaService.restaurant.findMany.mockResolvedValue([italianRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ cuisine: ['Italian'], page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
      });

      it('should filter by multiple cuisines with OR logic (hasSome)', async () => {
        const restaurants = [
          { ...mockRestaurant, id: '1', cuisine: ['Italian'] },
          { ...mockRestaurant, id: '2', cuisine: ['Japanese'] },
        ];
        mockPrismaService.restaurant.findMany.mockResolvedValue(restaurants);
        mockPrismaService.restaurant.count.mockResolvedValue(2);

        await service.findAll({ cuisine: ['Italian', 'Japanese'], page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian', 'Japanese'] });
      });

      it('should return empty results when no restaurants match cuisine', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([]);
        mockPrismaService.restaurant.count.mockResolvedValue(0);

        const result = await service.findAll({ cuisine: ['Klingon'], page: 1, limit: 20 });

        expect(result.data).toEqual([]);
        expect(result.meta.total).toBe(0);
        expect(result.meta.totalPages).toBe(0);
      });

      it('should not apply cuisine filter when cuisine array is empty', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ cuisine: [], page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toBeUndefined();
      });

      it('should not apply cuisine filter when cuisine is undefined', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toBeUndefined();
      });

      it('should combine cuisine filter with status filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          cuisine: ['Italian'],
          status: RestaurantStatusEnum.ACTIVE,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
        expect(findCall.where.status).toBe(RestaurantStatusEnum.ACTIVE);
      });

      it('should combine cuisine filter with location filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          cuisine: ['Italian'],
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
      });

      it('should combine cuisine filter with price range filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          cuisine: ['Italian'],
          priceRange: [2, 3],
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
        expect(findCall.where.priceRange).toEqual({ in: [2, 3] });
      });

      it('should combine cuisine filter with rating filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          cuisine: ['Italian'],
          minRating: 4.0,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
        expect(findCall.where.rating).toEqual({ gte: 4.0 });
      });

      it('should apply pagination correctly with cuisine filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(50);

        const result = await service.findAll({
          cuisine: ['Italian'],
          page: 3,
          limit: 10,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
        expect(findCall.skip).toBe(20); // (page 3 - 1) * limit 10
        expect(findCall.take).toBe(10);
        expect(result.meta.page).toBe(3);
        expect(result.meta.totalPages).toBe(5);
      });

      it('should exclude soft-deleted restaurants from cuisine filter results', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ cuisine: ['Italian'], page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.deletedAt).toBeNull();
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
      });

      it('should apply sorting correctly with cuisine filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          cuisine: ['Italian'],
          sortBy: RestaurantSortField.RATING,
          sortDir: SortDirection.DESC,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
        expect(findCall.orderBy).toHaveProperty('rating', 'desc');
      });

      it('should combine cuisine filter with all other filters (comprehensive test)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          q: 'pasta',
          cuisine: ['Italian', 'Mediterranean'],
          priceRange: [2, 3],
          minRating: 4.0,
          status: RestaurantStatusEnum.ACTIVE,
          sortBy: RestaurantSortField.RATING,
          sortDir: SortDirection.DESC,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR).toBeDefined(); // text search
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian', 'Mediterranean'] });
        expect(findCall.where.priceRange).toEqual({ in: [2, 3] });
        expect(findCall.where.rating).toEqual({ gte: 4.0 });
        expect(findCall.where.status).toBe(RestaurantStatusEnum.ACTIVE);
        expect(findCall.where.deletedAt).toBeNull();
        expect(findCall.orderBy).toHaveProperty('rating', 'desc');
      });

      it('should handle duplicate cuisine values in query (AC4)', async () => {
        // When user sends duplicate cuisines like ['Italian', 'Italian']
        // the hasSome query should still work (Prisma handles deduplication)
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          cuisine: ['Italian', 'Italian', 'Japanese'],
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        // hasSome passes the array as-is; Prisma/PostgreSQL handles duplicates gracefully
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian', 'Italian', 'Japanese'] });
      });

      it('should filter case-sensitively (cuisine values must match exactly as stored)', async () => {
        // AC4: "Case sensitivity: cuisine values should match exactly as stored"
        // 'italian' should NOT match 'Italian' in the database
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          cuisine: ['italian'], // lowercase
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        // The filter should be case-sensitive (no 'mode: insensitive')
        expect(findCall.where.cuisine).toEqual({ hasSome: ['italian'] });
        // Note: This will NOT match 'Italian' in the database - case-sensitive by default
      });
    });

    it('should filter by price range', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(1);

      await service.findAll({ priceRange: [2, 3], page: 1, limit: 20 });

      const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
      expect(findCall.where.priceRange).toEqual({ in: [2, 3] });
    });

    it('should filter by minimum rating', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(1);

      await service.findAll({ minRating: 4, page: 1, limit: 20 });

      const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
      expect(findCall.where.rating).toEqual({ gte: 4 });
    });

    // === Story 3.5: Filter by Rating Tests ===

    describe('rating filter functionality (Story 3.5)', () => {
      // AC2: Explicit tests for documented UI filter options (3+, 3.5+, 4+, 4.5+)
      describe('AC2: documented filter options', () => {
        it('should filter with 3+ option (minRating=3)', async () => {
          mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
          mockPrismaService.restaurant.count.mockResolvedValue(1);

          await service.findAll({ minRating: 3, page: 1, limit: 20 });

          const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
          expect(findCall.where.rating).toEqual({ gte: 3 });
        });

        it('should filter with 3.5+ option (minRating=3.5)', async () => {
          mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
          mockPrismaService.restaurant.count.mockResolvedValue(1);

          await service.findAll({ minRating: 3.5, page: 1, limit: 20 });

          const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
          expect(findCall.where.rating).toEqual({ gte: 3.5 });
        });

        it('should filter with 4+ option (minRating=4)', async () => {
          mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
          mockPrismaService.restaurant.count.mockResolvedValue(1);

          await service.findAll({ minRating: 4, page: 1, limit: 20 });

          const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
          expect(findCall.where.rating).toEqual({ gte: 4 });
        });

        it('should filter with 4.5+ option (minRating=4.5)', async () => {
          mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
          mockPrismaService.restaurant.count.mockResolvedValue(1);

          await service.findAll({ minRating: 4.5, page: 1, limit: 20 });

          const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
          expect(findCall.where.rating).toEqual({ gte: 4.5 });
        });
      });

      it('should apply minRating filter with value 3.5', async () => {
        const highRatedRestaurant = { ...mockRestaurant, rating: 4.2 };
        mockPrismaService.restaurant.findMany.mockResolvedValue([highRatedRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ minRating: 3.5, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 3.5 });
      });

      it('should apply minRating filter with value 4.5 (high-rated only)', async () => {
        const fiveStarRestaurant = { ...mockRestaurant, rating: 5.0 };
        mockPrismaService.restaurant.findMany.mockResolvedValue([fiveStarRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ minRating: 4.5, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 4.5 });
      });

      it('should skip rating filter when minRating is 0 (returns all restaurants)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ minRating: 0, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        // minRating=0 skips the filter entirely for performance (matches all restaurants anyway)
        expect(findCall.where.rating).toBeUndefined();
      });

      it('should apply minRating filter with value 5 (5-star only)', async () => {
        const perfectRestaurant = { ...mockRestaurant, rating: 5.0 };
        mockPrismaService.restaurant.findMany.mockResolvedValue([perfectRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ minRating: 5, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 5 });
      });

      it('should return empty results when no restaurants match rating filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([]);
        mockPrismaService.restaurant.count.mockResolvedValue(0);

        const result = await service.findAll({ minRating: 5, page: 1, limit: 20 });

        expect(result.data).toEqual([]);
        expect(result.meta.total).toBe(0);
        expect(result.meta.totalPages).toBe(0);
      });

      it('should not apply rating filter when minRating is undefined', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toBeUndefined();
      });

      it('should combine rating filter with cuisine filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          minRating: 4,
          cuisine: ['Italian'],
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 4 });
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
      });

      it('should combine rating filter with location filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          minRating: 4,
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 4 });
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
      });

      it('should combine rating filter with search query', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          minRating: 4,
          q: 'pizza',
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 4 });
        expect(findCall.where.OR).toBeDefined(); // text search
      });

      it('should combine rating filter with price range filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          minRating: 4,
          priceRange: [2, 3],
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 4 });
        expect(findCall.where.priceRange).toEqual({ in: [2, 3] });
      });

      it('should combine rating filter with status filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          minRating: 4,
          status: RestaurantStatusEnum.ACTIVE,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 4 });
        expect(findCall.where.status).toBe(RestaurantStatusEnum.ACTIVE);
      });

      it('should apply pagination correctly with rating filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(50);

        const result = await service.findAll({
          minRating: 4,
          page: 3,
          limit: 10,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 4 });
        expect(findCall.skip).toBe(20); // (page 3 - 1) * limit 10
        expect(findCall.take).toBe(10);
        expect(result.meta.page).toBe(3);
        expect(result.meta.totalPages).toBe(5);
      });

      it('should exclude soft-deleted restaurants from rating filter results', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ minRating: 4, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.deletedAt).toBeNull();
        expect(findCall.where.rating).toEqual({ gte: 4 });
      });

      it('should apply sorting correctly with rating filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          minRating: 4,
          sortBy: RestaurantSortField.NAME,
          sortDir: SortDirection.ASC,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 4 });
        expect(findCall.orderBy).toHaveProperty('name', 'asc');
      });

      it('should accept decimal rating values (e.g., 3.7)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ minRating: 3.7, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.rating).toEqual({ gte: 3.7 });
      });

      it('should combine rating filter with all other filters (comprehensive test)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          q: 'gourmet',
          cuisine: ['Italian', 'French'],
          priceRange: [3, 4],
          minRating: 4.5,
          status: RestaurantStatusEnum.ACTIVE,
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          sortBy: RestaurantSortField.RATING,
          sortDir: SortDirection.DESC,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR).toBeDefined(); // text search
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian', 'French'] });
        expect(findCall.where.priceRange).toEqual({ in: [3, 4] });
        expect(findCall.where.rating).toEqual({ gte: 4.5 });
        expect(findCall.where.status).toBe(RestaurantStatusEnum.ACTIVE);
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        expect(findCall.where.deletedAt).toBeNull();
        expect(findCall.orderBy).toHaveProperty('rating', 'desc');
      });

      it('should include rating in response summary', async () => {
        const restaurantWithRating = { ...mockRestaurant, rating: 4.5 };
        mockPrismaService.restaurant.findMany.mockResolvedValue([restaurantWithRating]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        const result = await service.findAll({ page: 1, limit: 20 });

        expect(result.data[0]).toHaveProperty('rating');
        expect(result.data[0].rating).toBe(4.5);
      });

      it('should include reviewCount in response summary', async () => {
        const restaurantWithReviews = { ...mockRestaurant, reviewCount: 128 };
        mockPrismaService.restaurant.findMany.mockResolvedValue([restaurantWithReviews]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        const result = await service.findAll({ page: 1, limit: 20 });

        expect(result.data[0]).toHaveProperty('reviewCount');
        expect(result.data[0].reviewCount).toBe(128);
      });
    });

    it('should search by query text', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(1);

      await service.findAll({ q: 'italian', page: 1, limit: 20 });

      const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
      expect(findCall.where.OR).toBeDefined();
      expect(findCall.where.OR).toHaveLength(2);
    });

    // === Story 3.2: Restaurant Search by Name Tests ===

    describe('text search functionality', () => {
      it('should search restaurants by name (exact match)', async () => {
        const matchingRestaurant = { ...mockRestaurant, name: 'Olive Terrace' };
        mockPrismaService.restaurant.findMany.mockResolvedValue([matchingRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ q: 'Olive Terrace', page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR[0]).toEqual({
          name: { contains: 'Olive Terrace', mode: 'insensitive' },
        });
      });

      it('should search restaurants by name (partial match)', async () => {
        const matchingRestaurant = { ...mockRestaurant, name: 'Olive Terrace' };
        mockPrismaService.restaurant.findMany.mockResolvedValue([matchingRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ q: 'oli', page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR[0]).toEqual({
          name: { contains: 'oli', mode: 'insensitive' },
        });
      });

      it('should search case-insensitively', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ q: 'OLIVE', page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR[0].name.mode).toBe('insensitive');
        expect(findCall.where.OR[1].description.mode).toBe('insensitive');
      });

      it('should also search in description field', async () => {
        const restaurantWithDescription = {
          ...mockRestaurant,
          description: 'Best pizza in town',
        };
        mockPrismaService.restaurant.findMany.mockResolvedValue([restaurantWithDescription]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ q: 'pizza', page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR).toHaveLength(2);
        expect(findCall.where.OR[1]).toEqual({
          description: { contains: 'pizza', mode: 'insensitive' },
        });
      });

      it('should return empty array when no search results found', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([]);
        mockPrismaService.restaurant.count.mockResolvedValue(0);

        const result = await service.findAll({ q: 'nonexistent', page: 1, limit: 20 });

        expect(result.data).toEqual([]);
        expect(result.meta.total).toBe(0);
        expect(result.meta.totalPages).toBe(0);
      });

      it('should not apply text search filter when query is empty', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ q: '', page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR).toBeUndefined();
      });

      it('should combine search with cuisine filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          q: 'pasta',
          cuisine: ['Italian'],
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR).toBeDefined();
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
      });

      it('should combine search with price range filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          q: 'fine dining',
          priceRange: [3, 4],
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR).toBeDefined();
        expect(findCall.where.priceRange).toEqual({ in: [3, 4] });
      });

      it('should combine search with rating filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          q: 'sushi',
          minRating: 4.5,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR).toBeDefined();
        expect(findCall.where.rating).toEqual({ gte: 4.5 });
      });

      it('should apply pagination to search results', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(50);

        const result = await service.findAll({ q: 'restaurant', page: 2, limit: 10 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.skip).toBe(10); // (page 2 - 1) * limit 10
        expect(findCall.take).toBe(10);
        expect(result.meta.page).toBe(2);
        expect(result.meta.totalPages).toBe(5);
        expect(result.meta.hasNext).toBe(true);
        expect(result.meta.hasPrev).toBe(true);
      });

      it('should handle special characters in search query', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([]);
        mockPrismaService.restaurant.count.mockResolvedValue(0);

        // Prisma's contains handles special characters safely
        await service.findAll({ q: "Joe's Café & Bar", page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.OR[0]).toEqual({
          name: { contains: "Joe's Café & Bar", mode: 'insensitive' },
        });
      });

      it('should exclude soft-deleted restaurants from search results', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ q: 'test', page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.deletedAt).toBeNull();
      });
    });

    // === Story 3.4: Filter by Location and Radius Tests ===

    describe('location filter functionality', () => {
      it('should apply bounding box filter with lat/lng/radius', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        // Bounding box should have gte and lte
        expect(findCall.where.latitude.gte).toBeDefined();
        expect(findCall.where.latitude.lte).toBeDefined();
        expect(findCall.where.longitude.gte).toBeDefined();
        expect(findCall.where.longitude.lte).toBeDefined();
      });

      it('should calculate correct bounding box for given radius', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        const lat = 37.7749;
        const lng = -122.4194;
        const radius = 10; // 10 km

        await service.findAll({ lat, lng, radius, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];

        // 1 degree ≈ 111km, so 10km ≈ 0.09 degrees latitude
        const expectedLatDelta = radius / 111;
        expect(findCall.where.latitude.gte).toBeCloseTo(lat - expectedLatDelta, 2);
        expect(findCall.where.latitude.lte).toBeCloseTo(lat + expectedLatDelta, 2);
      });

      it('should use default radius of 5km when not specified', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        const lat = 37.7749;
        const lng = -122.4194;
        const defaultRadius = 5; // 5 km default

        await service.findAll({ lat, lng, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];

        // Verify bounding box is applied (default 5km radius)
        const expectedLatDelta = defaultRadius / 111;
        expect(findCall.where.latitude.gte).toBeCloseTo(lat - expectedLatDelta, 2);
        expect(findCall.where.latitude.lte).toBeCloseTo(lat + expectedLatDelta, 2);
      });

      it('should not apply location filter when lat is missing', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ lng: -122.4194, radius: 10, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeUndefined();
        expect(findCall.where.longitude).toBeUndefined();
      });

      it('should not apply location filter when lng is missing', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({ lat: 37.7749, radius: 10, page: 1, limit: 20 });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeUndefined();
        expect(findCall.where.longitude).toBeUndefined();
      });

      it('should combine location with cuisine filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          cuisine: ['Italian'],
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
      });

      it('should combine location with search query', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          q: 'pizza',
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        expect(findCall.where.OR).toBeDefined();
      });

      it('should combine location with rating filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          minRating: 4.0,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        expect(findCall.where.rating).toEqual({ gte: 4.0 });
      });

      it('should combine location with price range filter', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          priceRange: [2, 3],
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        expect(findCall.where.priceRange).toEqual({ in: [2, 3] });
      });

      it('should return empty results for no restaurants in radius', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([]);
        mockPrismaService.restaurant.count.mockResolvedValue(0);

        const result = await service.findAll({
          lat: 0,
          lng: 0,
          radius: 1,
          page: 1,
          limit: 20,
        });

        expect(result.data).toEqual([]);
        expect(result.meta.total).toBe(0);
        expect(result.meta.totalPages).toBe(0);
      });

      it('should include distance in response when location filter applied', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        const result = await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          page: 1,
          limit: 20,
        });

        expect(result.data[0].distance).toBeDefined();
        expect(typeof result.data[0].distance).toBe('number');
      });

      it('should not include distance when no location filter applied', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        const result = await service.findAll({
          page: 1,
          limit: 20,
        });

        expect(result.data[0].distance).toBeUndefined();
      });

      it('should sort by distance ascending when requested', async () => {
        const restaurantNear = { ...mockRestaurant, id: '1', latitude: 37.775, longitude: -122.42 };
        const restaurantFar = { ...mockRestaurant, id: '2', latitude: 37.8, longitude: -122.5 };
        mockPrismaService.restaurant.findMany.mockResolvedValue([restaurantFar, restaurantNear]);
        mockPrismaService.restaurant.count.mockResolvedValue(2);

        const result = await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          sortBy: RestaurantSortField.DISTANCE,
          sortDir: SortDirection.ASC,
          page: 1,
          limit: 20,
        });

        // Near restaurant should be first (ascending order)
        expect(result.data[0].id).toBe('1');
        expect(result.data[1].id).toBe('2');
        expect(result.data[0].distance).toBeLessThan(result.data[1].distance!);
      });

      it('should sort by distance descending when requested', async () => {
        const restaurantNear = { ...mockRestaurant, id: '1', latitude: 37.775, longitude: -122.42 };
        const restaurantFar = { ...mockRestaurant, id: '2', latitude: 37.8, longitude: -122.5 };
        mockPrismaService.restaurant.findMany.mockResolvedValue([restaurantNear, restaurantFar]);
        mockPrismaService.restaurant.count.mockResolvedValue(2);

        const result = await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          sortBy: RestaurantSortField.DISTANCE,
          sortDir: SortDirection.DESC,
          page: 1,
          limit: 20,
        });

        // Far restaurant should be first (descending order)
        expect(result.data[0].id).toBe('2');
        expect(result.data[1].id).toBe('1');
        expect(result.data[0].distance).toBeGreaterThan(result.data[1].distance!);
      });

      it('should not sort by distance when location filter not applied', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        // Sorting by distance without lat/lng should fall back to default
        await service.findAll({
          sortBy: RestaurantSortField.DISTANCE,
          sortDir: SortDirection.ASC,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        // Should fall back to default sorting (createdAt)
        expect(findCall.orderBy).toHaveProperty('createdAt');
      });

      it('should handle boundary coordinates near equator', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 0, // Equator
          lng: 0,
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
      });

      it('should handle boundary coordinates near north pole (lat: 89)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 89, // Near north pole
          lng: 0,
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
      });

      it('should handle boundary coordinates near south pole (lat: -89)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: -89, // Near south pole
          lng: 0,
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
      });

      it('should handle exact north pole coordinates (lat: 90) gracefully', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        // At exact pole, longitude delta should be capped to prevent infinity
        await service.findAll({
          lat: 90, // Exact north pole
          lng: 0,
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        // Verify longitude delta is not infinity (pole protection working)
        expect(findCall.where.longitude.gte).not.toBe(-Infinity);
        expect(findCall.where.longitude.lte).not.toBe(Infinity);
        expect(Number.isFinite(findCall.where.longitude.gte)).toBe(true);
        expect(Number.isFinite(findCall.where.longitude.lte)).toBe(true);
      });

      it('should handle exact south pole coordinates (lat: -90) gracefully', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: -90, // Exact south pole
          lng: 0,
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        // Verify longitude delta is not infinity (pole protection working)
        expect(Number.isFinite(findCall.where.longitude.gte)).toBe(true);
        expect(Number.isFinite(findCall.where.longitude.lte)).toBe(true);
      });

      it('should handle date line boundary (lng: 180)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 0,
          lng: 180, // Date line
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
      });

      it('should handle date line boundary (lng: -180)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 0,
          lng: -180, // Date line (opposite side)
          radius: 10,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
      });

      it('should combine location filter with all other filters (comprehensive test)', async () => {
        mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        await service.findAll({
          lat: 37.7749,
          lng: -122.4194,
          radius: 10,
          q: 'pasta',
          cuisine: ['Italian'],
          priceRange: [2, 3],
          minRating: 4.0,
          status: RestaurantStatusEnum.ACTIVE,
          page: 1,
          limit: 20,
        });

        const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
        expect(findCall.where.latitude).toBeDefined();
        expect(findCall.where.longitude).toBeDefined();
        expect(findCall.where.OR).toBeDefined(); // text search
        expect(findCall.where.cuisine).toEqual({ hasSome: ['Italian'] });
        expect(findCall.where.priceRange).toEqual({ in: [2, 3] });
        expect(findCall.where.rating).toEqual({ gte: 4.0 });
        expect(findCall.where.status).toBe(RestaurantStatusEnum.ACTIVE);
        expect(findCall.where.deletedAt).toBeNull();
      });

      it('should calculate accurate distance using Haversine formula', async () => {
        // Known coordinates: San Francisco to Oakland ≈ 12.9 km
        const sfLat = 37.7749;
        const sfLng = -122.4194;
        const oaklandRestaurant = {
          ...mockRestaurant,
          latitude: 37.8044,
          longitude: -122.2712,
        };

        mockPrismaService.restaurant.findMany.mockResolvedValue([oaklandRestaurant]);
        mockPrismaService.restaurant.count.mockResolvedValue(1);

        const result = await service.findAll({
          lat: sfLat,
          lng: sfLng,
          radius: 20, // Large enough to include Oakland
          page: 1,
          limit: 20,
        });

        // Distance from SF to Oakland should be approximately 12.9 km
        expect(result.data[0].distance).toBeGreaterThan(10);
        expect(result.data[0].distance).toBeLessThan(15);
      });
    });

    it('should exclude soft-deleted restaurants', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([]);
      mockPrismaService.restaurant.count.mockResolvedValue(0);

      await service.findAll({ page: 1, limit: 20 });

      const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
      expect(findCall.where.deletedAt).toBeNull();
    });

    it('should apply sorting correctly', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(1);

      await service.findAll({
        sortBy: RestaurantSortField.RATING,
        sortDir: SortDirection.DESC,
        page: 1,
        limit: 20,
      });

      const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
      expect(findCall.orderBy).toHaveProperty('rating', 'desc');
    });

    it('should calculate pagination metadata correctly', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(50);

      const result = await service.findAll({ page: 2, limit: 20 });

      expect(result.meta.page).toBe(2);
      expect(result.meta.total).toBe(50);
      expect(result.meta.totalPages).toBe(3);
      expect(result.meta.hasNext).toBe(true);
      expect(result.meta.hasPrev).toBe(true);
    });

    it('should filter by location radius', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(1);

      await service.findAll({
        lat: 37.7749,
        lng: -122.4194,
        radius: 10,
        page: 1,
        limit: 20,
      });

      const findCall = mockPrismaService.restaurant.findMany.mock.calls[0][0];
      expect(findCall.where.latitude).toBeDefined();
      expect(findCall.where.longitude).toBeDefined();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Story 3.6: Restaurant Detail Page - findById Tests
  // ═══════════════════════════════════════════════════════════════════════════
  describe('findById', () => {
    it('should return a restaurant by ID', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findById(mockRestaurant.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(mockRestaurant.id);
    });

    it('should throw NotFoundException if restaurant not found', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.findById('non-existent-id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should exclude soft-deleted restaurants', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.findById(mockRestaurant.id)).rejects.toThrow(
        NotFoundException,
      );

      const findCall = mockPrismaService.restaurant.findFirst.mock.calls[0][0];
      expect(findCall.where.deletedAt).toBeNull();
    });

    // Story 3.6 - AC1: Complete restaurant details
    it('should return complete restaurant data with all required fields', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findById(mockRestaurant.id);

      // Verify all required fields per AC1
      expect(result.id).toBe(mockRestaurant.id);
      expect(result.name).toBe(mockRestaurant.name);
      expect(result.slug).toBe(mockRestaurant.slug);
      expect(result.description).toBe(mockRestaurant.description);
      expect(result.cuisine).toEqual(mockRestaurant.cuisine);
      expect(result.priceRange).toBe(mockRestaurant.priceRange);
      expect(result.timezone).toBe(mockRestaurant.timezone);
      expect(result.rating).toBe(mockRestaurant.rating);
      expect(result.reviewCount).toBe(mockRestaurant.reviewCount);
      expect(result.status).toBe(mockRestaurant.status);
    });

    it('should return address with all components', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findById(mockRestaurant.id);

      expect(result.address).toBeDefined();
      expect(result.address.street).toBe(mockRestaurant.address.street);
      expect(result.address.city).toBe(mockRestaurant.address.city);
      expect(result.address.state).toBe(mockRestaurant.address.state);
      expect(result.address.postalCode).toBe(mockRestaurant.address.postalCode);
      expect(result.address.country).toBe(mockRestaurant.address.country);
    });

    it('should return geographic location (lat/lng)', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findById(mockRestaurant.id);

      expect(result.location).toBeDefined();
      expect(result.location.lat).toBe(mockRestaurant.latitude);
      expect(result.location.lng).toBe(mockRestaurant.longitude);
    });

    it('should return photos array', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findById(mockRestaurant.id);

      expect(result.photos).toBeDefined();
      expect(Array.isArray(result.photos)).toBe(true);
      expect(result.photos).toEqual(mockRestaurant.photos);
    });

    it('should return empty photos array when no photos exist', async () => {
      const restaurantNoPhotos = { ...mockRestaurant, photos: [] };
      mockPrismaService.restaurant.findFirst.mockResolvedValue(restaurantNoPhotos);

      const result = await service.findById(mockRestaurant.id);

      expect(result.photos).toBeDefined();
      expect(result.photos).toEqual([]);
    });

    // Code Review Fix L1: Test null photos handling
    it('should handle null photos array gracefully', async () => {
      const restaurantNullPhotos = { ...mockRestaurant, photos: null };
      mockPrismaService.restaurant.findFirst.mockResolvedValue(restaurantNullPhotos);

      const result = await service.findById(mockRestaurant.id);

      expect(result.photos).toBeDefined();
      // Should return empty array or null, not throw
      expect(result.photos === null || Array.isArray(result.photos)).toBe(true);
    });

    // Code Review Fix L2: Test valid timezone format
    it('should return valid IANA timezone string', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findById(mockRestaurant.id);

      expect(result.timezone).toBeDefined();
      expect(typeof result.timezone).toBe('string');
      // Basic IANA timezone format check (e.g., "America/Los_Angeles")
      expect(result.timezone).toMatch(/^[A-Za-z]+\/[A-Za-z_]+$/);
    });

    it('should return settings object with all booking rules', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findById(mockRestaurant.id);

      expect(result.settings).toBeDefined();
      expect(result.settings.minPartySize).toBe(mockRestaurant.settings.minPartySize);
      expect(result.settings.maxPartySize).toBe(mockRestaurant.settings.maxPartySize);
      expect(result.settings.defaultDuration).toBe(mockRestaurant.settings.defaultDuration);
      expect(result.settings.slotInterval).toBe(mockRestaurant.settings.slotInterval);
      expect(result.settings.advanceBookingDays).toBe(mockRestaurant.settings.advanceBookingDays);
      expect(result.settings.cancellationDeadlineHours).toBe(mockRestaurant.settings.cancellationDeadlineHours);
      expect(result.settings.autoConfirm).toBe(mockRestaurant.settings.autoConfirm);
      expect(result.settings.requireCreditCard).toBe(mockRestaurant.settings.requireCreditCard);
    });

    it('should return operatingHours array', async () => {
      const restaurantWithHours = {
        ...mockRestaurant,
        operatingHours: [
          { dayOfWeek: 0, openTime: '10:00', closeTime: '22:00', isClosed: false },
          { dayOfWeek: 1, openTime: '10:00', closeTime: '22:00', isClosed: false },
        ],
      };
      mockPrismaService.restaurant.findFirst.mockResolvedValue(restaurantWithHours);

      const result = await service.findById(mockRestaurant.id);

      expect(result.operatingHours).toBeDefined();
      expect(Array.isArray(result.operatingHours)).toBe(true);
      expect(result.operatingHours).toHaveLength(2);
    });

    it('should query with correct where clause for ID and deletedAt', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      await service.findById(mockRestaurant.id);

      expect(mockPrismaService.restaurant.findFirst).toHaveBeenCalledWith({
        where: { id: mockRestaurant.id, deletedAt: null },
      });
    });

    it('should throw NotFoundException with descriptive message for non-existent ID', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.findById('00000000-0000-0000-0000-000000000000'))
        .rejects.toThrow('Restaurant with ID 00000000-0000-0000-0000-000000000000 not found');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Story 3.6: Restaurant Detail Page - findBySlug Tests
  // ═══════════════════════════════════════════════════════════════════════════
  describe('findBySlug', () => {
    it('should return a restaurant by slug', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findBySlug('the-golden-fork');

      expect(result).toBeDefined();
      expect(result.slug).toBe('the-golden-fork');
    });

    it('should throw NotFoundException if slug not found', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.findBySlug('non-existent-slug')).rejects.toThrow(
        NotFoundException,
      );
    });

    // Story 3.6 - AC2: Slug-based lookup
    it('should return complete restaurant data with all required fields', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findBySlug('the-golden-fork');

      // Verify all required fields per AC2
      expect(result.id).toBe(mockRestaurant.id);
      expect(result.name).toBe(mockRestaurant.name);
      expect(result.slug).toBe(mockRestaurant.slug);
      expect(result.description).toBe(mockRestaurant.description);
      expect(result.cuisine).toEqual(mockRestaurant.cuisine);
      expect(result.priceRange).toBe(mockRestaurant.priceRange);
      expect(result.timezone).toBe(mockRestaurant.timezone);
      expect(result.rating).toBe(mockRestaurant.rating);
      expect(result.reviewCount).toBe(mockRestaurant.reviewCount);
      expect(result.status).toBe(mockRestaurant.status);
    });

    it('should return address with all components', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findBySlug('the-golden-fork');

      expect(result.address).toBeDefined();
      expect(result.address.street).toBe(mockRestaurant.address.street);
      expect(result.address.city).toBe(mockRestaurant.address.city);
      expect(result.address.state).toBe(mockRestaurant.address.state);
      expect(result.address.postalCode).toBe(mockRestaurant.address.postalCode);
      expect(result.address.country).toBe(mockRestaurant.address.country);
    });

    it('should return geographic location (lat/lng)', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findBySlug('the-golden-fork');

      expect(result.location).toBeDefined();
      expect(result.location.lat).toBe(mockRestaurant.latitude);
      expect(result.location.lng).toBe(mockRestaurant.longitude);
    });

    it('should return photos array', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findBySlug('the-golden-fork');

      expect(result.photos).toBeDefined();
      expect(Array.isArray(result.photos)).toBe(true);
      expect(result.photos).toEqual(mockRestaurant.photos);
    });

    it('should return settings object with all booking rules', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findBySlug('the-golden-fork');

      expect(result.settings).toBeDefined();
      expect(result.settings.minPartySize).toBe(mockRestaurant.settings.minPartySize);
      expect(result.settings.maxPartySize).toBe(mockRestaurant.settings.maxPartySize);
      expect(result.settings.defaultDuration).toBe(mockRestaurant.settings.defaultDuration);
      expect(result.settings.slotInterval).toBe(mockRestaurant.settings.slotInterval);
      expect(result.settings.advanceBookingDays).toBe(mockRestaurant.settings.advanceBookingDays);
      expect(result.settings.cancellationDeadlineHours).toBe(mockRestaurant.settings.cancellationDeadlineHours);
      expect(result.settings.autoConfirm).toBe(mockRestaurant.settings.autoConfirm);
      expect(result.settings.requireCreditCard).toBe(mockRestaurant.settings.requireCreditCard);
    });

    it('should return operatingHours array', async () => {
      const restaurantWithHours = {
        ...mockRestaurant,
        operatingHours: [
          { dayOfWeek: 1, openTime: '11:00', closeTime: '23:00', isClosed: false },
        ],
      };
      mockPrismaService.restaurant.findFirst.mockResolvedValue(restaurantWithHours);

      const result = await service.findBySlug('the-golden-fork');

      expect(result.operatingHours).toBeDefined();
      expect(Array.isArray(result.operatingHours)).toBe(true);
      expect(result.operatingHours).toHaveLength(1);
    });

    it('should query with correct where clause for slug and deletedAt', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      await service.findBySlug('the-golden-fork');

      expect(mockPrismaService.restaurant.findFirst).toHaveBeenCalledWith({
        where: { slug: 'the-golden-fork', deletedAt: null },
      });
    });

    // Story 3.6 - AC5: Soft-deleted restaurants
    it('should exclude soft-deleted restaurants', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.findBySlug('deleted-restaurant')).rejects.toThrow(
        NotFoundException,
      );

      const findCall = mockPrismaService.restaurant.findFirst.mock.calls[0][0];
      expect(findCall.where.deletedAt).toBeNull();
    });

    it('should throw NotFoundException with descriptive message for non-existent slug', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.findBySlug('non-existent-slug'))
        .rejects.toThrow('Restaurant with slug "non-existent-slug" not found');
    });

    // AC2: SEO-friendly URLs
    it('should support SEO-friendly slug format', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      // Test various SEO-friendly slug patterns
      await service.findBySlug('the-golden-fork');

      expect(mockPrismaService.restaurant.findFirst).toHaveBeenCalledWith({
        where: { slug: 'the-golden-fork', deletedAt: null },
      });
    });
  });

  describe('update', () => {
    it('should update a restaurant successfully', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);
      mockPrismaService.restaurant.update.mockResolvedValue({
        ...mockRestaurant,
        name: 'Updated Name',
      });

      const updateDto: UpdateRestaurantDto = { name: 'Updated Name' };
      const result = await service.update(mockRestaurant.id, updateDto);

      expect(result.name).toBe('Updated Name');
    });

    it('should throw NotFoundException if restaurant not found', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(
        service.update('non-existent-id', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should merge settings with existing settings', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);
      mockPrismaService.restaurant.update.mockResolvedValue(mockRestaurant);

      await service.update(mockRestaurant.id, {
        settings: { maxPartySize: 15 },
      });

      const updateCall = mockPrismaService.restaurant.update.mock.calls[0][0];
      expect(updateCall.data.settings.maxPartySize).toBe(15);
      expect(updateCall.data.settings.minPartySize).toBe(1);
    });

    it('should update status', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);
      mockPrismaService.restaurant.update.mockResolvedValue({
        ...mockRestaurant,
        status: RestaurantStatusEnum.INACTIVE,
      });

      const result = await service.update(mockRestaurant.id, {
        status: RestaurantStatusEnum.INACTIVE,
      });

      expect(result.status).toBe(RestaurantStatusEnum.INACTIVE);
    });

    it('should update location coordinates', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);
      mockPrismaService.restaurant.update.mockResolvedValue(mockRestaurant);

      await service.update(mockRestaurant.id, {
        location: { lat: 40.7128, lng: -74.006 },
      });

      const updateCall = mockPrismaService.restaurant.update.mock.calls[0][0];
      expect(updateCall.data.latitude).toBe(40.7128);
      expect(updateCall.data.longitude).toBe(-74.006);
    });
  });

  describe('delete', () => {
    it('should soft delete a restaurant', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);
      mockPrismaService.restaurant.update.mockResolvedValue({
        ...mockRestaurant,
        deletedAt: new Date(),
      });

      await service.delete(mockRestaurant.id);

      expect(mockPrismaService.restaurant.update).toHaveBeenCalledWith({
        where: { id: mockRestaurant.id },
        data: { deletedAt: expect.any(Date) },
      });
    });

    it('should throw NotFoundException if restaurant not found', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.delete('non-existent-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('restore', () => {
    it('should restore a soft-deleted restaurant', async () => {
      const deletedRestaurant = { ...mockRestaurant, deletedAt: new Date() };
      mockPrismaService.restaurant.findFirst.mockResolvedValue(deletedRestaurant);
      mockPrismaService.restaurant.update.mockResolvedValue({
        ...mockRestaurant,
        deletedAt: null,
      });

      const result = await service.restore(mockRestaurant.id);

      expect(result.deletedAt).toBeNull();
    });

    it('should throw NotFoundException if deleted restaurant not found', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

      await expect(service.restore('non-existent-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('isSlugAvailable', () => {
    it('should return true if slug is available', async () => {
      mockPrismaService.restaurant.findUnique.mockResolvedValue(null);

      const result = await service.isSlugAvailable('new-restaurant');

      expect(result).toBe(true);
    });

    it('should return false if slug is taken', async () => {
      mockPrismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);

      const result = await service.isSlugAvailable('the-golden-fork');

      expect(result).toBe(false);
    });
  });

  describe('response mapping', () => {
    it('should map restaurant to response DTO correctly', async () => {
      mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

      const result = await service.findById(mockRestaurant.id);

      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('name');
      expect(result).toHaveProperty('slug');
      expect(result).toHaveProperty('description');
      expect(result).toHaveProperty('cuisine');
      expect(result).toHaveProperty('priceRange');
      expect(result).toHaveProperty('address');
      expect(result).toHaveProperty('location');
      expect(result.location).toHaveProperty('lat');
      expect(result.location).toHaveProperty('lng');
      expect(result).toHaveProperty('timezone');
      expect(result).toHaveProperty('rating');
      expect(result).toHaveProperty('reviewCount');
      expect(result).toHaveProperty('photos');
      expect(result).toHaveProperty('settings');
      expect(result).toHaveProperty('operatingHours');
      expect(result).toHaveProperty('status');
    });

    it('should map restaurant to summary DTO for list views', async () => {
      mockPrismaService.restaurant.findMany.mockResolvedValue([mockRestaurant]);
      mockPrismaService.restaurant.count.mockResolvedValue(1);

      const result = await service.findAll({ page: 1, limit: 20 });

      const summary = result.data[0];
      expect(summary).toHaveProperty('id');
      expect(summary).toHaveProperty('name');
      expect(summary).toHaveProperty('slug');
      expect(summary).toHaveProperty('cuisine');
      expect(summary).toHaveProperty('priceRange');
      expect(summary).toHaveProperty('address');
      expect(summary).toHaveProperty('location');
      expect(summary).toHaveProperty('rating');
      expect(summary).toHaveProperty('reviewCount');
      expect(summary).toHaveProperty('photoUrl');
      // Should NOT have full details
      expect(summary).not.toHaveProperty('description');
      expect(summary).not.toHaveProperty('settings');
    });
  });
});
