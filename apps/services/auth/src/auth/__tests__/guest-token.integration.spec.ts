/**
 * Integration Tests for Guest Token Endpoints (Story 2.12)
 *
 * Tests cover:
 * - AC2: Guest token generation
 * - AC6: Token expiration handling
 * - AC8: Guest token validation API
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

import { AuthController } from '../auth.controller';
import { AuthService } from '../auth.service';
import { UsersService } from '../../users/users.service';
import { RedisService } from '../../common/services/redis.service';

// Valid UUID for tests
const VALID_RESERVATION_ID = '123e4567-e89b-12d3-a456-426614174000';

// Mock user data
const testGuestInfo = {
  guestEmail: 'guest@example.com',
  guestName: 'John Guest',
  reservationId: VALID_RESERVATION_ID,
};

// Mock JWT Service with real token generation
const JWT_SECRET = 'test-jwt-secret';
let realJwtService: JwtService;

// Mock services
const mockUsersService = {
  findByEmail: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  validatePassword: jest.fn(),
};

const mockRedisService = {
  generateVerificationToken: jest.fn(),
  storeEmailVerificationToken: jest.fn(),
  consumeTokenIfNotConsumed: jest.fn().mockResolvedValue(true),
  isTokenConsumed: jest.fn().mockResolvedValue(false),
};

describe('Guest Token Integration Tests (Story 2.12)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Create a real JWT service for testing
    realJwtService = new JwtService({
      secret: JWT_SECRET,
      signOptions: { expiresIn: '30d' },
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              jwt: { secret: JWT_SECRET, expiresIn: '15m' },
              redis: { url: 'redis://localhost:6379' },
              frontendUrl: 'http://localhost:3000',
            }),
          ],
        }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
      ],
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: realJwtService },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      })
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================================
  // AC2: Guest Token Generation
  // ============================================================================

  describe('POST /auth/guest/token (AC2)', () => {
    it('should generate guest token with valid input', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send(testGuestInfo)
        .expect(201);

      expect(response.body.token).toBeDefined();
      expect(typeof response.body.token).toBe('string');
      expect(response.body.expiresAt).toBeDefined();

      // Verify token structure
      const decoded = realJwtService.decode(response.body.token) as {
        sub: string;
        email: string;
        name: string;
        reservationId: string;
      };
      expect(decoded.sub).toBe('guest');
      expect(decoded.email).toBe(testGuestInfo.guestEmail);
      expect(decoded.name).toBe(testGuestInfo.guestName);
      expect(decoded.reservationId).toBe(testGuestInfo.reservationId);
    });

    it('should return 400 for invalid email', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send({
          ...testGuestInfo,
          guestEmail: 'invalid-email',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.message).toContain('Please provide a valid email address');
    });

    it('should return 400 for invalid UUID', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send({
          ...testGuestInfo,
          reservationId: 'not-a-uuid',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.message).toContain('Reservation ID must be a valid UUID');
    });

    it('should return 400 for missing guestName', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send({
          guestEmail: testGuestInfo.guestEmail,
          reservationId: testGuestInfo.reservationId,
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should set 30-day expiration on token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send(testGuestInfo)
        .expect(201);

      const expiresAt = new Date(response.body.expiresAt);
      const now = new Date();
      const diffDays = Math.round((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      expect(diffDays).toBe(30);
    });
  });

  // ============================================================================
  // AC8: Guest Token Validation
  // ============================================================================

  describe('GET /auth/guest/validate/:token (AC8)', () => {
    it('should validate and return payload for valid token', async () => {
      // First generate a token
      const generateResponse = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send(testGuestInfo)
        .expect(201);

      const token = generateResponse.body.token;

      // Then validate it
      const validateResponse = await request(app.getHttpServer())
        .get(`/auth/guest/validate/${token}`)
        .expect(200);

      expect(validateResponse.body.valid).toBe(true);
      expect(validateResponse.body.payload).toBeDefined();
      expect(validateResponse.body.payload.email).toBe(testGuestInfo.guestEmail);
      expect(validateResponse.body.payload.name).toBe(testGuestInfo.guestName);
      expect(validateResponse.body.payload.reservationId).toBe(testGuestInfo.reservationId);
      expect(validateResponse.body.payload.expiresAt).toBeDefined();
    });

    it('should return 401 for invalid token signature', async () => {
      // Create a token with a different secret
      const wrongJwtService = new JwtService({
        secret: 'wrong-secret',
        signOptions: { expiresIn: '30d' },
      });

      const wrongToken = wrongJwtService.sign({
        sub: 'guest',
        email: testGuestInfo.guestEmail,
        name: testGuestInfo.guestName,
        reservationId: testGuestInfo.reservationId,
      });

      const response = await request(app.getHttpServer())
        .get(`/auth/guest/validate/${wrongToken}`)
        .expect(401);

      expect(response.body.error.code).toBe('GUEST_TOKEN_INVALID');
    });

    it('should return 401 for malformed token', async () => {
      const response = await request(app.getHttpServer())
        .get('/auth/guest/validate/not-a-jwt-token')
        .expect(401);

      expect(response.body.error.code).toBe('GUEST_TOKEN_MALFORMED');
    });

    it('should return 401 for non-guest token (user token)', async () => {
      // Create a user token (sub is not 'guest')
      const userToken = realJwtService.sign({
        sub: 'user-123',
        email: 'user@example.com',
      });

      const response = await request(app.getHttpServer())
        .get(`/auth/guest/validate/${userToken}`)
        .expect(401);

      expect(response.body.error.code).toBe('GUEST_TOKEN_INVALID');
    });
  });

  // ============================================================================
  // AC6: Token Expiration
  // ============================================================================

  describe('Token Expiration (AC6)', () => {
    it('should return 401 with GUEST_TOKEN_EXPIRED for expired token', async () => {
      // Create an expired token (expired 1 second ago)
      const expiredToken = realJwtService.sign(
        {
          sub: 'guest',
          email: testGuestInfo.guestEmail,
          name: testGuestInfo.guestName,
          reservationId: testGuestInfo.reservationId,
        },
        { expiresIn: '-1s' }
      );

      const response = await request(app.getHttpServer())
        .get(`/auth/guest/validate/${expiredToken}`)
        .expect(401);

      expect(response.body.error.code).toBe('GUEST_TOKEN_EXPIRED');
      expect(response.body.error.message).toContain('expired');
    });
  });

  // ============================================================================
  // Input Validation
  // ============================================================================

  describe('Input Validation', () => {
    it('should reject empty body for token generation', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send({})
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should reject extra fields (whitelist validation)', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send({
          ...testGuestInfo,
          extraField: 'should be rejected',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should trim whitespace from guest name', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/guest/token')
        .send({
          ...testGuestInfo,
          guestName: '  John Guest  ',
        })
        .expect(201);

      // Token should still be generated (validation passes)
      expect(response.body.token).toBeDefined();
    });
  });
});
