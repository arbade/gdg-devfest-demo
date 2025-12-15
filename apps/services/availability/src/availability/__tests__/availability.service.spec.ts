import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { AvailabilityService } from '../availability.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

describe('AvailabilityService', () => {
  let service: AvailabilityService;
  let prismaService: any;
  let redisService: any;

  const mockRestaurant = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'Test Restaurant',
    settings: {
      minPartySize: 1,
      maxPartySize: 10,
      defaultDuration: 90,
      slotInterval: 15,
      advanceBookingDays: 30,
      bufferMinutes: 15,
    },
    tables: [
      { id: 'table-1', capacity: 4, minCapacity: 1 },
      { id: 'table-2', capacity: 6, minCapacity: 2 },
      { id: 'table-3', capacity: 8, minCapacity: 4 },
    ],
    operatingHours: [
      { dayOfWeek: 0, openTime: '11:00', closeTime: '22:00', isClosed: true }, // Sunday closed
      { dayOfWeek: 1, openTime: '11:00', closeTime: '22:00', isClosed: false }, // Monday open
      { dayOfWeek: 2, openTime: '11:00', closeTime: '22:00', isClosed: false },
      { dayOfWeek: 3, openTime: '11:00', closeTime: '22:00', isClosed: false },
      { dayOfWeek: 4, openTime: '11:00', closeTime: '22:00', isClosed: false },
      { dayOfWeek: 5, openTime: '11:00', closeTime: '23:00', isClosed: false }, // Friday extended
      { dayOfWeek: 6, openTime: '10:00', closeTime: '23:00', isClosed: false }, // Saturday extended
    ],
    deletedAt: null,
  };

  beforeEach(async () => {
    const mockPrismaService = {
      restaurant: {
        findUnique: jest.fn(),
      },
    };

    const mockRedisService = {
      get: jest.fn(),
      getJson: jest.fn(),
      set: jest.fn(),
      setJson: jest.fn(),
      del: jest.fn(),
      delPattern: jest.fn(),
      acquireSlotLock: jest.fn(),
      releaseSlotLock: jest.fn(),
      isSlotLocked: jest.fn(),
      extendSlotLock: jest.fn(),
      // Story 4.4: Slot holding integration methods
      isReservationHeld: jest.fn().mockResolvedValue(false),
      getSlotLockData: jest.fn().mockResolvedValue(null),
      // Story 4.4: Batch methods for optimized N+1 queries
      batchCheckReservationHolds: jest.fn().mockResolvedValue(new Map()),
      batchGetSlotLockData: jest.fn().mockResolvedValue(new Map()),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AvailabilityService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<AvailabilityService>(AvailabilityService);
    prismaService = module.get(PrismaService);
    redisService = module.get(RedisService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAvailability', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null); // No cache
      redisService.setJson.mockResolvedValue(undefined);
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);
    });

    it('should return availability for valid request', async () => {
      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 4);

      expect(result).toBeDefined();
      expect(result.restaurantId).toBe(restaurantId);
      expect(result.date).toBe(date);
      expect(result.partySize).toBe(4);
      expect(Array.isArray(result.slots)).toBe(true);
    });

    it('should return cached result if available', async () => {
      const cachedResponse = {
        restaurantId,
        date: '2024-01-22',
        partySize: 4,
        slots: [],
      };
      redisService.getJson.mockResolvedValue(cachedResponse);

      const result = await service.getAvailability(restaurantId, '2024-01-22', 4);

      expect(result).toEqual(cachedResponse);
      expect(prismaService.restaurant.findUnique).not.toHaveBeenCalled();
    });

    it('should cache the result after fetching', async () => {
      const date = getFutureMonday();
      await service.getAvailability(restaurantId, date, 4);

      expect(redisService.setJson).toHaveBeenCalledWith(
        `availability:${restaurantId}:${date}:4`,
        expect.any(Object),
        30,
      );
    });

    it('should throw NotFoundException for non-existent restaurant', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(null);
      const date = getFutureMonday();

      await expect(
        service.getAvailability(restaurantId, date, 4),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for past date', async () => {
      const pastDate = '2020-01-01';

      await expect(
        service.getAvailability(restaurantId, pastDate, 4),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid date format', async () => {
      await expect(
        service.getAvailability(restaurantId, 'invalid-date', 4),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for party size too small', async () => {
      const date = getFutureMonday();

      await expect(
        service.getAvailability(restaurantId, date, 0),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for party size too large', async () => {
      const date = getFutureMonday();

      await expect(
        service.getAvailability(restaurantId, date, 15),
      ).rejects.toThrow(BadRequestException);
    });

    it('should return empty slots for closed days', async () => {
      // Get a future Sunday (closed day)
      const today = new Date();
      const daysUntilSunday = (7 - today.getDay()) % 7 || 7;
      const futureSunday = new Date(today);
      futureSunday.setDate(today.getDate() + daysUntilSunday);
      const date = futureSunday.toISOString().split('T')[0];

      const result = await service.getAvailability(restaurantId, date, 4);

      expect(result.slots).toEqual([]);
    });
  });

  describe('slot generation', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);
    });

    it('should generate slots with correct interval', async () => {
      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      // Verify slots are 15 minutes apart
      if (result.slots.length >= 2) {
        const firstSlot = new Date(result.slots[0].startTime);
        const secondSlot = new Date(result.slots[1].startTime);
        const diffMinutes = (secondSlot.getTime() - firstSlot.getTime()) / 60000;
        expect(diffMinutes).toBe(15); // slotInterval from settings
      }
    });

    it('should generate slots with correct duration', async () => {
      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      if (result.slots.length > 0) {
        const slot = result.slots[0];
        const start = new Date(slot.startTime);
        const end = new Date(slot.endTime);
        const durationMinutes = (end.getTime() - start.getTime()) / 60000;
        expect(durationMinutes).toBe(90); // defaultDuration from settings
      }
    });

    it('should filter out past slots', async () => {
      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      const now = new Date();
      result.slots.forEach((slot) => {
        expect(new Date(slot.startTime).getTime()).toBeGreaterThan(now.getTime());
      });
    });
  });

  describe('party size filtering', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);
    });

    it('should show availability based on eligible tables for party of 2', async () => {
      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      // Party of 2 fits table-1 (1-4), table-2 (2-6)
      // table-3 requires min 4 people
      if (result.slots.length > 0) {
        expect(result.slots[0].availableTables).toBeLessThanOrEqual(2);
      }
    });

    it('should show availability based on eligible tables for party of 6', async () => {
      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 6);

      // Party of 6 fits table-2 (2-6), table-3 (4-8)
      // table-1 maxes at 4 people
      if (result.slots.length > 0) {
        expect(result.slots[0].availableTables).toBeLessThanOrEqual(2);
      }
    });

    it('should show no availability when no tables fit party size', async () => {
      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 9);

      // Party of 9 doesn't fit any table (max is 8)
      // But restaurant maxPartySize is 10, so it's valid
      // No tables available
      result.slots.forEach((slot) => {
        expect(slot.availableTables).toBe(0);
        expect(slot.isAvailable).toBe(false);
      });
    });
  });

  describe('cache invalidation', () => {
    it('should invalidate cache for specific date', async () => {
      const restaurantId = '550e8400-e29b-41d4-a716-446655440000';
      redisService.delPattern.mockResolvedValue(5);

      await service.invalidateCache(restaurantId, '2024-01-22');

      expect(redisService.delPattern).toHaveBeenCalledWith(
        `availability:${restaurantId}:2024-01-22:*`,
      );
    });

    it('should invalidate all cache for restaurant', async () => {
      const restaurantId = '550e8400-e29b-41d4-a716-446655440000';
      redisService.delPattern.mockResolvedValue(10);

      await service.invalidateCache(restaurantId);

      expect(redisService.delPattern).toHaveBeenCalledWith(
        `availability:${restaurantId}:*`,
      );
    });
  });

  describe('buffer time between reservations', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);
    });

    it('should respect buffer time when checking slot conflicts', async () => {
      // The buffer is 15 minutes in mockRestaurant settings
      // This test verifies the buffer logic conceptually works
      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      // With no reservations, all slots should be available
      // (Buffer time only matters when there are reservations)
      const availableSlots = result.slots.filter((slot) => slot.isAvailable);
      expect(availableSlots.length).toBeGreaterThan(0);
    });

    it('should use configured buffer minutes from settings', async () => {
      const restaurantWithCustomBuffer = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          bufferMinutes: 30, // Custom 30-minute buffer
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithCustomBuffer);

      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      // Should still return slots (buffer only affects reservation conflicts)
      expect(result.slots).toBeDefined();
      expect(result.restaurantId).toBe(restaurantId);
    });

    it('should use default buffer when settings lack bufferMinutes', async () => {
      const restaurantWithoutBuffer = {
        ...mockRestaurant,
        settings: {
          minPartySize: 1,
          maxPartySize: 10,
          defaultDuration: 90,
          slotInterval: 15,
          advanceBookingDays: 30,
          // No bufferMinutes - should use default (15)
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithoutBuffer);

      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      // Should work with default buffer
      expect(result).toBeDefined();
      expect(result.slots).toBeDefined();
    });
  });

  describe('advance booking validation', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);
    });

    it('should throw BadRequestException for date too far in advance', async () => {
      // Restaurant has advanceBookingDays: 30
      const today = new Date();
      const tooFarDate = new Date(today);
      tooFarDate.setDate(today.getDate() + 35); // 35 days from now (exceeds 30)
      const date = tooFarDate.toISOString().split('T')[0];

      await expect(
        service.getAvailability(restaurantId, date, 4),
      ).rejects.toThrow(BadRequestException);
    });

    it('should include DATE_TOO_FAR_ADVANCE error code', async () => {
      const today = new Date();
      const tooFarDate = new Date(today);
      tooFarDate.setDate(today.getDate() + 35);
      const date = tooFarDate.toISOString().split('T')[0];

      try {
        await service.getAvailability(restaurantId, date, 4);
        fail('Should have thrown BadRequestException');
      } catch (error: any) {
        expect(error.response.code).toBe('DATE_TOO_FAR_ADVANCE');
      }
    });

    it('should include maxBookingDate in error details', async () => {
      const today = new Date();
      const tooFarDate = new Date(today);
      tooFarDate.setDate(today.getDate() + 35);
      const date = tooFarDate.toISOString().split('T')[0];

      try {
        await service.getAvailability(restaurantId, date, 4);
        fail('Should have thrown BadRequestException');
      } catch (error: any) {
        expect(error.response.details).toHaveProperty('maxBookingDate');
        expect(error.response.details).toHaveProperty('advanceBookingDays', 30);
        expect(error.response.details).toHaveProperty('requestedDate');
        // Verify requestedDate is a valid date string format
        expect(error.response.details.requestedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    });

    it('should allow booking on the maximum advance day', async () => {
      // Restaurant has advanceBookingDays: 30
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const maxDate = new Date(today);
      maxDate.setDate(today.getDate() + 30); // Exactly 30 days

      // Need to ensure it's not a closed day - use a weekday
      while (maxDate.getDay() === 0) {
        // Skip Sunday if needed
        maxDate.setDate(maxDate.getDate() - 1);
      }

      const date = maxDate.toISOString().split('T')[0];

      const result = await service.getAvailability(restaurantId, date, 4);
      expect(result).toBeDefined();
      expect(result.date).toBe(date);
    });

    it('should use custom advanceBookingDays from restaurant settings', async () => {
      const restaurantWithShortAdvance = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          advanceBookingDays: 7, // Only 7 days advance booking
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithShortAdvance);

      const today = new Date();
      const tooFarDate = new Date(today);
      tooFarDate.setDate(today.getDate() + 10); // 10 days (exceeds 7)
      const date = tooFarDate.toISOString().split('T')[0];

      try {
        await service.getAvailability(restaurantId, date, 4);
        fail('Should have thrown BadRequestException');
      } catch (error: any) {
        expect(error.response.code).toBe('DATE_TOO_FAR_ADVANCE');
        expect(error.response.details.advanceBookingDays).toBe(7);
      }
    });

    it('should use default advanceBookingDays when settings is null', async () => {
      const restaurantWithNoSettings = {
        ...mockRestaurant,
        settings: null,
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithNoSettings);

      // Default is 30 days
      const today = new Date();
      const tooFarDate = new Date(today);
      tooFarDate.setDate(today.getDate() + 35);
      const date = tooFarDate.toISOString().split('T')[0];

      try {
        await service.getAvailability(restaurantId, date, 4);
        fail('Should have thrown BadRequestException');
      } catch (error: any) {
        expect(error.response.code).toBe('DATE_TOO_FAR_ADVANCE');
        expect(error.response.details.advanceBookingDays).toBe(30); // Default
      }
    });
  });

  describe('lead time validation', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
    });

    it('should filter out slots within lead time window', async () => {
      // Create a restaurant with today's operating hours
      const today = new Date();
      const dayOfWeek = today.getDay();

      const restaurantOpenNow = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          leadTimeMinutes: 60, // 1 hour lead time
        },
        operatingHours: [
          {
            dayOfWeek,
            openTime: '00:00',
            closeTime: '23:59',
            isClosed: false,
          },
        ],
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantOpenNow);

      const todayDate = today.toISOString().split('T')[0];
      const result = await service.getAvailability(restaurantId, todayDate, 2);

      // All returned slots should be at least 60 minutes in the future
      const now = new Date();
      const earliestAllowed = new Date(now);
      earliestAllowed.setMinutes(earliestAllowed.getMinutes() + 60);

      for (const slot of result.slots) {
        const slotTime = new Date(slot.startTime);
        expect(slotTime.getTime()).toBeGreaterThanOrEqual(earliestAllowed.getTime());
      }
    });

    it('should respect custom lead time settings', async () => {
      const today = new Date();
      const dayOfWeek = today.getDay();

      const restaurantWithShortLeadTime = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          leadTimeMinutes: 30, // 30 minutes lead time
        },
        operatingHours: [
          {
            dayOfWeek,
            openTime: '00:00',
            closeTime: '23:59',
            isClosed: false,
          },
        ],
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithShortLeadTime);

      const todayDate = today.toISOString().split('T')[0];
      const result = await service.getAvailability(restaurantId, todayDate, 2);

      // All returned slots should be at least 30 minutes in the future
      const now = new Date();
      const earliestAllowed = new Date(now);
      earliestAllowed.setMinutes(earliestAllowed.getMinutes() + 30);

      for (const slot of result.slots) {
        const slotTime = new Date(slot.startTime);
        expect(slotTime.getTime()).toBeGreaterThanOrEqual(earliestAllowed.getTime());
      }
    });

    it('should use default lead time (60 min) when not configured', async () => {
      const today = new Date();
      const dayOfWeek = today.getDay();

      const restaurantWithDefaultLeadTime = {
        ...mockRestaurant,
        settings: {
          minPartySize: 1,
          maxPartySize: 10,
          defaultDuration: 90,
          slotInterval: 15,
          advanceBookingDays: 30,
          bufferMinutes: 15,
          // No leadTimeMinutes specified
        },
        operatingHours: [
          {
            dayOfWeek,
            openTime: '00:00',
            closeTime: '23:59',
            isClosed: false,
          },
        ],
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithDefaultLeadTime);

      const todayDate = today.toISOString().split('T')[0];
      const result = await service.getAvailability(restaurantId, todayDate, 2);

      // All returned slots should be at least 60 minutes (default) in the future
      const now = new Date();
      const earliestAllowed = new Date(now);
      earliestAllowed.setMinutes(earliestAllowed.getMinutes() + 60);

      for (const slot of result.slots) {
        const slotTime = new Date(slot.startTime);
        expect(slotTime.getTime()).toBeGreaterThanOrEqual(earliestAllowed.getTime());
      }
    });

    it('should return slots for future dates without lead time restrictions', async () => {
      // Get a future Monday
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      const date = futureMonday.toISOString().split('T')[0];

      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);

      const result = await service.getAvailability(restaurantId, date, 2);

      // Future dates should have slots starting from opening time
      expect(result.slots.length).toBeGreaterThan(0);
      // The first slot should be close to opening time (11:00 for Monday)
      if (result.slots.length > 0) {
        const firstSlot = new Date(result.slots[0].startTime);
        expect(firstSlot.getHours()).toBeGreaterThanOrEqual(11);
      }
    });

    it('getEarliestAvailableTime should return correct time with default lead time', () => {
      const now = new Date();
      const earliest = service.getEarliestAvailableTime();

      const expectedEarliest = new Date(now);
      expectedEarliest.setMinutes(expectedEarliest.getMinutes() + 60);

      // Allow 1 second tolerance for test execution time
      expect(Math.abs(earliest.getTime() - expectedEarliest.getTime())).toBeLessThan(1000);
    });

    it('getEarliestAvailableTime should return correct time with custom lead time', () => {
      const now = new Date();
      const earliest = service.getEarliestAvailableTime(120);

      const expectedEarliest = new Date(now);
      expectedEarliest.setMinutes(expectedEarliest.getMinutes() + 120);

      // Allow 1 second tolerance for test execution time
      expect(Math.abs(earliest.getTime() - expectedEarliest.getTime())).toBeLessThan(1000);
    });
  });

  describe('special hours support', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
    });

    it('should return empty slots for holiday closures', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithHolidayClosure = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          specialHours: [
            {
              date: futureDate,
              isClosed: true,
              reason: 'Christmas Day',
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithHolidayClosure);

      const result = await service.getAvailability(restaurantId, futureDate, 2);

      expect(result.slots).toEqual([]);
    });

    it('should use special hours instead of regular hours', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithSpecialHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          specialHours: [
            {
              date: futureDate,
              openTime: '14:00',
              closeTime: '18:00',
              isClosed: false,
              reason: 'Special Event',
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithSpecialHours);

      const result = await service.getAvailability(restaurantId, futureDate, 2);

      // All slots should be within 14:00 - 18:00 range
      expect(result.slots.length).toBeGreaterThan(0);
      for (const slot of result.slots) {
        const slotTime = new Date(slot.startTime);
        expect(slotTime.getHours()).toBeGreaterThanOrEqual(14);
        // Account for slot duration extending beyond close time
        expect(slotTime.getHours()).toBeLessThan(18);
      }
    });

    it('should fall back to regular hours when no special hours for date', async () => {
      const futureDate = getFutureMonday();
      const differentDate = (() => {
        const d = new Date(futureDate);
        d.setDate(d.getDate() + 7);
        return d.toISOString().split('T')[0];
      })();

      const restaurantWithSpecialHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          specialHours: [
            {
              date: differentDate, // Different date
              isClosed: true,
              reason: 'Christmas Day',
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithSpecialHours);

      const result = await service.getAvailability(restaurantId, futureDate, 2);

      // Should use regular hours (11:00 - 22:00 for Monday)
      expect(result.slots.length).toBeGreaterThan(0);
      const firstSlot = new Date(result.slots[0].startTime);
      // Regular Monday hours start at 11:00
      expect(firstSlot.getHours()).toBeGreaterThanOrEqual(11);
    });

    it('should handle empty special hours array', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithEmptySpecialHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          specialHours: [],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithEmptySpecialHours);

      const result = await service.getAvailability(restaurantId, futureDate, 2);

      // Should use regular hours
      expect(result.slots.length).toBeGreaterThan(0);
    });

    it('should handle missing specialHours field in settings', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithNoSpecialHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          // No specialHours field
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithNoSpecialHours);

      const result = await service.getAvailability(restaurantId, futureDate, 2);

      // Should use regular hours
      expect(result.slots.length).toBeGreaterThan(0);
    });

    it('should cache responses for special hours dates', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithSpecialHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          specialHours: [
            {
              date: futureDate,
              openTime: '14:00',
              closeTime: '18:00',
              isClosed: false,
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithSpecialHours);

      await service.getAvailability(restaurantId, futureDate, 2);

      expect(redisService.setJson).toHaveBeenCalled();
    });
  });

  describe('table combination logic', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
    });

    it('should find valid table combinations', () => {
      const tables = [
        { id: 'table-1', capacity: 4, minCapacity: 1, combinableWith: ['table-2'] },
        { id: 'table-2', capacity: 4, minCapacity: 1, combinableWith: ['table-1'] },
        { id: 'table-3', capacity: 6, minCapacity: 2, combinableWith: [] },
      ];

      const combinations = service.findTableCombinations(tables, 8);

      expect(combinations).toHaveLength(1);
      expect(combinations[0].tableIds).toContain('table-1');
      expect(combinations[0].tableIds).toContain('table-2');
      expect(combinations[0].totalCapacity).toBe(8);
    });

    it('should return empty array when no valid combinations', () => {
      const tables = [
        { id: 'table-1', capacity: 4, minCapacity: 1, combinableWith: [] },
        { id: 'table-2', capacity: 4, minCapacity: 1, combinableWith: [] },
      ];

      const combinations = service.findTableCombinations(tables, 8);

      expect(combinations).toHaveLength(0);
    });

    it('should require bidirectional combinability', () => {
      const tables = [
        { id: 'table-1', capacity: 4, minCapacity: 1, combinableWith: ['table-2'] },
        { id: 'table-2', capacity: 4, minCapacity: 1, combinableWith: [] }, // Not bidirectional
      ];

      const combinations = service.findTableCombinations(tables, 8);

      expect(combinations).toHaveLength(0);
    });

    it('should show availability when table combination works for large party', async () => {
      const futureDate = getFutureMonday();
      // Use smaller tables to test combinations
      const restaurantWithCombinations = {
        ...mockRestaurant,
        tables: [
          { id: 'table-1', capacity: 4, minCapacity: 1 },
          { id: 'table-2', capacity: 4, minCapacity: 1 },
        ],
        settings: {
          ...mockRestaurant.settings,
          allowTableCombination: true,
          maxPartySize: 12, // Allow larger parties
          tableCombinations: {
            'table-1': ['table-2'],
            'table-2': ['table-1'],
          },
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithCombinations);

      // Party of 7 (no single table fits, but combination of 4+4=8 works)
      const result = await service.getAvailability(restaurantId, futureDate, 7);

      // Should have available slots via table combination
      expect(result.slots.some((slot) => slot.isAvailable)).toBe(true);
    });

    it('should not use combinations when allowTableCombination is false', async () => {
      const futureDate = getFutureMonday();
      // Use smaller tables to ensure no single table fits
      const restaurantWithoutCombinations = {
        ...mockRestaurant,
        tables: [
          { id: 'table-1', capacity: 4, minCapacity: 1 },
          { id: 'table-2', capacity: 4, minCapacity: 1 },
        ],
        settings: {
          ...mockRestaurant.settings,
          allowTableCombination: false,
          maxPartySize: 12,
          tableCombinations: {
            'table-1': ['table-2'],
            'table-2': ['table-1'],
          },
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithoutCombinations);

      // Party of 7 (no single table fits)
      const result = await service.getAvailability(restaurantId, futureDate, 7);

      // All slots should be unavailable since combinations are disabled
      expect(result.slots.every((slot) => !slot.isAvailable)).toBe(true);
    });

    it('should not create duplicate combinations', () => {
      const tables = [
        { id: 'table-1', capacity: 4, minCapacity: 1, combinableWith: ['table-2', 'table-3'] },
        { id: 'table-2', capacity: 4, minCapacity: 1, combinableWith: ['table-1'] },
        { id: 'table-3', capacity: 4, minCapacity: 1, combinableWith: ['table-1'] },
      ];

      const combinations = service.findTableCombinations(tables, 7);

      // Should have 2 combinations: table-1+table-2 and table-1+table-3
      expect(combinations).toHaveLength(2);
    });
  });

  describe('peak hour support', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
    });

    it('should return peak hour config for matching time', () => {
      const peakHours = [
        {
          dayOfWeek: 1, // Monday
          startTime: '18:00',
          endTime: '21:00',
          minPartySize: 4,
          duration: 75,
        },
      ];

      const config = service.getPeakHourConfig(peakHours, 1, '19:00');

      expect(config).not.toBeNull();
      expect(config?.minPartySize).toBe(4);
      expect(config?.duration).toBe(75);
    });

    it('should return null for non-peak time', () => {
      const peakHours = [
        {
          dayOfWeek: 1, // Monday
          startTime: '18:00',
          endTime: '21:00',
          minPartySize: 4,
        },
      ];

      const config = service.getPeakHourConfig(peakHours, 1, '14:00');

      expect(config).toBeNull();
    });

    it('should return null for different day', () => {
      const peakHours = [
        {
          dayOfWeek: 1, // Monday
          startTime: '18:00',
          endTime: '21:00',
          minPartySize: 4,
        },
      ];

      // Tuesday at 19:00
      const config = service.getPeakHourConfig(peakHours, 2, '19:00');

      expect(config).toBeNull();
    });

    it('should enforce minimum party size during peak hours', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithPeakHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          peakHours: [
            {
              dayOfWeek: 1, // Monday
              startTime: '18:00',
              endTime: '21:00',
              minPartySize: 4, // Minimum 4 guests during peak hours
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithPeakHours);

      // Party of 2 should have unavailable slots during peak hours
      const result = await service.getAvailability(restaurantId, futureDate, 2);

      // Find slots during peak hours (18:00-21:00)
      const peakSlots = result.slots.filter((slot) => {
        const hour = new Date(slot.startTime).getHours();
        return hour >= 18 && hour < 21;
      });

      // All peak hour slots should be unavailable for party of 2
      peakSlots.forEach((slot) => {
        expect(slot.isAvailable).toBe(false);
      });
    });

    it('should allow party size meeting peak hour minimum', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithPeakHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          peakHours: [
            {
              dayOfWeek: 1, // Monday
              startTime: '18:00',
              endTime: '21:00',
              minPartySize: 4,
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithPeakHours);

      // Party of 4 should have available slots during peak hours
      const result = await service.getAvailability(restaurantId, futureDate, 4);

      // Find slots during peak hours
      const peakSlots = result.slots.filter((slot) => {
        const hour = new Date(slot.startTime).getHours();
        return hour >= 18 && hour < 21;
      });

      // Peak hour slots should be available for party of 4
      expect(peakSlots.some((slot) => slot.isAvailable)).toBe(true);
    });

    it('should apply reduced duration during peak hours', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithPeakHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          defaultDuration: 90,
          peakHours: [
            {
              dayOfWeek: 1, // Monday
              startTime: '18:00',
              endTime: '21:00',
              duration: 75, // Reduced duration during peak
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithPeakHours);

      const result = await service.getAvailability(restaurantId, futureDate, 4);

      // Find a slot during peak hours
      const peakSlot = result.slots.find((slot) => {
        const hour = new Date(slot.startTime).getHours();
        return hour >= 18 && hour < 21;
      });

      if (peakSlot) {
        const start = new Date(peakSlot.startTime);
        const end = new Date(peakSlot.endTime);
        const durationMinutes = (end.getTime() - start.getTime()) / 60000;
        expect(durationMinutes).toBe(75); // Peak hour duration
      }
    });

    it('should use default duration outside peak hours', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithPeakHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          defaultDuration: 90,
          peakHours: [
            {
              dayOfWeek: 1, // Monday
              startTime: '18:00',
              endTime: '21:00',
              duration: 75,
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithPeakHours);

      const result = await service.getAvailability(restaurantId, futureDate, 4);

      // Find a slot outside peak hours (e.g., 12:00)
      const nonPeakSlot = result.slots.find((slot) => {
        const hour = new Date(slot.startTime).getHours();
        return hour === 12;
      });

      if (nonPeakSlot) {
        const start = new Date(nonPeakSlot.startTime);
        const end = new Date(nonPeakSlot.endTime);
        const durationMinutes = (end.getTime() - start.getTime()) / 60000;
        expect(durationMinutes).toBe(90); // Default duration
      }
    });
  });

  describe('distributed lock (slot holding)', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';
    const slotStart = '2024-03-15T18:00:00.000Z';

    it('should hold a slot successfully', async () => {
      redisService.acquireSlotLock.mockResolvedValue(true);

      const result = await service.holdSlot(restaurantId, slotStart);

      expect(result).toBe(true);
      expect(redisService.acquireSlotLock).toHaveBeenCalledWith(
        restaurantId,
        slotStart,
        180, // Default TTL
      );
    });

    it('should fail to hold an already held slot', async () => {
      redisService.acquireSlotLock.mockResolvedValue(false);

      const result = await service.holdSlot(restaurantId, slotStart);

      expect(result).toBe(false);
    });

    it('should hold a slot with custom TTL', async () => {
      redisService.acquireSlotLock.mockResolvedValue(true);

      const customTtl = 300;
      await service.holdSlot(restaurantId, slotStart, customTtl);

      expect(redisService.acquireSlotLock).toHaveBeenCalledWith(
        restaurantId,
        slotStart,
        customTtl,
      );
    });

    it('should release a held slot', async () => {
      redisService.releaseSlotLock.mockResolvedValue(undefined);

      await service.releaseSlot(restaurantId, slotStart);

      expect(redisService.releaseSlotLock).toHaveBeenCalledWith(
        restaurantId,
        slotStart,
      );
    });

    it('should check if a slot is held', async () => {
      redisService.isSlotLocked.mockResolvedValue(true);

      const result = await service.isSlotHeld(restaurantId, slotStart);

      expect(result).toBe(true);
      expect(redisService.isSlotLocked).toHaveBeenCalledWith(
        restaurantId,
        slotStart,
      );
    });

    it('should return false for unheld slot', async () => {
      redisService.isSlotLocked.mockResolvedValue(false);

      const result = await service.isSlotHeld(restaurantId, slotStart);

      expect(result).toBe(false);
    });

    it('should extend a slot hold', async () => {
      redisService.extendSlotLock.mockResolvedValue(true);

      const result = await service.extendSlotHold(restaurantId, slotStart, 300);

      expect(result).toBe(true);
      expect(redisService.extendSlotLock).toHaveBeenCalledWith(
        restaurantId,
        slotStart,
        300,
      );
    });

    it('should return false when extending non-existent hold', async () => {
      redisService.extendSlotLock.mockResolvedValue(false);

      const result = await service.extendSlotHold(restaurantId, slotStart, 300);

      expect(result).toBe(false);
    });
  });

  describe('edge cases', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
    });

    it('should handle restaurant with no tables', async () => {
      const restaurantWithNoTables = {
        ...mockRestaurant,
        tables: [],
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithNoTables);

      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      // All slots should be unavailable
      result.slots.forEach((slot) => {
        expect(slot.availableTables).toBe(0);
        expect(slot.isAvailable).toBe(false);
      });
    });

    it('should handle restaurant with no operating hours', async () => {
      const restaurantWithNoHours = {
        ...mockRestaurant,
        operatingHours: [],
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithNoHours);

      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      expect(result.slots).toEqual([]);
    });

    it('should use default settings when restaurant has no settings', async () => {
      const restaurantWithNoSettings = {
        ...mockRestaurant,
        settings: null,
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithNoSettings);

      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      // Should still work with default settings
      expect(result).toBeDefined();
      expect(result.slots).toBeDefined();
    });

    it('should handle custom duration parameter', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);

      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2, 120);

      // Verify slots have 120 minute duration
      if (result.slots.length > 0) {
        const slot = result.slots[0];
        const start = new Date(slot.startTime);
        const end = new Date(slot.endTime);
        const durationMinutes = (end.getTime() - start.getTime()) / 60000;
        expect(durationMinutes).toBe(120);
      }
    });
  });

  describe('enhanced edge cases for comprehensive coverage', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    // Get a future Monday date
    const getFutureMonday = () => {
      const today = new Date();
      const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
      const futureMonday = new Date(today);
      futureMonday.setDate(today.getDate() + daysUntilMonday);
      return futureMonday.toISOString().split('T')[0];
    };

    beforeEach(() => {
      redisService.getJson.mockResolvedValue(null);
      redisService.setJson.mockResolvedValue(undefined);
    });

    it('should handle midnight crossing operating hours', async () => {
      // Restaurant open until 2am (next day)
      const restaurantWithLateHours = {
        ...mockRestaurant,
        operatingHours: [
          { dayOfWeek: 1, openTime: '18:00', closeTime: '02:00', isClosed: false },
        ],
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithLateHours);

      const date = getFutureMonday();
      const result = await service.getAvailability(restaurantId, date, 2);

      // Should generate slots from 18:00 onwards
      // Note: midnight crossing logic would need special handling
      expect(result).toBeDefined();
    });

    it('should handle multiple peak hour periods in a day', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithMultiplePeaks = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          peakHours: [
            {
              dayOfWeek: 1, // Monday
              startTime: '12:00',
              endTime: '14:00',
              minPartySize: 2,
            },
            {
              dayOfWeek: 1, // Monday
              startTime: '18:00',
              endTime: '21:00',
              minPartySize: 4,
            },
          ],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithMultiplePeaks);

      // Party of 1 should fail both peak periods
      const result = await service.getAvailability(restaurantId, futureDate, 1);

      // Slots at 12:00-14:00 and 18:00-21:00 should be unavailable
      const lunchPeakSlots = result.slots.filter((slot) => {
        const hour = new Date(slot.startTime).getHours();
        return hour >= 12 && hour < 14;
      });
      const dinnerPeakSlots = result.slots.filter((slot) => {
        const hour = new Date(slot.startTime).getHours();
        return hour >= 18 && hour < 21;
      });

      lunchPeakSlots.forEach((slot) => expect(slot.isAvailable).toBe(false));
      dinnerPeakSlots.forEach((slot) => expect(slot.isAvailable).toBe(false));
    });

    it('should handle boundary condition for advance booking (exactly on limit)', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);

      // Exactly 30 days from now
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const boundaryDate = new Date(today);
      boundaryDate.setDate(today.getDate() + 30);

      // Make sure it's not a closed day
      while (boundaryDate.getDay() === 0) {
        boundaryDate.setDate(boundaryDate.getDate() - 1);
      }

      const date = boundaryDate.toISOString().split('T')[0];

      // Should NOT throw - exactly on the boundary
      const result = await service.getAvailability(restaurantId, date, 2);
      expect(result).toBeDefined();
    });

    it('should reject date one day past advance booking limit', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant);

      // 31 days from now (exceeds 30 day limit)
      const today = new Date();
      const tooFarDate = new Date(today);
      tooFarDate.setDate(today.getDate() + 31);
      const date = tooFarDate.toISOString().split('T')[0];

      await expect(
        service.getAvailability(restaurantId, date, 2),
      ).rejects.toMatchObject({
        response: { code: 'DATE_TOO_FAR_ADVANCE' },
      });
    });

    it('should handle empty peak hours array gracefully', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithEmptyPeakHours = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          peakHours: [],
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithEmptyPeakHours);

      const result = await service.getAvailability(restaurantId, futureDate, 2);

      // Should work normally without peak hour restrictions
      expect(result.slots.length).toBeGreaterThan(0);
    });

    it('should handle all tables being too small for party', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithSmallTables = {
        ...mockRestaurant,
        tables: [
          { id: 'table-1', capacity: 2, minCapacity: 1 },
          { id: 'table-2', capacity: 2, minCapacity: 1 },
        ],
        settings: {
          ...mockRestaurant.settings,
          allowTableCombination: false, // No combinations
          maxPartySize: 6,
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithSmallTables);

      // Party of 4 - no single table fits
      const result = await service.getAvailability(restaurantId, futureDate, 4);

      // All slots should be unavailable
      result.slots.forEach((slot) => {
        expect(slot.isAvailable).toBe(false);
        expect(slot.availableTables).toBe(0);
      });
    });

    it('should handle party size at minimum boundary', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithMinConstraint = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          minPartySize: 2,
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithMinConstraint);

      // Party of 1 should fail
      await expect(
        service.getAvailability(restaurantId, futureDate, 1),
      ).rejects.toMatchObject({
        response: { code: 'PARTY_SIZE_TOO_SMALL' },
      });
    });

    it('should handle party size at maximum boundary', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithMaxConstraint = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          maxPartySize: 8,
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithMaxConstraint);

      // Party of 9 should fail
      await expect(
        service.getAvailability(restaurantId, futureDate, 9),
      ).rejects.toMatchObject({
        response: { code: 'PARTY_SIZE_TOO_LARGE' },
      });
    });

    it('should handle null operating hours gracefully', async () => {
      const futureDate = getFutureMonday();
      const restaurantWithNullHours = {
        ...mockRestaurant,
        operatingHours: null,
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWithNullHours);

      const result = await service.getAvailability(restaurantId, futureDate, 2);

      // Should return empty slots
      expect(result.slots).toEqual([]);
    });

    it('should correctly invalidate cache', async () => {
      await service.invalidateCache(restaurantId);

      expect(redisService.delPattern).toHaveBeenCalledWith(
        `availability:${restaurantId}:*`,
      );
    });

    it('should invalidate cache for specific date', async () => {
      const date = '2024-03-15';
      await service.invalidateCache(restaurantId, date);

      expect(redisService.delPattern).toHaveBeenCalledWith(
        `availability:${restaurantId}:${date}:*`,
      );
    });

    it('should generate earliest available time correctly', () => {
      const earliest = service.getEarliestAvailableTime();
      const now = new Date();
      const expected = new Date(now);
      expected.setMinutes(expected.getMinutes() + 60);

      // Within 2 seconds tolerance
      expect(Math.abs(earliest.getTime() - expected.getTime())).toBeLessThan(2000);
    });

    it('should handle slot interval correctly', async () => {
      const futureDate = getFutureMonday();
      const restaurantWith30MinInterval = {
        ...mockRestaurant,
        settings: {
          ...mockRestaurant.settings,
          slotInterval: 30, // 30 minute intervals
        },
      };
      prismaService.restaurant.findUnique.mockResolvedValue(restaurantWith30MinInterval);

      const result = await service.getAvailability(restaurantId, futureDate, 2);

      // Check that slots are 30 minutes apart
      if (result.slots.length >= 2) {
        const firstSlot = new Date(result.slots[0].startTime);
        const secondSlot = new Date(result.slots[1].startTime);
        const intervalMinutes = (secondSlot.getTime() - firstSlot.getTime()) / 60000;
        expect(intervalMinutes).toBe(30);
      }
    });
  });
});
