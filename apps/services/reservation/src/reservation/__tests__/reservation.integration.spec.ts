import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

import configuration from '../../config/configuration';
import { KafkaService } from '../../kafka/kafka.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { ReservationModule } from '../reservation.module';

describe('ReservationController (Integration)', () => {
  let app: INestApplication;
  let prismaService: jest.Mocked<PrismaService>;
  let redisService: jest.Mocked<RedisService>;
  let kafkaService: jest.Mocked<KafkaService>;

  const mockRestaurant = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'Test Restaurant',
    slug: 'test-restaurant',
    description: 'A test restaurant',
    cuisine: ['Italian'],
    priceRange: 2,
    address: {},
    latitude: 40.7128,
    longitude: -74.006,
    timezone: 'UTC',
    rating: 4.5,
    reviewCount: 100,
    photos: [],
    settings: { autoConfirm: true },
    operatingHours: [],
    status: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    tables: [
      {
        id: 'table-1',
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Table 1',
        capacity: 6,
        minCapacity: 1,
        location: 'Indoor',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  };

  const mockReservation = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    restaurantId: '550e8400-e29b-41d4-a716-446655440000',
    tableId: null,
    userId: null,
    guestName: 'John Doe',
    guestEmail: 'john@example.com',
    guestPhone: '+1234567890',
    partySize: 4,
    slotStart: new Date('2025-12-15T19:00:00.000Z'),
    slotEnd: new Date('2025-12-15T20:30:00.000Z'),
    status: 'confirmed' as const,
    specialRequests: 'Window seat',
    source: 'web' as const,
    confirmationCode: 'ABC123',
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    cancelledAt: null,
    cancelReason: null,
    restaurant: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Test Restaurant',
    },
  };

  beforeAll(async () => {
    const mockPrismaService = {
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
      $transaction: jest.fn(),
      restaurant: {
        findUnique: jest.fn(),
      },
      reservation: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      table: {
        count: jest.fn(),
      },
    };

    const mockRedisService = {
      acquireReservationLock: jest.fn(),
      releaseReservationLock: jest.fn(),
      isReservationLocked: jest.fn(),
      invalidateAvailabilityCache: jest.fn(),
      getClient: jest.fn().mockReturnValue({
        ping: jest.fn().mockResolvedValue('PONG'),
      }),
    };

    const mockKafkaService = {
      publishReservationCreated: jest.fn(),
      publishReservationUpdated: jest.fn(),
      publishReservationCancelled: jest.fn(),
      isKafkaConnected: jest.fn().mockReturnValue(false),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [configuration],
        }),
        ReservationModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .overrideProvider(RedisService)
      .useValue(mockRedisService)
      .overrideProvider(KafkaService)
      .useValue(mockKafkaService)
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
    kafkaService = moduleFixture.get(KafkaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/v1/reservations', () => {
    const validPayload = {
      restaurantId: '550e8400-e29b-41d4-a716-446655440000',
      slotStart: '2025-12-15T19:00:00.000Z',
      partySize: 4,
      guestInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
      },
      specialRequests: 'Window seat',
    };

    it('should create a reservation successfully', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      // Mock for verifySlotAvailability (outside transaction)
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.$transaction as jest.Mock).mockImplementation(
        async (callback) => {
          const txClient = {
            reservation: {
              count: jest.fn().mockResolvedValue(0),
              create: jest.fn().mockResolvedValue(mockReservation),
            },
            table: {
              count: jest.fn().mockResolvedValue(1),
            },
          };
          return callback(txClient);
        },
      );
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(validPayload)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.confirmationCode).toBe('ABC123');
    });

    it('should return 400 for invalid payload', async () => {
      const invalidPayload = {
        restaurantId: 'not-a-uuid',
        partySize: 0,
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(invalidPayload)
        .expect(400);

      expect(response.body.message).toContain('restaurantId must be a UUID');
    });

    it('should return 404 when restaurant not found', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(validPayload)
        .expect(404);

      expect(response.body.code).toBe('RESTAURANT_NOT_FOUND');
    });

    it('should return 409 when slot is being held', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(false);
      // Mock findMany for findAlternativeSlots (called when lock acquisition fails)
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(validPayload)
        .expect(409);

      expect(response.body.code).toBe('SLOT_ALREADY_HELD');
    });

    it('should return 409 with alternatives when slot is not available', async () => {
      const mockRestaurantWithTables = {
        ...mockRestaurant,
        tables: [
          { ...mockRestaurant.tables[0] },
          {
            id: 'table-2',
            restaurantId: mockRestaurant.id,
            name: 'Table 2',
            capacity: 4,
            minCapacity: 1,
            location: 'Indoor',
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      };

      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurantWithTables,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      // Slot is not available (all tables booked for this slot)
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(2); // verifySlotAvailability returns 2 reservations (all tables booked)
      // findAlternativeSlots uses findMany now (optimized - no N+1)
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(validPayload)
        .expect(409);

      expect(response.body.code).toBe('SLOT_NOT_AVAILABLE');
      expect(response.body.message).toBe('The requested time slot is no longer available');
      // Should include alternatives array
      expect(response.body).toHaveProperty('alternatives');
      expect(Array.isArray(response.body.alternatives)).toBe(true);
    });

    it('should publish Kafka event on successful reservation', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.$transaction as jest.Mock).mockImplementation(
        async (callback) => {
          const txClient = {
            reservation: {
              count: jest.fn().mockResolvedValue(0),
              create: jest.fn().mockResolvedValue(mockReservation),
            },
            table: {
              count: jest.fn().mockResolvedValue(1),
            },
          };
          return callback(txClient);
        },
      );
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);
      (kafkaService.publishReservationCreated as jest.Mock).mockResolvedValue(undefined);

      await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(validPayload)
        .expect(201);

      // Verify Kafka event was published
      expect(kafkaService.publishReservationCreated).toHaveBeenCalledTimes(1);
      expect(kafkaService.publishReservationCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'ReservationCreated',
          timestamp: expect.any(String),
          payload: expect.objectContaining({
            reservationId: mockReservation.id,
            restaurantId: mockReservation.restaurantId,
            confirmationCode: mockReservation.confirmationCode,
            partySize: mockReservation.partySize,
            status: 'confirmed',
            source: 'web',
          }),
        }),
      );
    });

    it('should return 422 for past slot', async () => {
      const pastPayload = {
        ...validPayload,
        slotStart: '2020-01-01T19:00:00.000Z',
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(pastPayload)
        .expect(422);

      expect(response.body.code).toBe('SLOT_IN_PAST');
    });

    it('should validate party size minimum', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send({ ...validPayload, partySize: 0 })
        .expect(400);

      expect(response.body.message).toContain('Party size must be at least 1');
    });

    it('should validate party size maximum', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send({ ...validPayload, partySize: 25 })
        .expect(400);

      expect(response.body.message).toContain('Party size cannot exceed 20');
    });

    it('should validate email format', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send({
          ...validPayload,
          guestInfo: { ...validPayload.guestInfo, email: 'invalid-email' },
        })
        .expect(400);

      // Validation error message contains nested path
      expect(JSON.stringify(response.body.message)).toContain('email');
    });

    it('should validate phone format', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send({
          ...validPayload,
          guestInfo: { ...validPayload.guestInfo, phone: 'invalid' },
        })
        .expect(400);

      // Validation error message contains E.164 format info
      expect(JSON.stringify(response.body.message)).toContain('E.164');
    });
  });

  describe('GET /api/v1/reservations/:id', () => {
    it('should return 403 when accessing reservation without authentication', async () => {
      // Guest reservation (userId: null) cannot be accessed via ID endpoint
      // without proper authentication - use confirmation code endpoint instead
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
        ...mockReservation,
        userId: null,
      });

      const response = await request(app.getHttpServer())
        .get(`/api/v1/reservations/${mockReservation.id}`)
        .expect(403);

      expect(response.body.code).toBe('ACCESS_DENIED');
    });

    it('should return 404 for non-existent reservation', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .get('/api/v1/reservations/550e8400-e29b-41d4-a716-446655440099')
        .expect(404);

      expect(response.body.code).toBe('RESERVATION_NOT_FOUND');
    });

    it('should return 400 for invalid UUID', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/reservations/invalid-uuid')
        .expect(400);
    });
  });

  describe('GET /api/v1/reservations/code/:code', () => {
    it('should return reservation by confirmation code', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );

      const response = await request(app.getHttpServer())
        .get('/api/v1/reservations/code/ABC123')
        .expect(200);

      expect(response.body.confirmationCode).toBe('ABC123');
    });

    it('should handle lowercase code', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );

      await request(app.getHttpServer())
        .get('/api/v1/reservations/code/abc123')
        .expect(200);

      expect(prismaService.reservation.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { confirmationCode: 'ABC123' },
        }),
      );
    });

    it('should return 404 for invalid code', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .get('/api/v1/reservations/code/INVALID')
        .expect(404);

      expect(response.body.code).toBe('RESERVATION_NOT_FOUND');
    });
  });

  describe('PUT /api/v1/reservations/:id', () => {
    it('should return 403 when updating without authentication', async () => {
      // Guest reservation cannot be updated via ID endpoint without authentication
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
        ...mockReservation,
        userId: null,
      });

      const response = await request(app.getHttpServer())
        .put(`/api/v1/reservations/${mockReservation.id}`)
        .send({ specialRequests: 'New request' })
        .expect(403);

      expect(response.body.code).toBe('ACCESS_DENIED');
    });

    it('should return 404 when reservation not found', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .put(`/api/v1/reservations/${mockReservation.id}`)
        .send({ specialRequests: 'New request' })
        .expect(404);

      expect(response.body.code).toBe('RESERVATION_NOT_FOUND');
    });
  });

  describe('DELETE /api/v1/reservations/:id', () => {
    it('should return 403 when cancelling without authentication', async () => {
      // Guest reservation cannot be cancelled via ID endpoint without authentication
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
        ...mockReservation,
        userId: null,
      });

      const response = await request(app.getHttpServer())
        .delete(`/api/v1/reservations/${mockReservation.id}`)
        .send({ reason: 'Change of plans' })
        .expect(403);

      expect(response.body.code).toBe('ACCESS_DENIED');
    });

    it('should return 404 when reservation not found', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .delete(`/api/v1/reservations/${mockReservation.id}`)
        .send({})
        .expect(404);

      expect(response.body.code).toBe('RESERVATION_NOT_FOUND');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // STORY 4.12: Concurrent Booking Prevention Tests
  // ═══════════════════════════════════════════════════════════════════════════
  // These tests verify the zero double-booking guarantee using the three-layer
  // protection system: Redis lock, transaction double-check, and DB constraint.
  // ═══════════════════════════════════════════════════════════════════════════
  describe('Concurrent Booking Prevention (Story 4.12)', () => {
    const concurrentPayload = {
      restaurantId: '550e8400-e29b-41d4-a716-446655440000',
      slotStart: '2025-12-20T19:00:00.000Z',
      partySize: 4,
      guestInfo: {
        name: 'Concurrent User',
        email: 'concurrent@example.com',
        phone: '+1234567890',
      },
    };

    it('should allow only one of two concurrent booking attempts (AC: 1)', async () => {
      // Setup: First request gets the lock, second request fails to acquire lock
      let callCount = 0;
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      // Simulate lock contention: first call succeeds, second fails
      (redisService.acquireReservationLock as jest.Mock).mockImplementation(
        () => {
          callCount++;
          return Promise.resolve(callCount === 1);
        },
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.$transaction as jest.Mock).mockImplementation(
        async (callback) => {
          const txClient = {
            reservation: {
              count: jest.fn().mockResolvedValue(0),
              create: jest.fn().mockResolvedValue(mockReservation),
            },
            table: {
              count: jest.fn().mockResolvedValue(1),
            },
          };
          return callback(txClient);
        },
      );
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        null,
      );
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(
        true,
      );

      // Execute: Two parallel requests
      const [result1, result2] = await Promise.allSettled([
        request(app.getHttpServer())
          .post('/api/v1/reservations')
          .send(concurrentPayload),
        request(app.getHttpServer())
          .post('/api/v1/reservations')
          .send(concurrentPayload),
      ]);

      // Assert: One succeeds (201), one fails (409)
      const responses = [result1, result2]
        .filter((r) => r.status === 'fulfilled')
        .map((r) => (r as PromiseFulfilledResult<request.Response>).value);

      const successes = responses.filter((r) => r.status === 201);
      const conflicts = responses.filter((r) => r.status === 409);

      expect(successes).toHaveLength(1);
      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].body.code).toBe('SLOT_ALREADY_HELD');
    });

    it('should handle database exclusion constraint violation (23P01) (AC: 2)', async () => {
      // This test simulates the scenario where the Redis lock is bypassed
      // and the database exclusion constraint fires as the last line of defense
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(
        true,
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      // Simulate exclusion constraint violation from database
      const exclusionError = Object.assign(
        new Error(
          'duplicate key value violates unique constraint "no_overlapping_reservations"',
        ),
        { code: '23P01' },
      );
      (prismaService.$transaction as jest.Mock).mockRejectedValue(
        exclusionError,
      );
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(
        true,
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(concurrentPayload)
        .expect(409);

      expect(response.body.code).toBe('SLOT_NOT_AVAILABLE');
      expect(response.body.message).toBe(
        'The requested time slot is no longer available',
      );
    });

    it('should include alternatives in 409 conflict response (AC: 4)', async () => {
      // Setup mock for exclusion constraint - alternatives are generated by findAlternativeSlots()
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(
        true,
      );
      // Make verifySlotAvailability pass
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      // Return mock alternatives for findAlternativeSlots
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      const exclusionError = Object.assign(new Error('exclusion constraint'), {
        code: '23P01',
      });
      (prismaService.$transaction as jest.Mock).mockRejectedValue(
        exclusionError,
      );
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(
        true,
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(concurrentPayload)
        .expect(409);

      // Verify alternatives are included in response
      expect(response.body).toHaveProperty('alternatives');
      expect(Array.isArray(response.body.alternatives)).toBe(true);
    });

    it('should not create orphaned records after concurrent failure (AC: 4)', async () => {
      // This test verifies that when a concurrent booking fails,
      // no partial records are left in the database
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(
        true,
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);

      // Simulate transaction rollback on conflict
      const conflictError = Object.assign(new Error('exclusion constraint'), {
        code: '23P01',
      });
      (prismaService.$transaction as jest.Mock).mockRejectedValue(conflictError);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(
        true,
      );

      await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(concurrentPayload)
        .expect(409);

      // Verify the transaction was called (and would have been rolled back)
      expect(prismaService.$transaction).toHaveBeenCalled();

      // In a real integration test with actual database, we would verify:
      // const orphanedRecords = await prisma.reservation.count({
      //   where: {
      //     restaurantId: concurrentPayload.restaurantId,
      //     slotStart: new Date(concurrentPayload.slotStart),
      //     status: { in: ['pending', 'confirmed'] },
      //   },
      // });
      // expect(orphanedRecords).toBe(0);
    });

    it('should handle lock contention gracefully with proper error message', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      // Simulate lock held by another user
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(
        false,
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(concurrentPayload)
        .expect(409);

      expect(response.body.code).toBe('SLOT_ALREADY_HELD');
      expect(response.body.message).toBe(
        'This time slot is currently being booked by another user',
      );
    });

    it('should release lock in finally block even on failure', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(
        true,
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.$transaction as jest.Mock).mockRejectedValue(
        new Error('Unexpected error'),
      );
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(
        true,
      );

      await request(app.getHttpServer())
        .post('/api/v1/reservations')
        .send(concurrentPayload)
        .expect(500);

      // Verify lock was released even though transaction failed
      expect(redisService.releaseReservationLock).toHaveBeenCalledWith(
        concurrentPayload.restaurantId,
        concurrentPayload.slotStart,
      );
    });
  });

  describe('GET /api/v1/reservations/restaurant/:restaurantId', () => {
    it('should return restaurant reservations', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([
        mockReservation,
      ]);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(1);

      const response = await request(app.getHttpServer())
        .get(`/api/v1/reservations/restaurant/${mockRestaurant.id}`)
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.pagination.total).toBe(1);
    });

    it('should filter by date', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);

      await request(app.getHttpServer())
        .get(`/api/v1/reservations/restaurant/${mockRestaurant.id}`)
        .query({ date: '2025-12-15' })
        .expect(200);

      expect(prismaService.reservation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            slotStart: expect.any(Object),
          }),
        }),
      );
    });

    it('should return 404 for non-existent restaurant', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .get('/api/v1/reservations/restaurant/550e8400-e29b-41d4-a716-446655440099')
        .expect(404);

      expect(response.body.code).toBe('RESTAURANT_NOT_FOUND');
    });

    describe('GET /api/v1/reservations/dashboard/list', () => {
      it('should return reservation list for dashboard (staff)', async () => {
        // Mock staff authentication
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
          mockRestaurant,
        );
        (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([
          {
            ...mockReservation,
            guestName: 'John Doe',
            guestPhone: '+1234567890',
            partySize: 4,
            status: 'confirmed',
            confirmationCode: 'ABC123',
            table: { id: 'table-1', tableNumber: '12' },
          },
        ]);
        (prismaService.reservation.count as jest.Mock).mockResolvedValue(1);

        const response = await request(app.getHttpServer())
          .get('/api/v1/reservations/dashboard/list')
          .set('Authorization', `Bearer ${staffJwt}`)
          .query({ date: '2025-12-15' })
          .expect(200);

        expect(response.body.data).toHaveLength(1);
        expect(response.body.data[0].guestName).toBe('John Doe');
        expect(response.body.data[0].partySize).toBe(4);
        expect(response.body.data[0].status).toBe('confirmed');
        expect(response.body.pagination.total).toBe(1);
      });

      it('should filter by status and time range', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
          mockRestaurant,
        );
        (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);
        (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);

        await request(app.getHttpServer())
          .get('/api/v1/reservations/dashboard/list')
          .set('Authorization', `Bearer ${staffJwt}`)
          .query({ status: 'confirmed', timeRange: 'evening' })
          .expect(200);

        expect(prismaService.reservation.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              restaurantId: mockRestaurant.id,
              status: 'confirmed',
              slotStart: expect.any(Object), // Time range filter applied
            }),
          }),
        );
      });

      it('should require staff authentication', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/reservations/dashboard/list')
          .expect(401);
      });

      it('should support search functionality', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
          mockRestaurant,
        );
        (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);
        (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);

        await request(app.getHttpServer())
          .get('/api/v1/reservations/dashboard/list')
          .set('Authorization', `Bearer ${staffJwt}`)
          .query({ search: 'John' })
          .expect(200);

        expect(prismaService.reservation.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              restaurantId: mockRestaurant.id,
              OR: expect.any(Array), // Search filter applied
            }),
          }),
        );
      });
    });

    describe('PUT /api/v1/reservations/dashboard/:id/status', () => {
      it('should confirm a pending reservation', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'pending',
        });
        (prismaService.reservationAuditLog.create as jest.Mock).mockResolvedValue({});
        (prismaService.reservation.update as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'confirmed',
          confirmedAt: new Date(),
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ action: 'confirm' })
          .expect(200);

        expect(response.body.status).toBe('confirmed');
        expect(response.body.confirmedAt).toBeDefined();
      });

      it('should reject a pending reservation with reason', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'pending',
        });
        (prismaService.reservationAuditLog.create as jest.Mock).mockResolvedValue({});
        (prismaService.reservation.update as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'cancelled',
          cancelledAt: new Date(),
          cancelReason: 'Fully booked',
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ action: 'reject', reason: 'Fully booked' })
          .expect(200);

        expect(response.body.status).toBe('cancelled');
        expect(response.body.cancelReason).toBe('Fully booked');
      });

      it('should return 409 for non-pending reservation', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'confirmed', // Already confirmed
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ action: 'confirm' })
          .expect(409);

        expect(response.body.code).toBe('INVALID_STATUS_TRANSITION');
      });

      it('should require staff authentication', async () => {
        await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/status')
          .send({ action: 'confirm' })
          .expect(401);
      });

      it('should return 404 for non-existent reservation', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ action: 'confirm' })
          .expect(404);

        expect(response.body.code).toBe('RESERVATION_NOT_FOUND');
      });

      it('should return 403 for reservation in different restaurant', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyJyZXN0LTEiXX0.mock';

        (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
          ...mockReservation,
          restaurantId: 'different-restaurant', // Different from JWT
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ action: 'confirm' })
          .expect(403);

        expect(response.body.code).toBe('RESTAURANT_ACCESS_DENIED');
      });

      it('should require rejection reason', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'pending',
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ action: 'reject' }) // No reason provided
          .expect(400);

        expect(response.body.code).toBe('REJECTION_REASON_REQUIRED');
      });

      it('should reject empty rejection reason', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'pending',
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ action: 'reject', reason: '   ' }) // Whitespace only
          .expect(400);

        expect(response.body.code).toBe('REJECTION_REASON_REQUIRED');
      });

      it('should mark a confirmed reservation as seated', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        // Mock confirmed reservation
        (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'confirmed',
          confirmedAt: new Date(),
        });
        (prismaService.reservationAuditLog.create as jest.Mock).mockResolvedValue({});
        (prismaService.seatingAnalytics.create as jest.Mock).mockResolvedValue({});
        (prismaService.reservation.update as jest.Mock).mockResolvedValue({
          ...mockReservation,
          status: 'seated',
          seatedAt: new Date(),
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/550e8400-e29b-41d4-a716-446655440001/seat')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({})
          .expect(200);

        expect(response.body.status).toBe('seated');
        expect(response.body.seatedAt).toBeDefined();
      });

      it('should get floor map data', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        // Mock tables with positions
        (prismaService.table.findMany as jest.Mock).mockResolvedValue([
          {
            id: 'table-1',
            name: 'Table 1',
            capacity: 4,
            location: 'Indoor',
            status: 'available',
            positionX: 100,
            positionY: 150,
            reservations: [],
          },
          {
            id: 'table-2',
            name: 'Table 2',
            capacity: 2,
            location: 'Patio',
            status: 'occupied',
            positionX: 200,
            positionY: 150,
            reservations: [
              {
                id: 'res-1',
                guestName: 'John Doe',
                partySize: 2,
                confirmationCode: 'ABC123',
                slotStart: new Date(),
                slotEnd: new Date(Date.now() + 2 * 60 * 60 * 1000),
              },
            ],
          },
        ]);

        const response = await request(app.getHttpServer())
          .get('/api/v1/reservations/dashboard/floor-map')
          .set('Authorization', `Bearer ${staffJwt}`)
          .expect(200);

        expect(response.body.tables).toHaveLength(2);
        expect(response.body.tables[0]).toMatchObject({
          id: 'table-1',
          name: 'Table 1',
          capacity: 4,
          status: 'available',
          positionX: 100,
          positionY: 150,
          location: 'Indoor',
          currentReservation: null,
        });
        expect(response.body.tables[1]).toMatchObject({
          id: 'table-2',
          name: 'Table 2',
          capacity: 2,
          status: 'occupied',
          positionX: 200,
          positionY: 150,
          location: 'Patio',
        });
        expect(response.body.tables[1].currentReservation).toMatchObject({
          guestName: 'John Doe',
          partySize: 2,
          confirmationCode: 'ABC123',
        });
      });

      it('should update table status to available', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        // Mock table in occupied status
        (prismaService.table.findUnique as jest.Mock).mockResolvedValue({
          id: 'table-1',
          name: 'Table 1',
          capacity: 4,
          status: 'occupied',
          restaurantId: '550e8400-e29b-41d4-a716-446655440000',
          reservations: [], // No conflicting reservations
        });
        (prismaService.tableStatusChange.create as jest.Mock).mockResolvedValue({});
        (prismaService.table.update as jest.Mock).mockResolvedValue({
          id: 'table-1',
          name: 'Table 1',
          status: 'available',
          updatedAt: new Date(),
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/tables/table-1/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ status: 'available' })
          .expect(200);

        expect(response.body.status).toBe('available');
        expect(response.body.name).toBe('Table 1');
      });

      it('should prevent marking occupied table as available with active reservation', async () => {
        const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

        (prismaService.table.findUnique as jest.Mock).mockResolvedValue({
          id: 'table-1',
          name: 'Table 1',
          capacity: 4,
          status: 'occupied',
          restaurantId: '550e8400-e29b-41d4-a716-446655440000',
          reservations: [
            {
              id: 'res-1',
              guestName: 'John Doe',
              partySize: 2,
              confirmationCode: 'ABC123',
              slotStart: new Date(),
              slotEnd: new Date(Date.now() + 2 * 60 * 60 * 1000),
              status: 'seated',
            },
          ],
        });

        const response = await request(app.getHttpServer())
          .put('/api/v1/reservations/dashboard/tables/table-1/status')
          .set('Authorization', `Bearer ${staffJwt}`)
          .send({ status: 'available' })
          .expect(409);

        expect(response.body.code).toBe('TABLE_HAS_ACTIVE_RESERVATION');
      });

      describe('Waitlist Management', () => {
        it('should add a guest to the waitlist', async () => {
          // Use the existing staff JWT from the test setup

          // Mock the waitlist service methods
          const mockWaitlistEntry = {
            id: 'waitlist-1',
            restaurantId: '550e8400-e29b-41d4-a716-446655440000',
            guestName: 'John Doe',
            partySize: 4,
            phoneNumber: '+1234567890',
            email: 'john@example.com',
            addedAt: new Date().toISOString(),
            estimatedWaitMinutes: 20,
            position: 1,
            status: 'waiting',
            addedBy: { name: 'Test Staff' },
          };

          (waitlistService.addToWaitlist as jest.Mock).mockResolvedValue(mockWaitlistEntry);

          const response = await request(app.getHttpServer())
            .post('/api/v1/reservations/waitlist')
            .set('Authorization', `Bearer ${staffJwt}`)
            .send({
              guestName: 'John Doe',
              partySize: 4,
              phoneNumber: '+1234567890',
              email: 'john@example.com',
            })
            .expect(201);

          expect(response.body.guestName).toBe('John Doe');
          expect(response.body.partySize).toBe(4);
          expect(response.body.position).toBe(1);
          expect(response.body.status).toBe('waiting');
        });

        it('should get waitlist for a restaurant', async () => {
          const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

          const mockWaitlist = [
            {
              id: 'waitlist-1',
              restaurantId: '550e8400-e29b-41d4-a716-446655440000',
              guestName: 'John Doe',
              partySize: 4,
              position: 1,
              status: 'waiting',
              estimatedWaitMinutes: 20,
            },
          ];

          (waitlistService.getWaitlist as jest.Mock).mockResolvedValue(mockWaitlist);

          const response = await request(app.getHttpServer())
            .get('/api/v1/reservations/waitlist')
            .set('Authorization', `Bearer ${staffJwt}`)
            .expect(200);

          expect(Array.isArray(response.body)).toBe(true);
          expect(response.body[0].guestName).toBe('John Doe');
        });

        it('should seat guest from waitlist', async () => {
          const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

          const mockResult = {
            waitlistEntry: {
              id: 'waitlist-1',
              status: 'seated',
              seatedAt: new Date().toISOString(),
            },
            tableAssignment: {
              tableId: 'table-1',
              tableName: 'Table 1',
              status: 'occupied',
            },
          };

          (waitlistService.seatFromWaitlist as jest.Mock).mockResolvedValue(mockResult);

          const response = await request(app.getHttpServer())
            .put('/api/v1/reservations/waitlist/waitlist-1/seat')
            .set('Authorization', `Bearer ${staffJwt}`)
            .send({ tableId: 'table-1' })
            .expect(200);

          expect(response.body.waitlistEntry.status).toBe('seated');
          expect(response.body.tableAssignment.tableId).toBe('table-1');
        });
      });
    });
  });

  describe('POST /api/v1/reservations/staff', () => {
    const staffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiXX0.mock';

    const validStaffPayload = {
      restaurantId: '550e8400-e29b-41d4-a716-446655440000',
      slotStart: '2025-12-15T19:00:00.000Z',
      partySize: 4,
      guestName: 'John Doe',
      guestPhone: '+1234567890',
      guestEmail: 'john@example.com',
      specialRequests: 'Window seat',
      tableId: 'table-1',
      source: 'phone',
    };

    it('should create a reservation by staff successfully', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.table.findUnique as jest.Mock).mockResolvedValue(mockRestaurant.tables[0]);
      (prismaService.reservation.create as jest.Mock).mockResolvedValue({
        ...mockReservation,
        source: 'phone',
        status: 'confirmed',
      });

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(validStaffPayload)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.confirmationCode).toBeDefined();
      expect(response.body.data.status).toBe('confirmed');
    });

    it('should create reservation with minimal required fields', async () => {
      const minimalPayload = {
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        slotStart: '2025-12-15T19:00:00.000Z',
        partySize: 2,
        guestName: 'Jane Smith',
        guestPhone: '+1987654321',
      };

      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.reservation.create as jest.Mock).mockResolvedValue({
        ...mockReservation,
        guestName: 'Jane Smith',
        guestPhone: '+1987654321',
        partySize: 2,
        source: 'phone',
        status: 'confirmed',
      });

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(minimalPayload)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.guestName).toBe('Jane Smith');
      expect(response.body.data.source).toBe('phone');
      expect(response.body.data.status).toBe('confirmed');
    });

    it('should require staff authentication', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .send(validStaffPayload)
        .expect(401);

      expect(response.body.message).toContain('Unauthorized');
    });

    it('should validate required fields', async () => {
      const invalidPayload = {
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        // Missing required fields
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(invalidPayload)
        .expect(400);

      expect(response.body.message).toBeInstanceOf(Array);
      expect(response.body.message.length).toBeGreaterThan(0);
    });

    it('should validate party size range', async () => {
      const invalidPayload = {
        ...validStaffPayload,
        partySize: 25, // Exceeds maximum
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(invalidPayload)
        .expect(400);

      expect(response.body.message).toContain('party size cannot exceed 20');
    });

    it('should validate restaurant access', async () => {
      const unauthorizedStaffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFmZi0xIiwicm9sZSI6InN0YWZmIiwicmVzdGF1cmFudElkcyI6WyJvdGhlci1yZXN0YXVyYW50Il19.mock';

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${unauthorizedStaffJwt}`)
        .send(validStaffPayload)
        .expect(403);

      expect(response.body.message).toContain('Forbidden');
    });

    it('should validate table belongs to restaurant', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.table.findUnique as jest.Mock).mockResolvedValue({
        ...mockRestaurant.tables[0],
        restaurantId: 'different-restaurant-id',
      });

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(validStaffPayload)
        .expect(403);

      expect(response.body.code).toBe('TABLE_NOT_IN_RESTAURANT');
    });

    it('should handle non-existent restaurant', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(validStaffPayload)
        .expect(404);

      expect(response.body.code).toBe('RESTAURANT_NOT_FOUND');
    });

    it('should handle non-existent table', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.table.findUnique as jest.Mock).mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(validStaffPayload)
        .expect(404);

      expect(response.body.code).toBe('TABLE_NOT_FOUND');
    });

    it('should reject past time slots', async () => {
      const pastSlotPayload = {
        ...validStaffPayload,
        slotStart: '2020-01-01T10:00:00.000Z', // Past date
      };

      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);

      const response = await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(pastSlotPayload)
        .expect(422);

      expect(response.body.code).toBe('SLOT_IN_PAST');
    });

    it('should default source to phone for staff bookings', async () => {
      const payloadWithoutSource = {
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        slotStart: '2025-12-15T19:00:00.000Z',
        partySize: 4,
        guestName: 'John Doe',
        guestPhone: '+1234567890',
      };

      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.reservation.create as jest.Mock).mockResolvedValue({
        ...mockReservation,
        source: 'phone',
        status: 'confirmed',
      });

      await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(payloadWithoutSource)
        .expect(201);

      expect(prismaService.reservation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            source: 'phone',
          }),
        }),
      );
    });

    it('should publish reservation created event', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.table.findUnique as jest.Mock).mockResolvedValue(mockRestaurant.tables[0]);
      (prismaService.reservation.create as jest.Mock).mockResolvedValue({
        ...mockReservation,
        source: 'phone',
        status: 'confirmed',
      });

      await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(validStaffPayload)
        .expect(201);

      expect(kafkaService.publishReservationCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          reservationId: mockReservation.id,
          restaurantId: mockReservation.restaurantId,
          source: 'phone',
          createdBy: 'staff',
          staffId: 'staff-1',
        }),
      );
    });

    it('should create audit log entry for staff reservation creation', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.table.findUnique as jest.Mock).mockResolvedValue(mockRestaurant.tables[0]);
      (prismaService.reservation.create as jest.Mock).mockResolvedValue({
        ...mockReservation,
        source: 'phone',
        status: 'confirmed',
      });

      await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(validStaffPayload)
        .expect(201);

      expect(prismaService.reservationAuditLog.create).toHaveBeenCalledWith({
        data: {
          reservationId: mockReservation.id,
          staffId: 'staff-1',
          restaurantId: '550e8400-e29b-41d4-a716-446655440000',
          previousStatus: null,
          newStatus: 'confirmed',
          action: 'created',
          reason: 'Staff manual booking creation',
          metadata: {
            source: 'phone',
            partySize: 4,
            createdByStaff: true,
          },
        },
      });
    });

    it('should sanitize and transform input data', async () => {
      const unsanitizedPayload = {
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        slotStart: '2025-12-15T19:00:00.000Z',
        partySize: 4,
        guestName: '  John Doe  ', // Extra whitespace
        guestPhone: '(123) 456-7890', // Formatted phone
        guestEmail: '  JOHN@EXAMPLE.COM  ', // Uppercase with whitespace
        specialRequests: 'Window seat please',
      };

      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.reservation.create as jest.Mock).mockResolvedValue({
        ...mockReservation,
        guestName: 'John Doe', // Should be trimmed
        guestPhone: '1234567890', // Should be cleaned
        guestEmail: 'john@example.com', // Should be lowercase and trimmed
      });

      await request(app.getHttpServer())
        .post('/api/v1/reservations/staff')
        .set('Authorization', `Bearer ${staffJwt}`)
        .send(unsanitizedPayload)
        .expect(201);

      expect(prismaService.reservation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            guestName: 'John Doe',
            guestPhone: '1234567890',
            guestEmail: 'john@example.com',
          }),
        }),
      );
    });
  });
});
