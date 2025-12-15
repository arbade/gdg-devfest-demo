import { Test, TestingModule } from '@nestjs/testing';
import { RestaurantAccessGuard } from '../restaurant-access.guard';

describe('RestaurantAccessGuard', () => {
  let guard: RestaurantAccessGuard;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RestaurantAccessGuard],
    }).compile();

    guard = module.get<RestaurantAccessGuard>(RestaurantAccessGuard);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should return true for admin user', async () => {
    const mockRequest = {
      user: {
        id: 'user-id',
        role: 'admin',
      },
      params: { restaurantId: 'restaurant-1' },
    };

    const mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    };

    const result = await guard.canActivate(mockContext as any);
    expect(result).toBe(true);
  });

  it('should return true for staff with access to restaurant', async () => {
    // Mock PrismaClient methods
    const mockPrismaClient = {
      restaurantStaff: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'staff-1',
          userId: 'user-id',
          restaurantId: 'restaurant-1',
          role: 'staff',
          isActive: true,
        }),
      },
    };

    // Replace the prisma instance in the guard
    (guard as any).prisma = mockPrismaClient;

    const mockRequest = {
      user: {
        id: 'user-id',
        role: 'staff',
      },
      params: { restaurantId: 'restaurant-1' },
    };

    const mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    };

    const result = await guard.canActivate(mockContext as any);
    expect(result).toBe(true);
    expect(mockPrismaClient.restaurantStaff.findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'user-id',
        restaurantId: 'restaurant-1',
        isActive: true,
      },
    });
  });

  it('should throw ForbiddenException for staff without access', async () => {
    const mockPrismaClient = {
      restaurantStaff: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };

    (guard as any).prisma = mockPrismaClient;

    const mockRequest = {
      user: {
        id: 'user-id',
        role: 'staff',
      },
      params: { restaurantId: 'restaurant-1' },
    };

    const mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    };

    await expect(guard.canActivate(mockContext as any)).rejects.toThrow(
      'No access to this restaurant'
    );
  });

  it('should extract restaurant ID from different sources', async () => {
    const mockPrismaClient = {
      restaurantStaff: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'staff-1',
          userId: 'user-id',
          restaurantId: 'restaurant-1',
          role: 'staff',
          isActive: true,
        }),
      },
    };

    (guard as any).prisma = mockPrismaClient;

    // Test params extraction
    const mockRequest1 = {
      user: { id: 'user-id', role: 'staff' },
      params: { restaurantId: 'restaurant-1' },
    };

    const mockContext1 = {
      switchToHttp: () => ({
        getRequest: () => mockRequest1,
      }),
    };

    await guard.canActivate(mockContext1 as any);
    expect(mockPrismaClient.restaurantStaff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ restaurantId: 'restaurant-1' }),
      })
    );

    // Test body extraction
    const mockRequest2 = {
      user: { id: 'user-id', role: 'staff' },
      body: { restaurantId: 'restaurant-2' },
    };

    const mockContext2 = {
      switchToHttp: () => ({
        getRequest: () => mockRequest2,
      }),
    };

    await guard.canActivate(mockContext2 as any);
    expect(mockPrismaClient.restaurantStaff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ restaurantId: 'restaurant-2' }),
      })
    );
  });
});
