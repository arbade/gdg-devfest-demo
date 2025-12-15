import {
  NotFoundException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';

import { MetricsService } from '../../common/metrics';
import { KafkaService } from '../../kafka/kafka.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { ReservationService } from '../reservation.service';

describe('ReservationService', () => {
  let service: ReservationService;
  let prismaService: jest.Mocked<PrismaService>;
  let redisService: jest.Mocked<RedisService>;
  let kafkaService: jest.Mocked<KafkaService>;
  let metricsService: jest.Mocked<MetricsService>;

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
        capacity: 4,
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
    userId: 'user-123',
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

  beforeEach(async () => {
    const mockPrismaService = {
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
      $transaction: jest.fn(),
    };

    const mockRedisService = {
      acquireReservationLock: jest.fn(),
      releaseReservationLock: jest.fn(),
      extendReservationLock: jest.fn(),
      isReservationLocked: jest.fn(),
      invalidateAvailabilityCache: jest.fn(),
      getClient: jest.fn().mockReturnValue({
        ttl: jest.fn().mockResolvedValue(-2), // Key doesn't exist
      }),
      setJson: jest.fn(),
      getJson: jest.fn(),
      del: jest.fn(),
    };

    const mockKafkaService = {
      publishReservationCreated: jest.fn(),
      publishReservationUpdated: jest.fn(),
      publishReservationCancelled: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: unknown) => defaultValue),
    };

    // Story 4.12: Mock MetricsService for conflict tracking
    const mockMetricsService = {
      logConflict: jest.fn(),
      incrementConflictCounter: jest.fn(),
      getConflictCount: jest.fn().mockReturnValue(0),
      resetCounters: jest.fn(),
      getAllMetrics: jest.fn().mockReturnValue({}),
    };

    const mockJwtService = {
      sign: jest.fn(),
      verify: jest.fn(),
      decode: jest.fn(),
      signAsync: jest.fn(),
      verifyAsync: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: MetricsService, useValue: mockMetricsService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<ReservationService>(ReservationService);
    prismaService = module.get(PrismaService);
    redisService = module.get(RedisService);
    kafkaService = module.get(KafkaService);
    metricsService = module.get(MetricsService);
  });

  describe('createReservation', () => {
    const createDto = {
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
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      // Mock $transaction to execute the callback with mock transaction client
      (prismaService.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const txClient = {
          reservation: {
            count: jest.fn().mockResolvedValue(0),
            create: jest.fn().mockResolvedValue(mockReservation),
          },
          table: {
            count: jest.fn().mockResolvedValue(1), // 1 eligible table
          },
        };
        return callback(txClient);
      });
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);
      (redisService.invalidateAvailabilityCache as jest.Mock).mockResolvedValue(undefined);
      (kafkaService.publishReservationCreated as jest.Mock).mockResolvedValue(undefined);

      const result = await service.createReservation(createDto);

      expect(result).toBeDefined();
      expect(result.confirmationCode).toBe('ABC123');
      expect(result.status).toBe('confirmed');
      expect(kafkaService.publishReservationCreated).toHaveBeenCalled();
      expect(redisService.releaseReservationLock).toHaveBeenCalled();
    });

    it('should throw ConflictException when lock cannot be acquired', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(false);
      // Mock findMany for findAlternativeSlots (called when lock acquisition fails)
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      await expect(service.createReservation(createDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw NotFoundException when restaurant not found', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.createReservation(createDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw UnprocessableEntityException for past slot', async () => {
      const pastDto = {
        ...createDto,
        slotStart: '2020-01-01T19:00:00.000Z',
      };

      await expect(service.createReservation(pastDto)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });

    it('should throw ConflictException when slot is not available', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(1); // All tables occupied
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      // Mock findMany for findAlternativeSlots (optimized N+1 fix)
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);
      // Mock $transaction to throw ConflictException when slot not available
      (prismaService.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const txClient = {
          reservation: {
            count: jest.fn().mockResolvedValue(1), // 1 overlapping reservation
          },
          table: {
            count: jest.fn().mockResolvedValue(1), // 1 eligible table (occupied)
          },
        };
        return callback(txClient);
      });
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      await expect(service.createReservation(createDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('getReservation', () => {
    it('should return reservation for owner', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );

      const result = await service.getReservation(
        mockReservation.id,
        'user-123',
        false,
      );

      expect(result.id).toBe(mockReservation.id);
    });

    it('should return reservation for staff', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );

      const result = await service.getReservation(
        mockReservation.id,
        'different-user',
        true, // isStaff
      );

      expect(result.id).toBe(mockReservation.id);
    });

    it('should throw ForbiddenException for non-owner', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );

      await expect(
        service.getReservation(mockReservation.id, 'different-user', false),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when not found', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.getReservation('non-existent', 'user-123', false),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getReservationByConfirmationCode', () => {
    it('should return reservation for valid code', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );

      const result = await service.getReservationByConfirmationCode('ABC123');

      expect(result.confirmationCode).toBe('ABC123');
    });

    it('should handle lowercase code', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );

      await service.getReservationByConfirmationCode('abc123');

      expect(prismaService.reservation.findUnique).toHaveBeenCalledWith({
        where: { confirmationCode: 'ABC123' },
        include: expect.any(Object),
      });
    });

    it('should throw NotFoundException for invalid code', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.getReservationByConfirmationCode('INVALID'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('cancelReservation', () => {
    it('should cancel reservation successfully', async () => {
      const cancelledReservation = {
        ...mockReservation,
        status: 'cancelled' as const,
        cancelledAt: new Date(),
        cancelReason: 'Change of plans',
      };

      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );
      (prismaService.reservation.update as jest.Mock).mockResolvedValue(
        cancelledReservation,
      );
      (redisService.invalidateAvailabilityCache as jest.Mock).mockResolvedValue(undefined);
      (kafkaService.publishReservationCancelled as jest.Mock).mockResolvedValue(undefined);

      const result = await service.cancelReservation(
        mockReservation.id,
        { reason: 'Change of plans' },
        'user-123',
        false,
      );

      expect(result.status).toBe('cancelled');
      expect(kafkaService.publishReservationCancelled).toHaveBeenCalled();
    });

    it('should throw UnprocessableEntityException for already cancelled', async () => {
      const cancelled = { ...mockReservation, status: 'cancelled' as const };
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(cancelled);

      await expect(
        service.cancelReservation(mockReservation.id, {}, 'user-123', false),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should throw UnprocessableEntityException for completed reservation', async () => {
      const completed = { ...mockReservation, status: 'completed' as const };
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(completed);

      await expect(
        service.cancelReservation(mockReservation.id, {}, 'user-123', false),
      ).rejects.toThrow(UnprocessableEntityException);
    });
  });

  describe('generateConfirmationCode', () => {
    it('should generate a 6-character code', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

      const code = await service.generateConfirmationCode();

      expect(code).toHaveLength(6);
      expect(code).toMatch(/^[A-Z0-9]+$/);
    });

    it('should not include confusing characters', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);

      const code = await service.generateConfirmationCode();

      expect(code).not.toMatch(/[O0I1]/);
    });

    it('should retry on collision', async () => {
      (prismaService.reservation.findUnique as jest.Mock)
        .mockResolvedValueOnce({ id: 'existing' })
        .mockResolvedValueOnce(null);

      const code = await service.generateConfirmationCode();

      expect(code).toHaveLength(6);
      expect(prismaService.reservation.findUnique).toHaveBeenCalledTimes(2);
    });

    it('should throw after max retries', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
        id: 'existing',
      });

      await expect(service.generateConfirmationCode()).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('verifySlotAvailability', () => {
    it('should return true when tables available', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);

      const result = await service.verifySlotAvailability(
        mockRestaurant.id,
        new Date('2025-12-15T19:00:00.000Z'),
        4,
      );

      expect(result).toBe(true);
    });

    it('should return false when all tables occupied', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(1);

      const result = await service.verifySlotAvailability(
        mockRestaurant.id,
        new Date('2025-12-15T19:00:00.000Z'),
        4,
      );

      expect(result).toBe(false);
    });

    it('should return false when no eligible tables', async () => {
      const restaurantNoTables = { ...mockRestaurant, tables: [] };
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        restaurantNoTables,
      );

      const result = await service.verifySlotAvailability(
        mockRestaurant.id,
        new Date('2025-12-15T19:00:00.000Z'),
        4,
      );

      expect(result).toBe(false);
    });

    it('should exclude specified reservation from count', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);

      await service.verifySlotAvailability(
        mockRestaurant.id,
        new Date('2025-12-15T19:00:00.000Z'),
        4,
        'exclude-id',
      );

      expect(prismaService.reservation.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { not: 'exclude-id' },
          }),
        }),
      );
    });
  });

  describe('getUserReservations', () => {
    it('should return paginated reservations', async () => {
      const reservations = [mockReservation];
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue(reservations);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(1);

      const result = await service.getUserReservations('user-123', {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(result.pagination.totalPages).toBe(1);
    });

    it('should filter by status', async () => {
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);

      await service.getUserReservations('user-123', {
        status: 'confirmed' as any,
        page: 1,
        limit: 10,
      });

      expect(prismaService.reservation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'confirmed',
          }),
        }),
      );
    });
  });

  describe('updateReservation', () => {
    it('should update reservation successfully', async () => {
      const updatedReservation = {
        ...mockReservation,
        specialRequests: 'New request',
      };

      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.reservation.update as jest.Mock).mockResolvedValue(
        updatedReservation,
      );
      (redisService.invalidateAvailabilityCache as jest.Mock).mockResolvedValue(undefined);
      (kafkaService.publishReservationUpdated as jest.Mock).mockResolvedValue(undefined);

      const result = await service.updateReservation(
        mockReservation.id,
        { specialRequests: 'New request' },
        'user-123',
        false,
      );

      expect(result.specialRequests).toBe('New request');
    });

    it('should throw when updating cancelled reservation', async () => {
      const cancelled = { ...mockReservation, status: 'cancelled' as const };
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(cancelled);

      await expect(
        service.updateReservation(
          mockReservation.id,
          { specialRequests: 'New request' },
          'user-123',
          false,
        ),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should check availability when changing slot', async () => {
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        mockReservation,
      );
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(1); // Slot occupied

      await expect(
        service.updateReservation(
          mockReservation.id,
          { slotStart: '2025-12-16T19:00:00.000Z' },
          'user-123',
          false,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ============================================
  // Slot Holding Tests (Story 4.4)
  // ============================================

  describe('holdSlot', () => {
    const futureSlotStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // Tomorrow

    it('should hold a slot successfully', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (redisService.setJson as jest.Mock).mockResolvedValue(undefined);

      const result = await service.holdSlot(
        mockRestaurant.id,
        futureSlotStart,
        4,
        'session-123',
      );

      expect(result.restaurantId).toBe(mockRestaurant.id);
      expect(result.slotStart).toBe(futureSlotStart);
      expect(result.partySize).toBe(4);
      expect(result.holdDurationSeconds).toBe(180); // 3 minutes
      expect(result.holdExpiresAt).toBeDefined();
      expect(redisService.acquireReservationLock).toHaveBeenCalledWith(
        mockRestaurant.id,
        futureSlotStart,
        180,
      );
    });

    it('should throw NotFoundException when restaurant not found', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.holdSlot(mockRestaurant.id, futureSlotStart, 4),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when no suitable tables', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue({
        ...mockRestaurant,
        tables: [], // No tables
      });

      await expect(
        service.holdSlot(mockRestaurant.id, futureSlotStart, 4),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException when slot not available', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(1); // All tables booked

      await expect(
        service.holdSlot(mockRestaurant.id, futureSlotStart, 4),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException when slot already held', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(false);

      await expect(
        service.holdSlot(mockRestaurant.id, futureSlotStart, 4),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw UnprocessableEntityException for past slot', async () => {
      const pastSlot = '2020-01-01T19:00:00.000Z';

      await expect(
        service.holdSlot(mockRestaurant.id, pastSlot, 4),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should store session info when provided', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (redisService.setJson as jest.Mock).mockResolvedValue(undefined);

      await service.holdSlot(mockRestaurant.id, futureSlotStart, 4, 'my-session');

      expect(redisService.setJson).toHaveBeenCalledWith(
        expect.stringContaining('hold:info:'),
        expect.objectContaining({ sessionId: 'my-session', partySize: 4 }),
        180,
      );
    });
  });

  describe('releaseSlot', () => {
    const slotStart = '2025-12-15T19:00:00.000Z';
    const sessionId = 'session-owner-123';

    it('should release a held slot when session owns it', async () => {
      (redisService.getJson as jest.Mock).mockResolvedValue({ sessionId: sessionId });
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);
      (redisService.del as jest.Mock).mockResolvedValue(undefined);

      const result = await service.releaseSlot(mockRestaurant.id, slotStart, sessionId);

      expect(result).toBe(true);
      expect(redisService.releaseReservationLock).toHaveBeenCalledWith(
        mockRestaurant.id,
        slotStart,
      );
      expect(redisService.del).toHaveBeenCalled();
    });

    it('should return false when no hold exists', async () => {
      (redisService.getJson as jest.Mock).mockResolvedValue(null);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(false);

      const result = await service.releaseSlot(mockRestaurant.id, slotStart, sessionId);

      expect(result).toBe(false);
      expect(redisService.del).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when session does not own the hold', async () => {
      (redisService.getJson as jest.Mock).mockResolvedValue({ sessionId: 'other-session' });

      await expect(
        service.releaseSlot(mockRestaurant.id, slotStart, sessionId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('extendSlotHold', () => {
    const slotStart = '2025-12-15T19:00:00.000Z';
    const sessionId = 'session-owner-123';

    it('should extend hold when session owns it', async () => {
      (redisService.getJson as jest.Mock).mockResolvedValue({ sessionId: sessionId });
      (redisService.extendReservationLock as jest.Mock).mockResolvedValue(true);
      (redisService.setJson as jest.Mock).mockResolvedValue(undefined);

      const result = await service.extendSlotHold(mockRestaurant.id, slotStart, sessionId, 60);

      expect(result).toBe(true);
      expect(redisService.extendReservationLock).toHaveBeenCalledWith(
        mockRestaurant.id,
        slotStart,
        60,
      );
      expect(redisService.setJson).toHaveBeenCalledWith(
        `hold:info:${mockRestaurant.id}:${slotStart}`,
        expect.objectContaining({ sessionId: sessionId, extendedAt: expect.any(String) }),
        60,
      );
    });

    it('should return false when no hold exists', async () => {
      (redisService.getJson as jest.Mock).mockResolvedValue(null);

      const result = await service.extendSlotHold(mockRestaurant.id, slotStart, sessionId, 60);

      expect(result).toBe(false);
      expect(redisService.extendReservationLock).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when session does not own the hold', async () => {
      (redisService.getJson as jest.Mock).mockResolvedValue({ sessionId: 'other-session' });

      await expect(
        service.extendSlotHold(mockRestaurant.id, slotStart, sessionId, 60),
      ).rejects.toThrow(ForbiddenException);

      expect(redisService.extendReservationLock).not.toHaveBeenCalled();
    });

    it('should use default 60 seconds when additionalSeconds not provided', async () => {
      (redisService.getJson as jest.Mock).mockResolvedValue({ sessionId: sessionId });
      (redisService.extendReservationLock as jest.Mock).mockResolvedValue(true);
      (redisService.setJson as jest.Mock).mockResolvedValue(undefined);

      await service.extendSlotHold(mockRestaurant.id, slotStart, sessionId);

      expect(redisService.extendReservationLock).toHaveBeenCalledWith(
        mockRestaurant.id,
        slotStart,
        60, // default
      );
    });

    it('should return false when Redis extension fails', async () => {
      (redisService.getJson as jest.Mock).mockResolvedValue({ sessionId: sessionId });
      (redisService.extendReservationLock as jest.Mock).mockResolvedValue(false);

      const result = await service.extendSlotHold(mockRestaurant.id, slotStart, sessionId, 60);

      expect(result).toBe(false);
      // setJson should not be called if extension failed
      expect(redisService.setJson).not.toHaveBeenCalledWith(
        expect.stringContaining('hold:info'),
        expect.anything(),
        expect.anything(),
      );
    });
  });

  describe('getSlotHoldStatus', () => {
    const slotStart = '2025-12-15T19:00:00.000Z';

    it('should return held status when slot is locked', async () => {
      (redisService.getClient as jest.Mock).mockReturnValue({
        ttl: jest.fn().mockResolvedValue(120), // 2 minutes remaining
      });
      (redisService.getJson as jest.Mock).mockResolvedValue({ sessionId: 'session-123' });

      const result = await service.getSlotHoldStatus(
        mockRestaurant.id,
        slotStart,
        'session-123',
      );

      expect(result.isHeld).toBe(true);
      expect(result.remainingSeconds).toBe(120);
      expect(result.isOwnHold).toBe(true);
      expect(result.expiresAt).toBeDefined();
    });

    it('should return not held when no lock exists', async () => {
      (redisService.getClient as jest.Mock).mockReturnValue({
        ttl: jest.fn().mockResolvedValue(-2), // Key doesn't exist
      });

      const result = await service.getSlotHoldStatus(mockRestaurant.id, slotStart);

      expect(result.isHeld).toBe(false);
      expect(result.isOwnHold).toBe(false);
      expect(result.remainingSeconds).toBeUndefined();
    });

    it('should identify when hold belongs to different session', async () => {
      (redisService.getClient as jest.Mock).mockReturnValue({
        ttl: jest.fn().mockResolvedValue(120),
      });
      (redisService.getJson as jest.Mock).mockResolvedValue({ sessionId: 'other-session' });

      const result = await service.getSlotHoldStatus(
        mockRestaurant.id,
        slotStart,
        'my-session',
      );

      expect(result.isHeld).toBe(true);
      expect(result.isOwnHold).toBe(false);
    });
  });

  describe('findAlternativeSlots', () => {
    const requestedSlotStart = new Date('2025-12-15T19:00:00.000Z');
    const partySize = 4;

    const mockRestaurantWithTables = {
      ...mockRestaurant,
      tables: [
        {
          id: 'table-1',
          restaurantId: mockRestaurant.id,
          name: 'Table 1',
          capacity: 4,
          minCapacity: 1,
          location: 'Indoor',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'table-2',
          restaurantId: mockRestaurant.id,
          name: 'Table 2',
          capacity: 6,
          minCapacity: 2,
          location: 'Indoor',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    };

    it('should return alternative slots within ±2 hours', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurantWithTables);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]); // No existing reservations

      const result = await service.findAlternativeSlots(
        mockRestaurant.id,
        requestedSlotStart,
        partySize,
        5,
      );

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
      expect(result.length).toBeLessThanOrEqual(5);

      // All slots should be within ±2 hours of requested time
      result.forEach((slot: { slotStart: string; slotEnd: string; availableTables: number }) => {
        const slotDate = new Date(slot.slotStart);
        const diffHours = Math.abs(slotDate.getTime() - requestedSlotStart.getTime()) / (1000 * 60 * 60);
        expect(diffHours).toBeLessThanOrEqual(2);
      });
    });

    it('should exclude the requested slot from alternatives', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurantWithTables);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAlternativeSlots(
        mockRestaurant.id,
        requestedSlotStart,
        partySize,
        5,
      );

      // Requested slot should not be in alternatives
      const hasRequestedSlot = result.some(
        (slot: { slotStart: string }) => new Date(slot.slotStart).getTime() === requestedSlotStart.getTime()
      );
      expect(hasRequestedSlot).toBe(false);
    });

    it('should return empty array if restaurant not found', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findAlternativeSlots(
        'non-existent-id',
        requestedSlotStart,
        partySize,
        5,
      );

      expect(result).toEqual([]);
    });

    it('should return empty array if no alternatives available', async () => {
      // All slots are booked - create reservations covering the entire window
      const windowStart = new Date(requestedSlotStart);
      windowStart.setHours(windowStart.getHours() - 2);
      const windowEnd = new Date(requestedSlotStart);
      windowEnd.setHours(windowEnd.getHours() + 3); // Extended window for slot duration

      // Generate reservations for every 30-minute slot in the window
      const mockReservations = [];
      const current = new Date(windowStart);
      while (current < windowEnd) {
        const slotEnd = new Date(current);
        slotEnd.setMinutes(slotEnd.getMinutes() + 90);
        mockReservations.push({ slotStart: new Date(current), slotEnd });
        current.setMinutes(current.getMinutes() + 30);
      }

      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue({
        ...mockRestaurantWithTables,
        tables: [mockRestaurantWithTables.tables[0]], // Only 1 table
      });
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue(mockReservations);

      const result = await service.findAlternativeSlots(
        mockRestaurant.id,
        requestedSlotStart,
        partySize,
        5,
      );

      expect(result).toEqual([]);
    });

    it('should respect party size when finding alternatives', async () => {
      // Only one table fits party of 6
      const largePartySize = 6;
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurantWithTables);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAlternativeSlots(
        mockRestaurant.id,
        requestedSlotStart,
        largePartySize,
        5,
      );

      // Should find slots (1 table fits 6 people)
      expect(result.length).toBeGreaterThan(0);
      // Each slot should have availableTables = 1 (only table-2 fits)
      result.forEach((slot: { availableTables: number }) => {
        expect(slot.availableTables).toBe(1);
      });
    });

    it('should include availableTables count in each alternative', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurantWithTables);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAlternativeSlots(
        mockRestaurant.id,
        requestedSlotStart,
        partySize,
        5,
      );

      result.forEach((slot: { slotStart: string; slotEnd: string; availableTables: number }) => {
        expect(slot).toHaveProperty('slotStart');
        expect(slot).toHaveProperty('slotEnd');
        expect(slot).toHaveProperty('availableTables');
        expect(typeof slot.availableTables).toBe('number');
        expect(slot.availableTables).toBeGreaterThan(0);
      });
    });
  });

  // Story 4.12: Database Exclusion Constraint Handling Tests
  describe('exclusion constraint handling (Story 4.12)', () => {
    const createDto = {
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

    it('should handle exclusion constraint violation (23P01) and return 409 with alternatives', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      // Mock findMany for findAlternativeSlots
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      // Mock $transaction to throw PostgreSQL exclusion violation error
      const exclusionError = Object.assign(
        new Error('conflicting key value violates exclusion constraint'),
        { code: '23P01' },
      );
      (prismaService.$transaction as jest.Mock).mockRejectedValue(exclusionError);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      await expect(service.createReservation(createDto)).rejects.toThrow(
        ConflictException,
      );

      // Verify lock was released even after error
      expect(redisService.releaseReservationLock).toHaveBeenCalled();
    });

    it('should recognize Prisma-wrapped exclusion violation error', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      // Mock Prisma-wrapped error with meta.code
      const prismaError = Object.assign(
        new Error('Prisma error'),
        { meta: { code: '23P01' } },
      );
      (prismaService.$transaction as jest.Mock).mockRejectedValue(prismaError);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      await expect(service.createReservation(createDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should recognize exclusion violation from error message', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      // Mock error with 'exclusion' in message
      const exclusionError = new Error('violates exclusion constraint "no_overlapping_reservations"');
      (prismaService.$transaction as jest.Mock).mockRejectedValue(exclusionError);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      await expect(service.createReservation(createDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should re-throw non-exclusion errors as-is', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      // Mock count to return 0 so verifySlotAvailability passes and we reach $transaction
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);

      // Mock a different error (not exclusion)
      const genericError = Object.assign(
        new Error('Some other database error'),
        { code: 'P2025' }, // Prisma not found error
      );
      (prismaService.$transaction as jest.Mock).mockRejectedValue(genericError);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      await expect(service.createReservation(createDto)).rejects.toThrow(
        'Some other database error',
      );
    });

    it('should include alternatives in exclusion violation response', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      // Mock findMany to return empty (all slots available)
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      const exclusionError = Object.assign(
        new Error('exclusion constraint'),
        { code: '23P01' },
      );
      (prismaService.$transaction as jest.Mock).mockRejectedValue(exclusionError);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      try {
        await service.createReservation(createDto);
        fail('Expected ConflictException to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ConflictException);
        const response = (error as ConflictException).getResponse();
        expect(response).toHaveProperty('code', 'SLOT_NOT_AVAILABLE');
        expect(response).toHaveProperty('alternatives');
      }
    });
  });

  // Story 4.12 AC5: Metrics integration tests
  describe('conflict metrics (Story 4.12 AC5)', () => {
    const metricsTestDto = {
      restaurantId: '550e8400-e29b-41d4-a716-446655440000',
      slotStart: '2025-12-15T19:00:00.000Z',
      partySize: 4,
      guestInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
      },
    };

    it('should log conflict metrics on lock contention', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(false);
      // Mock findMany for findAlternativeSlots (called when lock acquisition fails)
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      await expect(service.createReservation(metricsTestDto)).rejects.toThrow(
        ConflictException,
      );

      expect(metricsService.logConflict).toHaveBeenCalledWith(
        expect.objectContaining({
          restaurantId: metricsTestDto.restaurantId,
          slotStart: metricsTestDto.slotStart,
          partySize: metricsTestDto.partySize,
          conflictType: 'lock_contention',
        }),
      );
    });

    it('should log conflict metrics on slot unavailable', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      // Slot is not available (all tables booked)
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(1); // equals table count
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      await expect(service.createReservation(metricsTestDto)).rejects.toThrow(
        ConflictException,
      );

      expect(metricsService.logConflict).toHaveBeenCalledWith(
        expect.objectContaining({
          restaurantId: metricsTestDto.restaurantId,
          slotStart: metricsTestDto.slotStart,
          partySize: metricsTestDto.partySize,
          conflictType: 'slot_unavailable',
        }),
      );
    });

    it('should log conflict metrics on database exclusion constraint', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(mockRestaurant);
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      const exclusionError = Object.assign(new Error('exclusion constraint'), {
        code: '23P01',
      });
      (prismaService.$transaction as jest.Mock).mockRejectedValue(exclusionError);
      (redisService.releaseReservationLock as jest.Mock).mockResolvedValue(true);

      await expect(service.createReservation(metricsTestDto)).rejects.toThrow(
        ConflictException,
      );

      expect(metricsService.logConflict).toHaveBeenCalledWith(
        expect.objectContaining({
          restaurantId: metricsTestDto.restaurantId,
          slotStart: metricsTestDto.slotStart,
          partySize: metricsTestDto.partySize,
          conflictType: 'db_constraint',
        }),
      );
    });

    it('should not log metrics on non-conflict errors', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.createReservation(metricsTestDto)).rejects.toThrow(
        NotFoundException,
      );

      expect(metricsService.logConflict).not.toHaveBeenCalled();
    });
  });

  // Story 4.12 Task 5: Retry logic with exponential backoff tests
  describe('retry logic with exponential backoff (Story 4.12 Task 5)', () => {
    const retryTestDto = {
      restaurantId: '550e8400-e29b-41d4-a716-446655440000',
      slotStart: '2025-12-15T19:00:00.000Z',
      partySize: 4,
      guestInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
      },
    };

    it('should succeed on first try without retries', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      // Lock acquired on first attempt
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(true);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      (prismaService.$transaction as jest.Mock).mockImplementation(async (callback) => {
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
      });

      await service.createReservation(retryTestDto);

      // Should only be called once (no retries)
      expect(redisService.acquireReservationLock).toHaveBeenCalledTimes(1);
    });

    it('should succeed on retry after initial failure', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      // First attempt fails, second attempt succeeds
      (redisService.acquireReservationLock as jest.Mock)
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);
      (prismaService.reservation.count as jest.Mock).mockResolvedValue(0);
      (prismaService.reservation.findUnique as jest.Mock).mockResolvedValue(null);
      (prismaService.$transaction as jest.Mock).mockImplementation(async (callback) => {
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
      });

      await service.createReservation(retryTestDto);

      // Should be called twice (initial + 1 retry)
      expect(redisService.acquireReservationLock).toHaveBeenCalledTimes(2);
    });

    it('should exhaust all retries before throwing ConflictException', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      // All attempts fail
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(false);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      await expect(service.createReservation(retryTestDto)).rejects.toThrow(
        ConflictException,
      );

      // Should be called 4 times (initial + 3 retries)
      expect(redisService.acquireReservationLock).toHaveBeenCalledTimes(4);
    });

    it('should include alternatives in 409 response after retry exhaustion', async () => {
      (prismaService.restaurant.findUnique as jest.Mock).mockResolvedValue(
        mockRestaurant,
      );
      (redisService.acquireReservationLock as jest.Mock).mockResolvedValue(false);
      (prismaService.reservation.findMany as jest.Mock).mockResolvedValue([]);

      try {
        await service.createReservation(retryTestDto);
        fail('Expected ConflictException to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ConflictException);
        const response = (error as ConflictException).getResponse();
        expect(response).toHaveProperty('code', 'SLOT_ALREADY_HELD');
        expect(response).toHaveProperty('alternatives');
        expect(Array.isArray((response as Record<string, unknown>).alternatives)).toBe(true);
      }
    });
  });
});
