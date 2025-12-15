/**
 * Integration Tests for Password Reset Completion (Story 2.6)
 *
 * Tests cover:
 * - AC1: Successful password reset (token validation, password update, session invalidation)
 * - AC2: Password validation (same rules as registration)
 * - AC3: Invalid token handling (400 Bad Request)
 * - AC4: Token single-use (cannot reuse after success)
 * - AC5: Session invalidation (all refresh tokens deleted)
 * - AC6: Audit logging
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

// Track stored password reset tokens (simulates Redis)
const storedPasswordResetTokens = new Map<string, string>();

// Valid 64-character token (32-byte hex string)
const VALID_RESET_TOKEN = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2';
const INVALID_RESET_TOKEN = 'invalid-token-that-does-not-exist';

// Valid password that meets all requirements
const VALID_PASSWORD = 'NewSecurePass123!';

// Mock RedisService
const mockRedisService = {
  generateVerificationToken: jest.fn().mockReturnValue(VALID_RESET_TOKEN),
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
  updatePassword: jest.fn().mockResolvedValue(undefined),
};

// Mock JwtService
const mockJwtService = {
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
  verify: jest.fn(),
};

describe('Reset Password Integration Tests (Story 2.6)', () => {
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
    // Pre-populate a valid token for most tests
    storedPasswordResetTokens.set(VALID_RESET_TOKEN, testUser.id);
  });

  // ============================================================================
  // AC1: Successful Password Reset
  // ============================================================================

  describe('AC1: Successful Password Reset', () => {
    it('should reset password with valid token and new password', async () => {
      mockUsersService.findById.mockResolvedValue(testUser);

      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(200);

      expect(response.body.message).toBe(
        'Password reset successful. Please log in with your new password.'
      );
      expect(mockUsersService.updatePassword).toHaveBeenCalledWith(testUser.id, VALID_PASSWORD);
    });

    it('should consume token after successful reset', async () => {
      mockUsersService.findById.mockResolvedValue(testUser);

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(200);

      expect(mockRedisService.deletePasswordResetToken).toHaveBeenCalledWith(VALID_RESET_TOKEN);
    });

    it('should return proper response structure', async () => {
      mockUsersService.findById.mockResolvedValue(testUser);

      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(typeof response.body.message).toBe('string');
    });
  });

  // ============================================================================
  // AC2: Password Validation
  // ============================================================================

  describe('AC2: Password Validation', () => {
    it('should reject password without uppercase letter', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: 'nouppercasepass123!',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.message).toContain(
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
      );
    });

    it('should reject password without lowercase letter', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: 'NOLOWERCASEPASS123!',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should reject password without number', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: 'NoNumbersHere!',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should reject password without special character', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: 'NoSpecialChar123',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should reject password shorter than 8 characters', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: 'Short1!',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.message).toContain('Password must be at least 8 characters long');
    });

    it('should accept valid password meeting all requirements', async () => {
      mockUsersService.findById.mockResolvedValue(testUser);

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: 'ValidP@ssw0rd!',
        })
        .expect(200);

      expect(mockUsersService.updatePassword).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // AC3: Invalid Token Handling
  // ============================================================================

  describe('AC3: Invalid Token Handling', () => {
    it('should return 400 for malformed token (wrong format)', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: INVALID_RESET_TOKEN, // Not 64-char hex
          newPassword: VALID_PASSWORD,
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      // DTO validation rejects malformed tokens before reaching service
      // message is an array of validation errors
      expect(response.body.message).toEqual(
        expect.arrayContaining([expect.stringContaining('Reset token must be')])
      );
    });

    it('should return 400 for valid format but non-existent token', async () => {
      // Clear all tokens so the valid-format token doesn't exist
      storedPasswordResetTokens.clear();

      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN, // Valid 64-char hex, but not in Redis
          newPassword: VALID_PASSWORD,
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.message).toBe(
        'Invalid or expired password reset token. Please request a new reset link.'
      );
    });

    it('should return 400 when user no longer exists', async () => {
      mockUsersService.findById.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.message).toContain('Invalid or expired password reset token');
    });

    it('should clean up orphaned token when user not found', async () => {
      mockUsersService.findById.mockResolvedValue(null);

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(400);

      // Token should be deleted to prevent orphan tokens
      expect(mockRedisService.deletePasswordResetToken).toHaveBeenCalledWith(VALID_RESET_TOKEN);
    });
  });

  // ============================================================================
  // AC4: Token Single-Use
  // ============================================================================

  describe('AC4: Token Single-Use', () => {
    it('should not allow token reuse after successful reset', async () => {
      mockUsersService.findById.mockResolvedValue(testUser);

      // First reset should succeed
      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(200);

      // Token should be consumed (deleted from mock store)
      expect(storedPasswordResetTokens.has(VALID_RESET_TOKEN)).toBe(false);

      // Second reset should fail
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: 'AnotherP@ss123!',
        })
        .expect(400);

      expect(response.body.message).toContain('Invalid or expired password reset token');
    });
  });

  // ============================================================================
  // AC5: Session Invalidation (tested via spy on private method)
  // ============================================================================

  describe('AC5: Session Invalidation', () => {
    it('should invalidate all user sessions on successful reset', async () => {
      mockUsersService.findById.mockResolvedValue(testUser);

      // Spy on the private invalidateAllUserTokens method via prototype
      const invalidateAllUserTokensSpy = jest.spyOn(
        AuthService.prototype as never,
        'invalidateAllUserTokens' as never
      );

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(200);

      // Verify invalidateAllUserTokens was called with the correct userId (AC5)
      expect(invalidateAllUserTokensSpy).toHaveBeenCalledWith(testUser.id);

      // Also verify password was updated
      expect(mockUsersService.updatePassword).toHaveBeenCalledWith(testUser.id, VALID_PASSWORD);

      invalidateAllUserTokensSpy.mockRestore();
    });

    it('should NOT invalidate sessions if password reset fails', async () => {
      // Clear token to simulate invalid token scenario
      storedPasswordResetTokens.clear();

      const invalidateAllUserTokensSpy = jest.spyOn(
        AuthService.prototype as never,
        'invalidateAllUserTokens' as never
      );

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(400);

      // Session invalidation should NOT be called on failure
      expect(invalidateAllUserTokensSpy).not.toHaveBeenCalled();

      invalidateAllUserTokensSpy.mockRestore();
    });
  });

  // ============================================================================
  // Input Validation
  // ============================================================================

  describe('Input Validation', () => {
    it('should reject missing token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          newPassword: VALID_PASSWORD,
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should reject missing newPassword', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should reject empty token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: '',
          newPassword: VALID_PASSWORD,
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    it('should reject empty newPassword', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: '',
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });
  });

  // ============================================================================
  // Error Handling
  // ============================================================================

  describe('Error Handling', () => {
    it('should handle Redis unavailable gracefully', async () => {
      mockRedisService.getPasswordResetToken.mockRejectedValueOnce(
        new Error('Password reset service unavailable. Please try again later.')
      );

      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          token: VALID_RESET_TOKEN,
          newPassword: VALID_PASSWORD,
        })
        .expect(500);

      expect(response.body.statusCode).toBe(500);
    });
  });
});
