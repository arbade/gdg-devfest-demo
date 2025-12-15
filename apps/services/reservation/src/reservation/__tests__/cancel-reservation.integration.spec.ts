/**
 * Integration Tests for Cancel Reservation API (Story 6.2)
 *
 * Tests cover:
 * - AC1: Successful cancellation with status change
 * - AC2: Optional cancellation reason
 * - AC3: Authorization check (403 for unauthorized)
 * - AC4: Status validation (422 errors)
 * - AC5: Guest token support
 */

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

import { KafkaService } from '../../kafka/kafka.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { ReservationModule } from '../reservation.module';
import { ReservationService } from '../reservation.service';

// Test data
const testUser = {
  id: 'user-123',
  email: 'test@example.com',
  name: 'Test User',
};

const testRestaurant = {
  id: 'restaurant-123',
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
};

const mockReservation = {
  id: 'reservation-123',
  restaurantId: testRestaurant.id,
  userId: testUser.id,
  guestName: 'John Guest',
  guestEmail: 'guest@example.com',
  guestPhone: '+1234567890',
  partySize: 2,
  slotStart: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
  slotEnd: new Date(Date.now() + 24 * 60 * 60 * 1000 + 90 * 60 * 1000), // 90 min later
  status: 'confirmed',
  specialRequests: 'Window table please',
  source: 'web',
  confirmationCode: 'ABC123',
  createdAt: new Date(),
  updatedAt: new Date(),
  cancelledAt: null,
  cancelReason: null,
};

// Mock services
const mockPrismaService = {
  $connect: jest.fn(),
  $disconnect: jest.fn(),
  reservation: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  restaurant: {
    findUnique: jest.fn(),
  },
};

const mockRedisService = {
  invalidateAvailabilityCache: jest.fn().mockResolvedValue(undefined),
};

const mockKafkaService = {
  publishReservationCancelled: jest.fn().mockResolvedValue(undefined),
};

const mockJwtService = {
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
  verify: jest.fn(),
  decode: jest.fn().mockReturnValue({ sub: 'guest', reservationId: 'reservation-123' }),
};

describe('Cancel Reservation Integration Tests (Story 6.2)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              jwt: { secret: 'test-secret' },
              redis: { url: 'redis://localhost:6379' },
              kafka: { brokers: ['localhost:9092'] },
            }),
          ],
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
      .overrideProvider(JwtService)
      .useValue(mockJwtService)
      .overrideProvider(ReservationService)
      .useValue({
        cancelReservation: jest.fn(),
        isGuestTokenFormat: jest.fn().mockImplementation((token: string) => {
          try {
            const decoded = mockJwtService.decode(token) as any;
            return decoded?.sub === 'guest';
          } catch {
            return false;
          }
        }),
        validateGuestToken: jest.fn().mockImplementation((token: string, expectedId: string) => {
          try {
            const decoded = mockJwtService.decode(token) as any;
            if (decoded?.sub === 'guest' && decoded?.reservationId === expectedId) {
              return expectedId;
            }
            return null;
          } catch {
            return null;
          }
        }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      })
    );
    await app.init();

    jwtService = moduleFixture.get(JwtService);

    // Clear all mocks
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset reservation status for each test
    mockReservation.status = 'confirmed';
    mockReservation.cancelledAt = null;
    mockReservation.cancelReason = null;
  });

  // ============================================================================
  // AC1: Successful Cancellation
  // ============================================================================

  describe('AC1: Successful Cancellation', () => {
    it('should cancel reservation and return 200', async () => {
      // Mock the ReservationService for this test
      const mockReservationService = {
        cancelReservation: jest.fn(),
        isGuestTokenFormat: jest.fn().mockReturnValue(false),
      };

      // Override the service in the app
      app.get(ReservationService).cancelReservation = mockReservationService.cancelReservation;
      app.get(ReservationService).isGuestTokenFormat = mockReservationService.isGuestTokenFormat;

      // Generate valid JWT for test user
      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      const updatedReservation = {
        ...mockReservation,
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelReason: null,
      };

      mockReservationService.cancelReservation.mockResolvedValue(updatedReservation);

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({})
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Reservation cancelled successfully');
      expect(response.body.data.status).toBe('cancelled');
      expect(response.body.data.cancelledAt).toBeDefined();
    });

    it('should invalidate availability cache when cancelling', async () => {
      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...mockReservation,
        restaurant: testRestaurant,
      });

      const updatedReservation = {
        ...mockReservation,
        status: 'cancelled',
        cancelledAt: new Date(),
      };
      mockPrismaService.reservation.update.mockResolvedValue(updatedReservation);

      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({})
        .expect(200);

      expect(mockRedisService.invalidateAvailabilityCache).toHaveBeenCalledWith(
        testRestaurant.id,
        mockReservation.slotStart.toISOString().split('T')[0]
      );
    });

    it('should publish ReservationCancelled event', async () => {
      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...mockReservation,
        restaurant: testRestaurant,
      });

      const updatedReservation = {
        ...mockReservation,
        status: 'cancelled',
        cancelledAt: new Date(),
      };
      mockPrismaService.reservation.update.mockResolvedValue(updatedReservation);

      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({})
        .expect(200);

      expect(mockKafkaService.publishReservationCancelled).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // AC2: Optional Cancellation Reason
  // ============================================================================

  describe('AC2: Optional Cancellation Reason', () => {
    it('should store cancellation reason when provided', async () => {
      const cancelReason = 'Change of plans';

      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...mockReservation,
        restaurant: testRestaurant,
      });

      const updatedReservation = {
        ...mockReservation,
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelReason,
      };
      mockPrismaService.reservation.update.mockResolvedValue(updatedReservation);

      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ reason: cancelReason })
        .expect(200);

      expect(mockPrismaService.reservation.update).toHaveBeenCalledWith({
        where: { id: mockReservation.id },
        data: {
          status: 'cancelled',
          cancelledAt: expect.any(Date),
          cancelReason,
        },
      });
    });

    it('should handle empty cancellation reason', async () => {
      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...mockReservation,
        restaurant: testRestaurant,
      });

      const updatedReservation = {
        ...mockReservation,
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelReason: null,
      };
      mockPrismaService.reservation.update.mockResolvedValue(updatedReservation);

      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ reason: '' })
        .expect(200);

      expect(mockPrismaService.reservation.update).toHaveBeenCalledWith({
        where: { id: mockReservation.id },
        data: {
          status: 'cancelled',
          cancelledAt: expect.any(Date),
          cancelReason: null,
        },
      });
    });
  });

  // ============================================================================
  // AC3: Authorization Check
  // ============================================================================

  describe('AC3: Authorization Check', () => {
    it('should return 403 for unauthorized user', async () => {
      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...mockReservation,
        restaurant: testRestaurant,
      });

      // JWT for different user
      const wrongUserToken = jwtService.sign({
        sub: 'different-user-id',
        email: 'wrong@example.com',
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${wrongUserToken}`)
        .send({})
        .expect(403);

      expect(response.body.statusCode).toBe(403);
      expect(response.body.code).toBe('ACCESS_DENIED');
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    });

    it('should return 401 when no authentication provided', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .send({})
        .expect(401);

      expect(response.body.message).toBe('Authentication required');
    });
  });

  // ============================================================================
  // AC4: Status Validation
  // ============================================================================

  describe('AC4: Status Validation', () => {
    it('should return 422 for already cancelled reservation', async () => {
      const cancelledReservation = {
        ...mockReservation,
        status: 'cancelled',
        cancelledAt: new Date(),
      };

      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...cancelledReservation,
        restaurant: testRestaurant,
      });

      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({})
        .expect(422);

      expect(response.body.code).toBe('ALREADY_CANCELLED');
    });

    it('should return 422 for completed reservation', async () => {
      const completedReservation = {
        ...mockReservation,
        status: 'completed',
      };

      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...completedReservation,
        restaurant: testRestaurant,
      });

      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({})
        .expect(422);

      expect(response.body.code).toBe('CANNOT_CANCEL');
    });

    it('should return 422 for no-show reservation', async () => {
      const noShowReservation = {
        ...mockReservation,
        status: 'no_show',
      };

      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...noShowReservation,
        restaurant: testRestaurant,
      });

      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({})
        .expect(422);

      expect(response.body.code).toBe('CANNOT_CANCEL');
    });
  });

  // ============================================================================
  // AC5: Guest Token Support
  // ============================================================================

  describe('AC5: Guest Token Support', () => {
    it('should allow cancellation with valid guest token', async () => {
      // Create a guest reservation (userId: null)
      const guestReservation = {
        ...mockReservation,
        userId: null, // Guest reservation
      };

      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...guestReservation,
        restaurant: testRestaurant,
      });

      const updatedReservation = {
        ...guestReservation,
        status: 'cancelled',
        cancelledAt: new Date(),
      };
      mockPrismaService.reservation.update.mockResolvedValue(updatedReservation);

      // Mock guest token validation
      const guestToken = jwtService.sign({
        sub: 'guest',
        email: guestReservation.guestEmail,
        name: guestReservation.guestName,
        reservationId: guestReservation.id,
        exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60, // 30 days
      });

      // Mock the decode method to return guest token payload
      mockJwtService.decode.mockReturnValue({
        sub: 'guest',
        reservationId: guestReservation.id,
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${guestReservation.id}`)
        .set('Authorization', `Bearer ${guestToken}`)
        .send({})
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('cancelled');
    });

    it('should reject invalid guest token', async () => {
      const guestReservation = {
        ...mockReservation,
        userId: null,
      };

      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...guestReservation,
        restaurant: testRestaurant,
      });

      // Invalid guest token (user token instead)
      const invalidToken = jwtService.sign({
        sub: 'user-id', // Not 'guest'
        email: 'user@example.com',
      });

      mockJwtService.decode.mockReturnValue({
        sub: 'user-id', // Not guest
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${guestReservation.id}`)
        .set('Authorization', `Bearer ${invalidToken}`)
        .send({})
        .expect(403);

      expect(response.body.code).toBe('ACCESS_DENIED');
    });

    it('should reject guest token for wrong reservation', async () => {
      const guestReservation = {
        ...mockReservation,
        userId: null,
      };

      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...guestReservation,
        restaurant: testRestaurant,
      });

      // Guest token for different reservation
      const wrongGuestToken = jwtService.sign({
        sub: 'guest',
        email: guestReservation.guestEmail,
        name: guestReservation.guestName,
        reservationId: 'different-reservation-id', // Wrong reservation
        exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
      });

      mockJwtService.decode.mockReturnValue({
        sub: 'guest',
        reservationId: 'different-reservation-id', // Wrong reservation
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${guestReservation.id}`)
        .set('Authorization', `Bearer ${wrongGuestToken}`)
        .send({})
        .expect(403);

      expect(response.body.code).toBe('ACCESS_DENIED');
    });
  });

  // ============================================================================
  // Error Handling
  // ============================================================================

  describe('Error Handling', () => {
    it('should return 404 for non-existent reservation', async () => {
      mockPrismaService.reservation.findUnique.mockResolvedValue(null);

      const userToken = jwtService.sign({
        sub: testUser.id,
        email: testUser.email,
      });

      const response = await request(app.getHttpServer())
        .delete(`/v1/reservations/${mockReservation.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({})
        .expect(404);

      expect(response.body.code).toBe('RESERVATION_NOT_FOUND');
    });
  });
});
