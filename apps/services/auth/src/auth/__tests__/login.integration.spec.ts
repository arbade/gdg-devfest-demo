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

// Mock Redis
const mockRedis = {
  setex: jest.fn(),
  get: jest.fn(),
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
    return Promise.resolve(password === 'correctpassword');
  }),
}));

describe('Login Integration Tests (AC1-AC5)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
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
    mockRedis.get.mockResolvedValue(null); // Default: no rate limit
    mockRedis.incr.mockResolvedValue(1);
    mockRedis.ttl.mockResolvedValue(900);
  });

  describe('POST /auth/login - AC1: Successful Login', () => {
    it('should return access token and user info for verified user', async () => {
      const mockUser = {
        id: 'user-uuid-123',
        email: 'test@example.com',
        name: 'Test User',
        passwordHash: 'argon2-hashed-password',
        phone: null,
        preferences: {},
        emailVerifiedAt: new Date(), // Verified
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 'token-1',
        token: 'mock-refresh-token',
        userId: 'user-uuid-123',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'test@example.com', password: 'correctpassword' })
        .expect(200);

      // Check response body (AC5)
      expect(response.body.user).toBeDefined();
      expect(response.body.user.id).toBe('user-uuid-123');
      expect(response.body.user.email).toBe('test@example.com');
      expect(response.body.user.name).toBe('Test User');
      expect(response.body.user.emailVerified).toBe(true);
      expect(response.body.accessToken).toBeDefined();
      expect(response.body.expiresIn).toBe(900);

      // Refresh token should NOT be in response body (should be in cookie)
      expect(response.body.refreshToken).toBeUndefined();

      // Check httpOnly cookie is set (AC1)
      const cookieHeader = response.headers['set-cookie'];
      expect(cookieHeader).toBeDefined();
      const cookies = Array.isArray(cookieHeader) ? cookieHeader : [cookieHeader];
      expect(cookies.some((c: string) => c.includes('refreshToken='))).toBe(true);
      expect(cookies.some((c: string) => c.includes('HttpOnly'))).toBe(true);

      // Rate limit should be cleared on success
      expect(mockRedis.del).toHaveBeenCalledWith(expect.stringContaining('rate:login:'));
    });

    it('should include correct user fields in response (AC5)', async () => {
      const mockUser = {
        id: 'user-uuid-456',
        email: 'user@example.com',
        name: 'John Doe',
        passwordHash: 'argon2-hashed-password',
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 'token-2',
        token: 'mock-token',
        userId: 'user-uuid-456',
        expiresAt: new Date(),
      });

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'user@example.com', password: 'correctpassword' })
        .expect(200);

      // No sensitive data exposed (AC5)
      expect(response.body.user.passwordHash).toBeUndefined();
      expect(response.body.user.password).toBeUndefined();
    });
  });

  describe('POST /auth/login - AC2: Email Verification Required', () => {
    it('should reject login for unverified email with 401', async () => {
      const unverifiedUser = {
        id: 'user-unverified',
        email: 'unverified@example.com',
        name: 'Unverified User',
        passwordHash: 'argon2-hashed-password',
        emailVerifiedAt: null, // Not verified
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(unverifiedUser);

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'unverified@example.com', password: 'correctpassword' })
        .expect(401);

      expect(response.body.message).toBe('Please verify your email before logging in');

      // No tokens should be created
      expect(mockPrismaClient.refreshToken.create).not.toHaveBeenCalled();
    });

    it('should not increment rate limit for unverified user (legitimate user)', async () => {
      const unverifiedUser = {
        id: 'user-unverified-2',
        email: 'unverified2@example.com',
        name: 'Another Unverified User',
        passwordHash: 'argon2-hashed-password',
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(unverifiedUser);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'unverified2@example.com', password: 'correctpassword' })
        .expect(401);

      // Rate limit should NOT be incremented for unverified email rejection
      // (only for wrong credentials)
      expect(mockRedis.incr).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/login - AC3: Invalid Credentials Handling', () => {
    it('should return generic error for invalid password', async () => {
      const mockUser = {
        id: 'user-uuid-789',
        email: 'valid@example.com',
        name: 'Valid User',
        passwordHash: 'argon2-hashed-password',
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'valid@example.com', password: 'wrongpassword' })
        .expect(401);

      // Generic message - doesn't reveal that password was wrong (AC3)
      expect(response.body.message).toBe('Invalid credentials');

      // Rate limit should be incremented
      expect(mockRedis.incr).toHaveBeenCalled();
    });

    it('should return generic error for non-existent email', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'nonexistent@example.com', password: 'anypassword' })
        .expect(401);

      // Same generic message - doesn't reveal that email doesn't exist (AC3)
      expect(response.body.message).toBe('Invalid credentials');

      // Rate limit should be incremented
      expect(mockRedis.incr).toHaveBeenCalled();
    });

    it('should reject invalid email format with 401', async () => {
      // DTO validation happens, but LocalAuthGuard converts to 401
      // This is acceptable as we don't want to leak info about valid vs invalid formats
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'invalid-email', password: 'password123' })
        .expect(401);

      expect(response.body.message).toBe('Invalid credentials');
    });

    it('should reject missing password with 401', async () => {
      // Missing password causes auth failure, treated as invalid credentials
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'test@example.com' })
        .expect(401);

      expect(response.body.message).toBeDefined();
    });
  });

  describe('POST /auth/login - AC4: Rate Limiting', () => {
    it('should return 429 after 5 failed attempts', async () => {
      // Simulate 5 previous failed attempts
      mockRedis.get.mockResolvedValue('5');
      mockRedis.ttl.mockResolvedValue(600); // 10 minutes remaining

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'attacker@example.com', password: 'guess1' })
        .expect(429);

      expect(response.body.message).toContain('Too many login attempts');
      expect(response.body.retryAfter).toBeDefined();
    });

    it('should increment counter on failed login', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);
      mockRedis.get.mockResolvedValue('2'); // 2 previous attempts

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'test@example.com', password: 'wrongpassword' })
        .expect(401);

      // Should increment the counter
      expect(mockRedis.incr).toHaveBeenCalledWith(expect.stringContaining('rate:login:'));
    });

    it('should clear counter on successful login', async () => {
      const mockUser = {
        id: 'user-rate-limit',
        email: 'ratelimit@example.com',
        name: 'Rate Limited User',
        passwordHash: 'argon2-hashed-password',
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 'token-rl',
        token: 'mock-token',
        userId: 'user-rate-limit',
        expiresAt: new Date(),
      });
      mockRedis.get.mockResolvedValue('3'); // 3 previous failed attempts

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'ratelimit@example.com', password: 'correctpassword' })
        .expect(200);

      // Should clear the rate limit counter
      expect(mockRedis.del).toHaveBeenCalledWith(expect.stringContaining('rate:login:'));
    });
  });

  describe('POST /auth/login - Cookie Behavior', () => {
    it('should set httpOnly cookie with correct options', async () => {
      const mockUser = {
        id: 'user-cookie',
        email: 'cookie@example.com',
        name: 'Cookie User',
        passwordHash: 'argon2-hashed-password',
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 'token-cookie',
        token: 'mock-refresh-token',
        userId: 'user-cookie',
        expiresAt: new Date(),
      });

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'cookie@example.com', password: 'correctpassword' })
        .expect(200);

      const cookieHeader = response.headers['set-cookie'];
      expect(cookieHeader).toBeDefined();

      const cookies = Array.isArray(cookieHeader) ? cookieHeader : [cookieHeader];
      const refreshTokenCookie = cookies.find((c: string) => c.startsWith('refreshToken='));
      expect(refreshTokenCookie).toBeDefined();
      expect(refreshTokenCookie).toContain('HttpOnly');
      expect(refreshTokenCookie).toContain('Path=/auth');
      expect(refreshTokenCookie).toContain('SameSite=Lax');
    });
  });
});
