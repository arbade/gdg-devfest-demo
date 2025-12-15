import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import { RestaurantController } from '../restaurant.controller';
import { RestaurantService } from '../restaurant.service';
import { CreateRestaurantDto } from '../dto/create-restaurant.dto';
import { UpdateRestaurantDto, RestaurantStatusEnum } from '../dto/update-restaurant.dto';
import { RestaurantSortField, SortDirection } from '../dto/restaurant-query.dto';

// Mock data
const mockRestaurantResponse = {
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
  location: {
    lat: 37.7749,
    lng: -122.4194,
  },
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

const mockRestaurantSummary = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'The Golden Fork',
  slug: 'the-golden-fork',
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
  rating: 4.5,
  reviewCount: 128,
  photoUrl: 'https://example.com/photo1.jpg',
};

const mockPaginatedResponse = {
  data: [mockRestaurantSummary],
  meta: {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  },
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

describe('RestaurantController', () => {
  let controller: RestaurantController;
  let service: RestaurantService;

  const mockRestaurantService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findById: jest.fn(),
    findBySlug: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    restore: jest.fn(),
    isSlugAvailable: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
      ],
      controllers: [RestaurantController],
      providers: [
        {
          provide: RestaurantService,
          useValue: mockRestaurantService,
        },
      ],
    }).compile();

    controller = module.get<RestaurantController>(RestaurantController);
    service = module.get<RestaurantService>(RestaurantService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a restaurant', async () => {
      mockRestaurantService.create.mockResolvedValue(mockRestaurantResponse);

      const result = await controller.create(mockCreateDto);

      expect(result).toEqual(mockRestaurantResponse);
      expect(mockRestaurantService.create).toHaveBeenCalledWith(mockCreateDto);
    });
  });

  describe('findAll', () => {
    it('should return paginated restaurants', async () => {
      mockRestaurantService.findAll.mockResolvedValue(mockPaginatedResponse);

      const result = await controller.findAll({ page: 1, limit: 20 });

      expect(result).toEqual(mockPaginatedResponse);
      expect(mockRestaurantService.findAll).toHaveBeenCalledWith({ page: 1, limit: 20 });
    });

    it('should pass query parameters to service', async () => {
      mockRestaurantService.findAll.mockResolvedValue(mockPaginatedResponse);

      const query = {
        q: 'italian',
        cuisine: ['Italian'],
        priceRange: [2, 3],
        minRating: 4,
        page: 1,
        limit: 10,
        sortBy: RestaurantSortField.RATING,
        sortDir: SortDirection.DESC,
      };

      await controller.findAll(query);

      expect(mockRestaurantService.findAll).toHaveBeenCalledWith(query);
    });
  });

  describe('findById', () => {
    it('should return a restaurant by ID', async () => {
      mockRestaurantService.findById.mockResolvedValue(mockRestaurantResponse);

      const result = await controller.findById(mockRestaurantResponse.id);

      expect(result).toEqual(mockRestaurantResponse);
      expect(mockRestaurantService.findById).toHaveBeenCalledWith(mockRestaurantResponse.id);
    });

    it('should throw NotFoundException if not found', async () => {
      mockRestaurantService.findById.mockRejectedValue(
        new NotFoundException('Restaurant not found'),
      );

      await expect(controller.findById('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findBySlug', () => {
    it('should return a restaurant by slug', async () => {
      mockRestaurantService.findBySlug.mockResolvedValue(mockRestaurantResponse);

      const result = await controller.findBySlug('the-golden-fork');

      expect(result).toEqual(mockRestaurantResponse);
      expect(mockRestaurantService.findBySlug).toHaveBeenCalledWith('the-golden-fork');
    });

    it('should throw NotFoundException if not found', async () => {
      mockRestaurantService.findBySlug.mockRejectedValue(
        new NotFoundException('Restaurant not found'),
      );

      await expect(controller.findBySlug('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update a restaurant', async () => {
      const updatedResponse = { ...mockRestaurantResponse, name: 'Updated Name' };
      mockRestaurantService.update.mockResolvedValue(updatedResponse);

      const updateDto: UpdateRestaurantDto = { name: 'Updated Name' };
      const result = await controller.update(mockRestaurantResponse.id, updateDto);

      expect(result.name).toBe('Updated Name');
      expect(mockRestaurantService.update).toHaveBeenCalledWith(
        mockRestaurantResponse.id,
        updateDto,
      );
    });

    it('should throw NotFoundException if not found', async () => {
      mockRestaurantService.update.mockRejectedValue(
        new NotFoundException('Restaurant not found'),
      );

      await expect(
        controller.update('non-existent', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('should soft delete a restaurant', async () => {
      mockRestaurantService.delete.mockResolvedValue(undefined);

      await controller.delete(mockRestaurantResponse.id);

      expect(mockRestaurantService.delete).toHaveBeenCalledWith(mockRestaurantResponse.id);
    });

    it('should throw NotFoundException if not found', async () => {
      mockRestaurantService.delete.mockRejectedValue(
        new NotFoundException('Restaurant not found'),
      );

      await expect(controller.delete('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('restore', () => {
    it('should restore a soft-deleted restaurant', async () => {
      mockRestaurantService.restore.mockResolvedValue(mockRestaurantResponse);

      const result = await controller.restore(mockRestaurantResponse.id);

      expect(result).toEqual(mockRestaurantResponse);
      expect(mockRestaurantService.restore).toHaveBeenCalledWith(mockRestaurantResponse.id);
    });

    it('should throw NotFoundException if not found', async () => {
      mockRestaurantService.restore.mockRejectedValue(
        new NotFoundException('Restaurant not found'),
      );

      await expect(controller.restore('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('checkSlug', () => {
    it('should return true for available slug', async () => {
      mockRestaurantService.isSlugAvailable.mockResolvedValue(true);

      const result = await controller.checkSlug('new-restaurant');

      expect(result).toEqual({ slug: 'new-restaurant', available: true });
    });

    it('should return false for taken slug', async () => {
      mockRestaurantService.isSlugAvailable.mockResolvedValue(false);

      const result = await controller.checkSlug('the-golden-fork');

      expect(result).toEqual({ slug: 'the-golden-fork', available: false });
    });
  });
});
