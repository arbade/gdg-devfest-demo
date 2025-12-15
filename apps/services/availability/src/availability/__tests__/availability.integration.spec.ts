import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

import { AvailabilityModule } from '../availability.module';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

describe('AvailabilityController (Integration)', () => {
  let app: INestApplication;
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
    ],
    operatingHours: [
      { dayOfWeek: 0, openTime: '11:00', closeTime: '22:00', isClosed: true },
      { dayOfWeek: 1, openTime: '11:00', closeTime: '22:00', isClosed: false },
      { dayOfWeek: 2, openTime: '11:00', closeTime: '22:00', isClosed: false },
      { dayOfWeek: 3, openTime: '11:00', closeTime: '22:00', isClosed: false },
      { dayOfWeek: 4, openTime: '11:00', closeTime: '22:00', isClosed: false },
      { dayOfWeek: 5, openTime: '11:00', closeTime: '23:00', isClosed: false },
      { dayOfWeek: 6, openTime: '10:00', closeTime: '23:00', isClosed: false },
    ],
    deletedAt: null,
  };

  // Get a future Monday date
  const getFutureMonday = () => {
    const today = new Date();
    const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
    const futureMonday = new Date(today);
    futureMonday.setDate(today.getDate() + daysUntilMonday);
    return futureMonday.toISOString().split('T')[0];
  };

  beforeAll(async () => {
    const mockPrismaService = {
      restaurant: {
        findUnique: jest.fn(),
      },
      reservation: {
        findMany: jest.fn(),
      },
      $connect: jest.fn(),
      $disconnect: jest.fn(),
    };

    const mockRedisService = {
      get: jest.fn(),
      getJson: jest.fn(),
      set: jest.fn(),
      setJson: jest.fn(),
      del: jest.fn(),
      delPattern: jest.fn(),
      // Story 4.4: Slot holding methods
      isReservationHeld: jest.fn().mockResolvedValue(false),
      getSlotLockData: jest.fn().mockResolvedValue(null),
      // Story 4.4: Batch methods for optimized N+1 queries
      batchCheckReservationHolds: jest.fn().mockResolvedValue(new Map()),
      batchGetSlotLockData: jest.fn().mockResolvedValue(new Map()),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              port: 4002,
              nodeEnv: 'test',
              throttle: { ttl: 60000, limit: 100 },
            }),
          ],
        }),
        ThrottlerModule.forRoot([
          {
            name: 'default',
            ttl: 60000,
            limit: 60,
          },
        ]),
        AvailabilityModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .overrideProvider(RedisService)
      .useValue(mockRedisService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    await app.init();

    prismaService = moduleFixture.get(PrismaService);
    redisService = moduleFixture.get(RedisService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    redisService.getJson.mockResolvedValue(null);
    redisService.setJson.mockResolvedValue(undefined);
    prismaService.reservation.findMany.mockResolvedValue([]);
  });

  describe('GET /api/v1/availability/:restaurantId', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    it('should return 200 with availability data', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant as any);
      const date = getFutureMonday();

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(200);

      expect(response.body).toMatchObject({
        restaurantId,
        date,
        partySize: 4,
      });
      expect(Array.isArray(response.body.slots)).toBe(true);
    });

    it('should return slots with correct structure', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant as any);
      const date = getFutureMonday();

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(200);

      if (response.body.slots.length > 0) {
        const slot = response.body.slots[0];
        expect(slot).toHaveProperty('startTime');
        expect(slot).toHaveProperty('endTime');
        expect(slot).toHaveProperty('availableTables');
        expect(slot).toHaveProperty('isAvailable');
        expect(typeof slot.startTime).toBe('string');
        expect(typeof slot.endTime).toBe('string');
        expect(typeof slot.availableTables).toBe('number');
        expect(typeof slot.isAvailable).toBe('boolean');
      }
    });

    it('should return 404 when restaurant not found', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(null);
      const date = getFutureMonday();

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(404);

      expect(response.body.code).toBe('RESTAURANT_NOT_FOUND');
    });

    it('should return 400 for past date', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant as any);

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date: '2020-01-01', partySize: 4 })
        .expect(400);

      expect(response.body.code).toBe('DATE_IN_PAST');
    });

    it('should return 400 for invalid date format', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date: 'invalid', partySize: 4 })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for party size less than 1', async () => {
      const date = getFutureMonday();

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 0 })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for party size greater than 20', async () => {
      const date = getFutureMonday();

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 25 })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for invalid UUID', async () => {
      const date = getFutureMonday();

      await request(app.getHttpServer())
        .get('/api/v1/availability/invalid-uuid')
        .query({ date, partySize: 4 })
        .expect(400);
    });

    it('should return 400 for missing date parameter', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ partySize: 4 })
        .expect(400);
    });

    it('should return 400 for missing partySize parameter', async () => {
      const date = getFutureMonday();

      await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date })
        .expect(400);
    });

    it('should return empty slots for closed day', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant as any);

      // Get a future Sunday (closed day)
      const today = new Date();
      const daysUntilSunday = (7 - today.getDay()) % 7 || 7;
      const futureSunday = new Date(today);
      futureSunday.setDate(today.getDate() + daysUntilSunday);
      const date = futureSunday.toISOString().split('T')[0];

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(200);

      expect(response.body.slots).toEqual([]);
    });

    it('should accept optional duration parameter', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant as any);
      const date = getFutureMonday();

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4, duration: 120 })
        .expect(200);

      expect(response.body).toBeDefined();
      if (response.body.slots.length > 0) {
        const slot = response.body.slots[0];
        const start = new Date(slot.startTime);
        const end = new Date(slot.endTime);
        const durationMinutes = (end.getTime() - start.getTime()) / 60000;
        expect(durationMinutes).toBe(120);
      }
    });

    it('should return 400 for duration less than 30', async () => {
      const date = getFutureMonday();

      await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4, duration: 15 })
        .expect(400);
    });

    it('should return 400 for duration greater than 240', async () => {
      const date = getFutureMonday();

      await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4, duration: 300 })
        .expect(400);
    });
  });

  describe('Caching behavior', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    it('should use cached response on second request', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant as any);
      const date = getFutureMonday();

      // First request
      await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(200);

      // Set up cache hit
      const cachedResponse = {
        restaurantId,
        date,
        partySize: 4,
        slots: [],
      };
      redisService.getJson.mockResolvedValue(cachedResponse);

      // Second request should hit cache
      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(200);

      expect(response.body).toEqual(cachedResponse);
    });
  });

  describe('Error handling', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    it('should return proper error structure for validation errors', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date: 'invalid', partySize: 'abc' })
        .expect(400);

      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('statusCode', 400);
    });

    it('should return proper error structure for not found', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(null);
      const date = getFutureMonday();

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(404);

      expect(response.body).toHaveProperty('code');
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('Slot hold/release endpoints', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';
    const slotStart = '2024-03-15T18:00:00.000Z';

    beforeEach(() => {
      // Add mock methods for slot holding
      (redisService as any).acquireSlotLock = jest.fn();
      (redisService as any).releaseSlotLock = jest.fn();
      (redisService as any).isSlotLocked = jest.fn();
    });

    describe('POST /api/v1/availability/:restaurantId/hold', () => {
      it('should successfully hold a slot', async () => {
        (redisService as any).acquireSlotLock.mockResolvedValue(true);

        const response = await request(app.getHttpServer())
          .post(`/api/v1/availability/${restaurantId}/hold`)
          .send({ slotStart })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.restaurantId).toBe(restaurantId);
        expect(response.body.slotStart).toBe(slotStart);
        expect(response.body.expiresAt).toBeDefined();
      });

      it('should return 409 when slot is already held', async () => {
        (redisService as any).acquireSlotLock.mockResolvedValue(false);

        const response = await request(app.getHttpServer())
          .post(`/api/v1/availability/${restaurantId}/hold`)
          .send({ slotStart })
          .expect(409);

        expect(response.body.code).toBe('SLOT_ALREADY_HELD');
        expect(response.body.details.restaurantId).toBe(restaurantId);
        expect(response.body.details.slotStart).toBe(slotStart);
      });

      it('should accept custom TTL', async () => {
        (redisService as any).acquireSlotLock.mockResolvedValue(true);

        const response = await request(app.getHttpServer())
          .post(`/api/v1/availability/${restaurantId}/hold`)
          .send({ slotStart, ttlSeconds: 300 })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect((redisService as any).acquireSlotLock).toHaveBeenCalledWith(
          restaurantId,
          slotStart,
          300,
        );
      });

      it('should return 400 for invalid slotStart format', async () => {
        await request(app.getHttpServer())
          .post(`/api/v1/availability/${restaurantId}/hold`)
          .send({ slotStart: 'invalid-date' })
          .expect(400);
      });

      it('should return 400 for missing slotStart', async () => {
        await request(app.getHttpServer())
          .post(`/api/v1/availability/${restaurantId}/hold`)
          .send({})
          .expect(400);
      });

      it('should return 400 for TTL less than 60', async () => {
        await request(app.getHttpServer())
          .post(`/api/v1/availability/${restaurantId}/hold`)
          .send({ slotStart, ttlSeconds: 30 })
          .expect(400);
      });

      it('should return 400 for TTL greater than 600', async () => {
        await request(app.getHttpServer())
          .post(`/api/v1/availability/${restaurantId}/hold`)
          .send({ slotStart, ttlSeconds: 1000 })
          .expect(400);
      });
    });

    describe('DELETE /api/v1/availability/:restaurantId/hold', () => {
      it('should successfully release a slot', async () => {
        (redisService as any).releaseSlotLock.mockResolvedValue(undefined);

        const response = await request(app.getHttpServer())
          .delete(`/api/v1/availability/${restaurantId}/hold`)
          .send({ slotStart })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Slot hold released successfully');
      });

      it('should return 400 for missing slotStart', async () => {
        await request(app.getHttpServer())
          .delete(`/api/v1/availability/${restaurantId}/hold`)
          .send({})
          .expect(400);
      });
    });

    describe('GET /api/v1/availability/:restaurantId/hold/status', () => {
      it('should return held status when slot is held', async () => {
        (redisService as any).isSlotLocked.mockResolvedValue(true);

        const response = await request(app.getHttpServer())
          .get(`/api/v1/availability/${restaurantId}/hold/status`)
          .query({ slotStart })
          .expect(200);

        expect(response.body.isHeld).toBe(true);
        expect(response.body.restaurantId).toBe(restaurantId);
        expect(response.body.slotStart).toBe(slotStart);
      });

      it('should return not held status when slot is available', async () => {
        (redisService as any).isSlotLocked.mockResolvedValue(false);

        const response = await request(app.getHttpServer())
          .get(`/api/v1/availability/${restaurantId}/hold/status`)
          .query({ slotStart })
          .expect(200);

        expect(response.body.isHeld).toBe(false);
      });
    });
  });

  describe('Advance booking validation', () => {
    const restaurantId = '550e8400-e29b-41d4-a716-446655440000';

    it('should return 400 for date too far in advance', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant as any);

      // mockRestaurant has advanceBookingDays: 30
      const today = new Date();
      const tooFarDate = new Date(today);
      tooFarDate.setDate(today.getDate() + 35); // 35 days exceeds 30
      const date = tooFarDate.toISOString().split('T')[0];

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(400);

      expect(response.body.code).toBe('DATE_TOO_FAR_ADVANCE');
      expect(response.body.details).toHaveProperty('maxBookingDate');
      expect(response.body.details).toHaveProperty('advanceBookingDays', 30);
    });

    it('should allow booking within advance booking window', async () => {
      prismaService.restaurant.findUnique.mockResolvedValue(mockRestaurant as any);

      // Book for 20 days in advance (within 30 day limit)
      const today = new Date();
      const futureDate = new Date(today);
      futureDate.setDate(today.getDate() + 20);

      // Ensure it's not a Sunday (closed day)
      while (futureDate.getDay() === 0) {
        futureDate.setDate(futureDate.getDate() + 1);
      }

      const date = futureDate.toISOString().split('T')[0];

      const response = await request(app.getHttpServer())
        .get(`/api/v1/availability/${restaurantId}`)
        .query({ date, partySize: 4 })
        .expect(200);

      expect(response.body.date).toBe(date);
    });
  });
});
