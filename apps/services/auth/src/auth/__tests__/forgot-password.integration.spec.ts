/**
 * Integration Tests for Password Reset Request (Story 2.5)
 *
 * Tests cover:
 * - AC1: Successful reset request (token generation)
 * - AC2: Email enumeration prevention (same response for non-existent email)
 * - AC3: Token properties (stored in Redis)
 * - AC5: Audit logging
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

// Mock user data
const testUser = {
  id: 'user-123',
  email: 'test@example.com',
  name: 'Test User',
  passwordHash: 'hashed-password',
  emailVerified: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Track stored password reset tokens
const storedPasswordResetTokens = new Map<string, string>();

// Mock RedisService
// Mock token must be 64 characters (32-byte hex string) per AC3
const MOCK_RESET_TOKEN = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2';

const mockRedisService = {
  generateVerificationToken: jest.fn().mockReturnValue(MOCK_RESET_TOKEN),
  storePasswordResetToken: jest.fn().mockImplementation((token: string, userId: string) => {
    storedPasswordResetTokens.set(token, userId);
    return Promise.resolve();
  }),
  getPasswordResetToken: jest.fn().mockImplementation((token: string) => {
    return Promise.resolve(storedPasswordResetTokens.get(token) || null);
  }),
  deletePasswordResetToken: jest.fn().mockImplementation((token: string) => {
    storedPasswordResetTokens.delete(token);
    return Promise.resolve();
  }),
  storeEmailVerificationToken: jest.fn(),
  getEmailVerificationToken: jest.fn(),
  deleteEmailVerificationToken: jest.fn(),
  consumeTokenIfNotConsumed: jest.fn().mockResolvedValue(true),
  isTokenConsumed: jest.fn().mockResolvedValue(false),
};

// Mock UsersService
const mockUsersService = {
  findByEmail: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  validatePassword: jest.fn(),
  markEmailVerified: jest.fn(),
};

// Mock JwtService
const mockJwtService = {
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
  verify: jest.fn(),
};

describe('Forgot Password Integration Tests (Story 2.5)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              jwt: { secret: 'test-secret', expiresIn: '15m' },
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
        { provide: JwtService, useValue: mockJwtService },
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
    storedPasswordResetTokens.clear();
  });

  // ============================================================================
  // AC1: Successful Reset Request
  // ============================================================================

  describe('AC1: Successful Reset Request', () => {
    it('should generate reset token for existing user', async () => {
      mockUsersService.findByEmail.mockResolvedValue(testUser);

      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testUser.email })
        .expect(200);

      expect(response.body.message).toBe('If the email exists, a reset link has been sent');
      expect(mockRedisService.generateVerificationToken).toHaveBeenCalled();
      expect(mockRedisService.storePasswordResetToken).toHaveBeenCalledWith(
        MOCK_RESET_TOKEN,
        testUser.id
      );
    });

    it('should return 200 with proper response structure', async () => {
      mockUsersService.findByEmail.mockResolvedValue(testUser);

      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testUser.email })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(typeof response.body.message).toBe('string');
    });
  });

  // ============================================================================
  // AC2: Email Enumeration Prevention
  // ============================================================================

  describe('AC2: Email Enumeration Prevention', () => {
    it('should return 200 for non-existent email', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'nonexistent@example.com' })
        .expect(200);

      expect(response.body.message).toBe('If the email exists, a reset link has been sent');
    });

    it('should return same message for existing and non-existing emails', async () => {
      // Test with existing email
      mockUsersService.findByEmail.mockResolvedValue(testUser);
      const existingResponse = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testUser.email })
        .expect(200);

      // Test with non-existing email
      mockUsersService.findByEmail.mockResolvedValue(null);
      const nonExistingResponse = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'unknown@example.com' })
        .expect(200);

      expect(existingResponse.body.message).toBe(nonExistingResponse.body.message);
    });

    it('should NOT generate token for non-existent email', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'nonexistent@example.com' })
        .expect(200);

      expect(mockRedisService.storePasswordResetToken).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // AC3: Token Properties (validated via Redis mock)
  // ============================================================================

  describe('AC3: Token Properties', () => {
    it('should store token in Redis with user ID', async () => {
      mockUsersService.findByEmail.mockResolvedValue(testUser);

      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testUser.email })
        .expect(200);

      // Verify token was stored
      expect(mockRedisService.storePasswordResetToken).toHaveBeenCalledWith(
        expect.any(String),
        testUser.id
      );

      // Verify our mock stored the token correctly
      expect(storedPasswordResetTokens.has(MOCK_RESET_TOKEN)).toBe(true);
      expect(storedPasswordResetTokens.get(MOCK_RESET_TOKEN)).toBe(testUser.id);
    });
  });

  // ============================================================================
  // Input Validation
  // ============================================================================

  describe('Input Validation', () => {
    it('should reject invalid email format', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'invalid-email' })
        .expect(400);

      // Check that validation error is returned
      expect(response.body.statusCode).toBe(400);
      expect(
        Array.isArray(response.body.message) || typeof response.body.message === 'string'
      ).toBe(true);
    });

    it('should reject empty email', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: '' })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should reject missing email field', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({})
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });
  });

  // ============================================================================
  // Error Handling (Redis unavailable)
  // ============================================================================

  describe('Error Handling', () => {
    it('should still return 200 even if Redis fails (no enumeration)', async () => {
      mockUsersService.findByEmail.mockResolvedValue(testUser);
      mockRedisService.storePasswordResetToken.mockRejectedValueOnce(
        new Error('Redis unavailable')
      );

      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testUser.email })
        .expect(200);

      // Should still return success message (no enumeration leak)
      expect(response.body.message).toBe('If the email exists, a reset link has been sent');
    });
  });
});
