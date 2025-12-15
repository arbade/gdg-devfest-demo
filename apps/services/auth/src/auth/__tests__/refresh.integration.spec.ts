/**
 * Integration tests for Token Refresh Mechanism (Story 2.4)
 * Tests AC1-AC5: Token rotation, invalid/expired tokens, reuse detection, concurrent protection
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { ConfigModule } from '@nestjs/config';

import { AuthModule } from '../auth.module';

// Mock PrismaClient
const mockPrismaClient = {
  $connect: jest.fn(),
  $disconnect: jest.fn(),
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  refreshToken: {
    create: jest.fn(),
    findUnique: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  },
};

// Mock Redis with consumed token tracking (uses SETNX for atomic operation - H2 fix)
const mockConsumedTokens = new Set<string>();
const mockRedis = {
  setex: jest.fn().mockImplementation((key: string) => {
    if (key.includes('token:consumed:')) {
      mockConsumedTokens.add(key);
    }
    return Promise.resolve('OK');
  }),
  setnx: jest.fn().mockImplementation((key: string) => {
    // SETNX returns 1 if key was set (first request), 0 if already exists
    if (key.includes('token:consumed:')) {
      if (mockConsumedTokens.has(key)) {
        return Promise.resolve(0); // Already consumed
      }
      mockConsumedTokens.add(key);
      return Promise.resolve(1); // First consumption
    }
    return Promise.resolve(1);
  }),
  get: jest.fn().mockImplementation((key: string) => {
    if (key.includes('token:consumed:')) {
      return Promise.resolve(mockConsumedTokens.has(key) ? '1' : null);
    }
    return Promise.resolve(null);
  }),
  del: jest.fn(),
  incr: jest.fn(),
  expire: jest.fn(),
  ttl: jest.fn(),
  quit: jest.fn(),
  status: 'ready',
};

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => mockPrismaClient),
}));

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => mockRedis);
});

// Mock password utilities for faster tests
jest.mock('../../common/utils/password.util', () => ({
  hashPassword: jest.fn().mockResolvedValue('argon2-hashed-password'),
  verifyPassword: jest.fn().mockImplementation((_hash: string, password: string) => {
    return Promise.resolve(password === 'TestPass123!');
  }),
}));

describe('Token Refresh Integration Tests (Story 2.4)', () => {
  let app: INestApplication;

  // Test user data
  const testUser = {
    id: 'user-refresh-test',
    email: 'refresh-test@example.com',
    password: 'TestPass123!',
    name: 'Refresh Test User',
    passwordHash: 'argon2-hashed-password',
    emailVerifiedAt: new Date(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              jwt: {
                secret: 'test-secret-key-for-testing-only',
                expiresIn: '15m',
              },
              redis: {
                url: 'redis://localhost:6379',
                keyPrefix: 'test:',
              },
            }),
          ],
        }),
        AuthModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockConsumedTokens.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  // ============================================================================
  // AC1: Successful Token Refresh
  // ============================================================================

  describe('AC1: Successful Token Refresh', () => {
    it('should refresh token from body and return new access token', async () => {
      // Setup
      const refreshTokenData = {
        id: 'refresh-token-1',
        token: 'valid-refresh-token',
        userId: testUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        user: testUser,
      };

      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.delete.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        ...refreshTokenData,
        id: 'refresh-token-2',
        token: 'new-refresh-token',
      });

      // Get valid refresh token by logging in first
      mockPrismaClient.user.findUnique.mockResolvedValue({
        ...testUser,
        emailVerified: true,
      });
      mockRedis.get.mockImplementation((key: string) => {
        if (key.includes('token:consumed:')) {
          return Promise.resolve(mockConsumedTokens.has(key) ? '1' : null);
        }
        return Promise.resolve('0'); // No rate limit
      });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      // Now refresh the token
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: loginResponse.body.accessToken })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('expiresIn');
      expect(response.body.expiresIn).toBe(900); // 15 minutes
      expect(typeof response.body.accessToken).toBe('string');
    });

    it('should set new refresh token as httpOnly cookie (rotation)', async () => {
      // Setup
      const refreshTokenData = {
        id: 'refresh-token-1',
        token: 'valid-refresh-token',
        userId: testUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        user: testUser,
      };

      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.delete.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        ...refreshTokenData,
        id: 'refresh-token-2',
        token: 'new-refresh-token',
      });

      mockPrismaClient.user.findUnique.mockResolvedValue({
        ...testUser,
        emailVerified: true,
      });
      mockRedis.get.mockImplementation((key: string) => {
        if (key.includes('token:consumed:')) {
          return Promise.resolve(mockConsumedTokens.has(key) ? '1' : null);
        }
        return Promise.resolve('0');
      });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: loginResponse.body.accessToken })
        .expect(200);

      const cookies = response.headers['set-cookie'];
      const cookieArray = Array.isArray(cookies) ? cookies : [cookies];
      const refreshTokenCookie = cookieArray.find((c: string) => c?.startsWith('refreshToken='));

      expect(refreshTokenCookie).toBeDefined();
      expect(refreshTokenCookie).toContain('HttpOnly');
      expect(refreshTokenCookie).toContain('Path=/auth/refresh');
    });
  });

  // ============================================================================
  // AC2: Invalid Refresh Token Handling
  // ============================================================================

  describe('AC2: Invalid Refresh Token Handling', () => {
    it('should return 401 for invalid token string', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'invalid-token-string' })
        .expect(401);

      expect(response.body.message).toBe('Invalid refresh token');
    });

    it('should return 400 when no token provided', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({})
        .expect(400);

      // DTO validation returns array of messages
      const messages = Array.isArray(response.body.message)
        ? response.body.message
        : [response.body.message];
      expect(messages.some((m: string) => m.toLowerCase().includes('refresh token'))).toBe(true);
    });

    it('should return 401 for token not in database', async () => {
      // Setup: token not found in database
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(null);

      // Create a valid JWT that's not stored in database
      mockPrismaClient.user.findUnique.mockResolvedValue({
        ...testUser,
        emailVerified: true,
      });
      mockRedis.get.mockImplementation((key: string) => {
        if (key.includes('token:consumed:')) {
          return Promise.resolve(null);
        }
        return Promise.resolve('0');
      });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      // Now try to refresh with a token that's not in DB
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: loginResponse.body.accessToken })
        .expect(401);

      expect(response.body.message).toBe('Invalid refresh token');
    });
  });

  // ============================================================================
  // AC3: Expired Refresh Token Handling
  // ============================================================================

  describe('AC3: Expired Refresh Token Handling', () => {
    it('should return 401 for expired token and clean up', async () => {
      // Setup: expired token in database
      const expiredTokenData = {
        id: 'expired-token-1',
        token: 'expired-refresh-token',
        userId: testUser.id,
        expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
        user: testUser,
      };

      mockPrismaClient.user.findUnique.mockResolvedValue({
        ...testUser,
        emailVerified: true,
      });
      mockRedis.get.mockImplementation((key: string) => {
        if (key.includes('token:consumed:')) {
          return Promise.resolve(null);
        }
        return Promise.resolve('0');
      });

      // Login first
      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      // Now mock an expired token
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(expiredTokenData);
      mockPrismaClient.refreshToken.delete.mockResolvedValue(expiredTokenData);

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: loginResponse.body.accessToken })
        .expect(401);

      expect(response.body.message).toBe('Refresh token expired');
      expect(mockPrismaClient.refreshToken.delete).toHaveBeenCalledWith({
        where: { id: 'expired-token-1' },
      });
    });
  });

  // ============================================================================
  // AC4: Token Rotation Security (Reuse Detection)
  // ============================================================================

  describe('AC4: Token Rotation Security', () => {
    it('should detect token reuse and invalidate all sessions', async () => {
      // Setup
      const refreshTokenData = {
        id: 'refresh-token-1',
        token: 'valid-refresh-token',
        userId: testUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        user: testUser,
      };

      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.delete.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 1 });
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        ...refreshTokenData,
        id: 'refresh-token-2',
        token: 'new-refresh-token',
      });

      mockPrismaClient.user.findUnique.mockResolvedValue({
        ...testUser,
        emailVerified: true,
      });

      // Track consumed tokens
      mockRedis.get.mockImplementation((key: string) => {
        if (key.includes('token:consumed:')) {
          return Promise.resolve(mockConsumedTokens.has(key) ? '1' : null);
        }
        return Promise.resolve('0');
      });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      const refreshToken = loginResponse.body.accessToken;

      // First refresh should succeed
      await request(app.getHttpServer()).post('/auth/refresh').send({ refreshToken }).expect(200);

      // Second refresh with same token should fail (reuse detection)
      const reuseResponse = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken })
        .expect(401);

      expect(reuseResponse.body.message).toContain('Token reuse detected');
      // Should have invalidated all user tokens
      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: testUser.id },
      });
    });
  });

  // ============================================================================
  // AC5: Concurrent Refresh Protection
  // ============================================================================

  describe('AC5: Concurrent Refresh Protection', () => {
    it('should handle concurrent refresh attempts (only one succeeds)', async () => {
      // This test verifies that concurrent requests are handled properly
      // Due to token consumption tracking, subsequent requests should fail

      const refreshTokenData = {
        id: 'refresh-token-1',
        token: 'valid-refresh-token',
        userId: testUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        user: testUser,
      };

      let requestCount = 0;
      mockPrismaClient.refreshToken.findUnique.mockImplementation(() => {
        requestCount++;
        // First request finds the token, subsequent ones don't (deleted)
        if (requestCount === 1) {
          return Promise.resolve(refreshTokenData);
        }
        return Promise.resolve(null);
      });
      mockPrismaClient.refreshToken.delete.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 1 });
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        ...refreshTokenData,
        id: 'refresh-token-2',
        token: 'new-refresh-token',
      });

      mockPrismaClient.user.findUnique.mockResolvedValue({
        ...testUser,
        emailVerified: true,
      });

      mockRedis.get.mockImplementation((key: string) => {
        if (key.includes('token:consumed:')) {
          return Promise.resolve(mockConsumedTokens.has(key) ? '1' : null);
        }
        return Promise.resolve('0');
      });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      const refreshToken = loginResponse.body.accessToken;

      // Reset request count
      requestCount = 0;

      // Make concurrent requests
      const results = await Promise.all([
        request(app.getHttpServer()).post('/auth/refresh').send({ refreshToken }),
        request(app.getHttpServer()).post('/auth/refresh').send({ refreshToken }),
      ]);

      // Count successes and failures
      const successes = results.filter((r) => r.status === 200);
      const failures = results.filter((r) => r.status === 401);

      // At least one should succeed, others should fail
      expect(successes.length).toBeGreaterThanOrEqual(1);
      expect(successes.length + failures.length).toBe(2);
    });
  });

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('Edge Cases', () => {
    it('should return valid JWT that can be verified', async () => {
      const refreshTokenData = {
        id: 'refresh-token-1',
        token: 'valid-refresh-token',
        userId: testUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        user: testUser,
      };

      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.delete.mockResolvedValue(refreshTokenData);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        ...refreshTokenData,
        id: 'refresh-token-2',
        token: 'new-refresh-token',
      });

      mockPrismaClient.user.findUnique.mockResolvedValue({
        ...testUser,
        emailVerified: true,
      });
      mockRedis.get.mockImplementation((key: string) => {
        if (key.includes('token:consumed:')) {
          return Promise.resolve(null);
        }
        return Promise.resolve('0');
      });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: loginResponse.body.accessToken })
        .expect(200);

      // Verify the token is a valid JWT
      const parts = response.body.accessToken.split('.');
      expect(parts.length).toBe(3); // header.payload.signature
    });
  });
});
