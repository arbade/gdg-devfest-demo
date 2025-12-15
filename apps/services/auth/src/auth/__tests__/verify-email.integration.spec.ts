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
  },
};

// Mock Redis
const mockRedis = {
  setex: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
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
  verifyPassword: jest.fn().mockResolvedValue(true),
}));

describe('Email Verification Integration Tests (AC1-AC5)', () => {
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
  });

  describe('POST /auth/verify-email', () => {
    describe('AC1: Successful Verification', () => {
      it('should verify email with valid token', async () => {
        const mockUser = {
          id: 'user-uuid-123',
          email: 'test@example.com',
          name: 'Test User',
          passwordHash: 'hashed',
          phone: null,
          preferences: {},
          emailVerifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };

        // Token lookup returns userId
        mockRedis.get.mockResolvedValue('user-uuid-123');
        // User lookup returns user with unverified email
        mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
        // User update succeeds
        mockPrismaClient.user.update.mockResolvedValue({
          ...mockUser,
          emailVerifiedAt: new Date(),
        });

        const response = await request(app.getHttpServer())
          .post('/auth/verify-email')
          .send({ token: 'valid-verification-token' })
          .expect(200);

        expect(response.body.message).toBe('Email verified successfully');
        expect(response.body.verified).toBe(true);
        expect(response.body.userId).toBe('user-uuid-123');

        // Verify token was deleted (single-use)
        expect(mockRedis.del).toHaveBeenCalledWith(
          expect.stringContaining('verify:email:valid-verification-token')
        );
      });

      it('should update emailVerifiedAt in database', async () => {
        const mockUser = {
          id: 'user-uuid-456',
          email: 'test2@example.com',
          name: 'Test User 2',
          passwordHash: 'hashed',
          emailVerifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockRedis.get.mockResolvedValue('user-uuid-456');
        mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
        mockPrismaClient.user.update.mockResolvedValue({
          ...mockUser,
          emailVerifiedAt: new Date(),
        });

        await request(app.getHttpServer())
          .post('/auth/verify-email')
          .send({ token: 'another-valid-token' })
          .expect(200);

        expect(mockPrismaClient.user.update).toHaveBeenCalledWith({
          where: { id: 'user-uuid-456' },
          data: { emailVerifiedAt: expect.any(Date) },
        });
      });
    });

    describe('AC2: Invalid Token Handling', () => {
      it('should reject invalid token with 400', async () => {
        // Token not found in Redis
        mockRedis.get.mockResolvedValue(null);

        const response = await request(app.getHttpServer())
          .post('/auth/verify-email')
          .send({ token: 'invalid-token' })
          .expect(400);

        expect(response.body.message).toContain('Invalid or expired');
      });

      it('should reject if user not found', async () => {
        mockRedis.get.mockResolvedValue('non-existent-user-id');
        mockPrismaClient.user.findUnique.mockResolvedValue(null);

        const response = await request(app.getHttpServer())
          .post('/auth/verify-email')
          .send({ token: 'orphan-token' })
          .expect(400);

        expect(response.body.message).toContain('Invalid or expired');
      });

      it('should reject empty token', async () => {
        await request(app.getHttpServer())
          .post('/auth/verify-email')
          .send({ token: '' })
          .expect(400);
      });

      it('should reject missing token', async () => {
        await request(app.getHttpServer()).post('/auth/verify-email').send({}).expect(400);
      });
    });

    describe('AC5: Already Verified', () => {
      it('should reject verification if email already verified', async () => {
        const alreadyVerifiedUser = {
          id: 'verified-user-id',
          email: 'verified@example.com',
          name: 'Verified User',
          emailVerifiedAt: new Date('2024-01-01'),
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockRedis.get.mockResolvedValue('verified-user-id');
        mockPrismaClient.user.findUnique.mockResolvedValue(alreadyVerifiedUser);

        const response = await request(app.getHttpServer())
          .post('/auth/verify-email')
          .send({ token: 'token-for-verified-user' })
          .expect(400);

        expect(response.body.message).toContain('already verified');

        // Token should be cleaned up even for already-verified users
        expect(mockRedis.del).toHaveBeenCalled();
      });
    });
  });

  describe('POST /auth/resend-verification', () => {
    describe('AC4: Resend Verification Email', () => {
      it('should accept request for unverified email', async () => {
        const unverifiedUser = {
          id: 'unverified-user-id',
          email: 'unverified@example.com',
          name: 'Unverified User',
          passwordHash: 'hashed',
          emailVerifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockPrismaClient.user.findUnique.mockResolvedValue(unverifiedUser);

        const response = await request(app.getHttpServer())
          .post('/auth/resend-verification')
          .send({ email: 'unverified@example.com' })
          .expect(200);

        expect(response.body.message).toContain('If the email exists');

        // New token should be stored
        expect(mockRedis.setex).toHaveBeenCalledWith(
          expect.stringContaining('verify:email:'),
          86400,
          'unverified-user-id'
        );
      });

      it('should return 200 for verified email (no enumeration)', async () => {
        const verifiedUser = {
          id: 'verified-user-id',
          email: 'verified@example.com',
          name: 'Verified User',
          passwordHash: 'hashed',
          emailVerifiedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        mockPrismaClient.user.findUnique.mockResolvedValue(verifiedUser);

        const response = await request(app.getHttpServer())
          .post('/auth/resend-verification')
          .send({ email: 'verified@example.com' })
          .expect(200);

        expect(response.body.message).toContain('If the email exists');

        // No new token should be stored for verified users
        expect(mockRedis.setex).not.toHaveBeenCalled();
      });

      it('should return 200 for non-existent email (no enumeration)', async () => {
        mockPrismaClient.user.findUnique.mockResolvedValue(null);

        const response = await request(app.getHttpServer())
          .post('/auth/resend-verification')
          .send({ email: 'nonexistent@example.com' })
          .expect(200);

        expect(response.body.message).toContain('If the email exists');

        // No token should be stored
        expect(mockRedis.setex).not.toHaveBeenCalled();
      });

      it('should reject invalid email format', async () => {
        await request(app.getHttpServer())
          .post('/auth/resend-verification')
          .send({ email: 'not-an-email' })
          .expect(400);
      });

      it('should reject missing email', async () => {
        await request(app.getHttpServer()).post('/auth/resend-verification').send({}).expect(400);
      });
    });
  });
});
