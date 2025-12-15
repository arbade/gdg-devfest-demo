/**
 * Integration Tests for User Logout (Story 2.7)
 *
 * Tests cover:
 * - AC1: Successful logout (current session) - 204 No Content response
 * - AC2: Logout all devices - invalidates ALL refresh tokens
 * - AC3: Cookie clearing - httpOnly cookie cleared with correct options
 * - AC4: Audit logging - all logout events logged
 * - AC5: Authorization required - 401 without valid access token
 *
 * NOTE: Single-session logout (AC1 with specific token) is tested in unit tests
 * (auth.service.spec.ts). Integration tests don't have cookie-parser middleware
 * installed, so request.cookies is undefined and tests fall back to all-devices
 * logout behavior. This is acceptable because:
 * 1. Unit tests verify the specific token deletion logic
 * 2. Integration tests verify the HTTP layer (response codes, headers, auth)
 * 3. Cookie clearing is verified via Set-Cookie header inspection
 */

import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

import { AuthController } from '../auth.controller';
import { AuthService } from '../auth.service';
import { UsersService } from '../../users/users.service';
import { RedisService } from '../../common/services/redis.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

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

// Track deleted refresh tokens (simulates database)
const deletedTokensLog: Array<{ userId: string; token?: string }> = [];

// Mock PrismaClient for refresh token operations
const mockPrismaClient = {
  $connect: jest.fn(),
  $disconnect: jest.fn(),
  refreshToken: {
    create: jest.fn(),
    findUnique: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn().mockImplementation(({ where }) => {
      deletedTokensLog.push(where);
      return Promise.resolve({ count: where.token ? 1 : 3 });
    }),
  },
};

// Mock the PrismaClient constructor
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => mockPrismaClient),
}));

// Mock RedisService
const mockRedisService = {
  generateVerificationToken: jest.fn(),
  storeEmailVerificationToken: jest.fn(),
  getEmailVerificationToken: jest.fn(),
  deleteEmailVerificationToken: jest.fn(),
  consumeTokenIfNotConsumed: jest.fn().mockResolvedValue(true),
  isTokenConsumed: jest.fn().mockResolvedValue(false),
  getPasswordResetToken: jest.fn(),
  deletePasswordResetToken: jest.fn(),
  storePasswordResetToken: jest.fn(),
};

// Mock UsersService
const mockUsersService = {
  findByEmail: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  validatePassword: jest.fn(),
  markEmailVerified: jest.fn(),
  updatePassword: jest.fn(),
};

// Mock JwtService
const mockJwtService = {
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
  verify: jest.fn().mockReturnValue({ sub: testUser.id, email: testUser.email }),
};

describe('Logout Integration Tests (Story 2.7)', () => {
  let app: INestApplication;
  let authService: AuthService;

  // Helper to create a mock authenticated request
  const makeAuthenticatedRequest = (
    method: 'post' | 'get',
    path: string,
    accessToken = 'valid-access-token'
  ) => {
    return request(app.getHttpServer())[method](path).set('Authorization', `Bearer ${accessToken}`);
  };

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
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const request = context.switchToHttp().getRequest();
          const authHeader = request.headers.authorization;

          if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new UnauthorizedException('Unauthorized');
          }

          const token = authHeader.split(' ')[1];
          if (token === 'invalid-token') {
            throw new UnauthorizedException('Unauthorized');
          }

          // Inject user into request (simulates JwtAuthGuard behavior)
          request.user = { id: testUser.id, email: testUser.email };
          return true;
        },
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

    authService = moduleFixture.get<AuthService>(AuthService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    deletedTokensLog.length = 0;
  });

  // ============================================================================
  // AC1: Successful Logout (Current Session)
  // ============================================================================

  describe('AC1: Successful Logout (Current Session)', () => {
    it('should return 204 No Content on successful logout', async () => {
      await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);
    });

    it('should return no body with 204 response', async () => {
      const response = await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);

      // 204 No Content should have no body
      expect(response.body).toEqual({});
    });

    it('should delete all tokens when allDevices is false but no cookie provided', async () => {
      // When no cookie is provided, the controller passes undefined to service
      // which falls back to all-devices logout
      await makeAuthenticatedRequest('post', '/auth/logout')
        .send({ allDevices: false })
        .expect(204);

      // Without a cookie, it should fall back to deleting all tokens
      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: testUser.id },
      });
    });

    it('should call service with correct parameters (default behavior)', async () => {
      await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);

      // With no cookie and no allDevices flag, falls back to all tokens
      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: testUser.id },
      });
    });
  });

  // ============================================================================
  // AC2: Logout All Devices
  // ============================================================================

  describe('AC2: Logout All Devices', () => {
    it('should delete ALL refresh tokens when allDevices is true', async () => {
      await makeAuthenticatedRequest('post', '/auth/logout').send({ allDevices: true }).expect(204);

      // Verify deleteMany was called for all user tokens (no specific token)
      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: testUser.id },
      });
    });

    it('should invalidate all sessions when allDevices is true regardless of other conditions', async () => {
      await makeAuthenticatedRequest('post', '/auth/logout').send({ allDevices: true }).expect(204);

      // allDevices: true should always delete all tokens
      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: testUser.id },
      });
    });
  });

  // ============================================================================
  // AC3: Cookie Clearing (tested via Set-Cookie header check)
  // ============================================================================

  describe('AC3: Cookie Clearing', () => {
    it('should set Clear-Cookie header for refreshToken', async () => {
      const response = await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);

      // Check that the cookie is being cleared
      const setCookieHeader = response.headers['set-cookie'];
      expect(setCookieHeader).toBeDefined();
      expect(setCookieHeader[0]).toContain('refreshToken=');
      // Cookie should be cleared (empty value or expired)
      expect(setCookieHeader[0]).toMatch(/refreshToken=;|Expires=.*1970/);
    });

    it('should clear cookie with correct path', async () => {
      const response = await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);

      const setCookieHeader = response.headers['set-cookie'];
      expect(setCookieHeader[0]).toContain('Path=/auth/refresh');
    });

    it('should clear cookie with httpOnly flag', async () => {
      const response = await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);

      const setCookieHeader = response.headers['set-cookie'];
      expect(setCookieHeader[0]).toContain('HttpOnly');
    });

    it('should clear cookie with SameSite=Lax', async () => {
      const response = await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);

      const setCookieHeader = response.headers['set-cookie'];
      expect(setCookieHeader[0]).toContain('SameSite=Lax');
    });
  });

  // ============================================================================
  // AC4: Audit Logging
  // ============================================================================

  describe('AC4: Audit Logging', () => {
    it('should log audit event on successful logout', async () => {
      const loggerSpy = jest.spyOn((authService as any).logger, 'log');

      await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);

      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('LOGOUT_AUDIT'));
    });

    it('should include userId in audit log', async () => {
      const loggerSpy = jest.spyOn((authService as any).logger, 'log');

      await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);

      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining(`"userId":"${testUser.id}"`));
    });

    it('should include allDevices flag in audit log', async () => {
      const loggerSpy = jest.spyOn((authService as any).logger, 'log');

      await makeAuthenticatedRequest('post', '/auth/logout').send({ allDevices: true }).expect(204);

      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"allDevices":true'));
    });

    it('should include sessionsTerminated count in audit log', async () => {
      const loggerSpy = jest.spyOn((authService as any).logger, 'log');

      await makeAuthenticatedRequest('post', '/auth/logout').send({ allDevices: true }).expect(204);

      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"sessionsTerminated"'));
    });
  });

  // ============================================================================
  // AC5: Authorization Required
  // ============================================================================

  describe('AC5: Authorization Required', () => {
    it('should return 401 without Authorization header', async () => {
      await request(app.getHttpServer()).post('/auth/logout').send({}).expect(401);
    });

    it('should return 401 with invalid token', async () => {
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', 'Bearer invalid-token')
        .send({})
        .expect(401);
    });

    it('should return 401 with malformed Authorization header', async () => {
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', 'malformed-header')
        .send({})
        .expect(401);
    });

    it('should NOT delete any tokens when unauthorized', async () => {
      await request(app.getHttpServer()).post('/auth/logout').send({}).expect(401);

      expect(mockPrismaClient.refreshToken.deleteMany).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // Input Validation
  // ============================================================================

  describe('Input Validation', () => {
    it('should accept empty body (all defaults)', async () => {
      await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);
    });

    it('should accept allDevices: true', async () => {
      await makeAuthenticatedRequest('post', '/auth/logout').send({ allDevices: true }).expect(204);
    });

    it('should accept allDevices: false', async () => {
      await makeAuthenticatedRequest('post', '/auth/logout')
        .send({ allDevices: false })
        .expect(204);
    });

    it('should reject non-boolean allDevices', async () => {
      const response = await makeAuthenticatedRequest('post', '/auth/logout')
        .send({ allDevices: 'yes' })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });
  });

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('Edge Cases', () => {
    it('should handle logout when user has no refresh tokens', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValueOnce({ count: 0 });

      await makeAuthenticatedRequest('post', '/auth/logout').send({}).expect(204);
    });

    it('should handle logout when user has multiple refresh tokens', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValueOnce({ count: 5 });

      await makeAuthenticatedRequest('post', '/auth/logout').send({ allDevices: true }).expect(204);

      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalled();
    });
  });
});
