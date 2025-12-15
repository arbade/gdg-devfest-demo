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

describe('Registration Integration Tests (AC1-AC6)', () => {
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

  describe('POST /auth/register', () => {
    describe('AC1: Successful Registration', () => {
      it('should register a new user and return message and userId', async () => {
        const mockUser = {
          id: 'test-uuid-123',
          email: 'test@example.com',
          name: 'Test User',
          passwordHash: 'argon2-hashed-password',
          phone: null,
          preferences: {},
          emailVerifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };

        mockPrismaClient.user.findUnique.mockResolvedValue(null); // No existing user
        mockPrismaClient.user.create.mockResolvedValue(mockUser);

        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'test@example.com',
            password: 'Password123!',
            name: 'Test User',
          })
          .expect(201);

        expect(response.body.message).toBe('Registration successful. Please verify your email.');
        expect(response.body.userId).toBe('test-uuid-123');
        expect(response.body.accessToken).toBeUndefined(); // Should not include tokens
        expect(response.body.refreshToken).toBeUndefined();
        expect(response.body.user).toBeUndefined(); // Should not include user object
      });

      it('should normalize email to lowercase', async () => {
        const mockUser = {
          id: 'test-uuid-456',
          email: 'uppercase@example.com',
          name: 'Test User',
          passwordHash: 'argon2-hashed-password',
          phone: null,
          preferences: {},
          emailVerifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };

        mockPrismaClient.user.findUnique.mockResolvedValue(null);
        mockPrismaClient.user.create.mockResolvedValue(mockUser);

        await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'UPPERCASE@EXAMPLE.COM',
            password: 'Password123!',
            name: 'Test User',
          })
          .expect(201);

        expect(mockPrismaClient.user.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              email: 'uppercase@example.com', // Should be lowercase
            }),
          })
        );
      });
    });

    describe('AC2: Email Validation', () => {
      it('should reject invalid email format', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'invalid-email',
            password: 'Password123!',
            name: 'Test User',
          })
          .expect(400);

        const messages = Array.isArray(response.body.message)
          ? response.body.message.join(' ')
          : response.body.message;
        expect(messages.toLowerCase()).toContain('email');
      });

      it('should reject duplicate email with 409 Conflict', async () => {
        mockPrismaClient.user.findUnique.mockResolvedValue({
          id: 'existing-user',
          email: 'existing@example.com',
        });

        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'existing@example.com',
            password: 'Password123!',
            name: 'Test User',
          })
          .expect(409);

        expect(response.body.message).toContain('already exists');
      });

      it('should reject empty email', async () => {
        await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: '',
            password: 'Password123!',
            name: 'Test User',
          })
          .expect(400);
      });
    });

    describe('AC3: Password Validation', () => {
      it('should reject password without uppercase letter', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'test@example.com',
            password: 'password123!',
            name: 'Test User',
          })
          .expect(400);

        const messages = Array.isArray(response.body.message)
          ? response.body.message.join(' ')
          : response.body.message;
        expect(messages.toLowerCase()).toContain('password');
      });

      it('should reject password without lowercase letter', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'test@example.com',
            password: 'PASSWORD123!',
            name: 'Test User',
          })
          .expect(400);

        const messages = Array.isArray(response.body.message)
          ? response.body.message.join(' ')
          : response.body.message;
        expect(messages.toLowerCase()).toContain('password');
      });

      it('should reject password without number', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'test@example.com',
            password: 'Password!!!',
            name: 'Test User',
          })
          .expect(400);

        const messages = Array.isArray(response.body.message)
          ? response.body.message.join(' ')
          : response.body.message;
        expect(messages.toLowerCase()).toContain('password');
      });

      it('should reject password without special character', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'test@example.com',
            password: 'Password123',
            name: 'Test User',
          })
          .expect(400);

        const messages = Array.isArray(response.body.message)
          ? response.body.message.join(' ')
          : response.body.message;
        expect(messages.toLowerCase()).toContain('password');
      });

      it('should reject password shorter than 8 characters', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'test@example.com',
            password: 'Pass1!',
            name: 'Test User',
          })
          .expect(400);

        const messages = Array.isArray(response.body.message)
          ? response.body.message.join(' ')
          : response.body.message;
        expect(messages).toContain('8 characters');
      });
    });

    describe('AC5: Email Verification Token', () => {
      it('should generate and store verification token in Redis', async () => {
        const mockUser = {
          id: 'test-uuid-789',
          email: 'verify@example.com',
          name: 'Test User',
          passwordHash: 'argon2-hashed-password',
          phone: null,
          preferences: {},
          emailVerifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };

        mockPrismaClient.user.findUnique.mockResolvedValue(null);
        mockPrismaClient.user.create.mockResolvedValue(mockUser);

        await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'verify@example.com',
            password: 'Password123!',
            name: 'Test User',
          })
          .expect(201);

        // Verify Redis was called to store the token
        expect(mockRedis.setex).toHaveBeenCalledWith(
          expect.stringMatching(/^test:verify:email:/),
          86400, // 24 hours TTL
          'test-uuid-789'
        );
      });
    });

    describe('AC6: Error Responses', () => {
      it('should return 400 for missing required fields', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'test@example.com',
            // missing password and name
          })
          .expect(400);

        expect(response.body.statusCode).toBe(400);
        expect(response.body.error).toBe('Bad Request');
      });

      it('should return validation error details', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send({
            email: 'invalid',
            password: 'weak',
            name: '',
          })
          .expect(400);

        expect(response.body.message).toBeDefined();
        expect(Array.isArray(response.body.message)).toBe(true);
        expect(response.body.message.length).toBeGreaterThan(0);
      });
    });
  });
});
