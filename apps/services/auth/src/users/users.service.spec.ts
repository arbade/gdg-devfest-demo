import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { UsersService } from './users.service';

// Mock password utilities
const mockHashPassword = jest.fn().mockResolvedValue('argon2-hashed-password');
const mockVerifyPassword = jest.fn().mockImplementation((_hash: string, password: string) => {
  // Return true only if the password is 'correctpassword'
  return Promise.resolve(password === 'correctpassword');
});

jest.mock('../common/utils/password.util', () => ({
  hashPassword: mockHashPassword,
  verifyPassword: mockVerifyPassword,
}));

// Mock PrismaClient
const mockPrismaClient = {
  $connect: jest.fn(),
  $disconnect: jest.fn(),
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
};

// Mock the PrismaClient constructor
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => mockPrismaClient),
}));

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService],
    }).compile();

    service = module.get<UsersService>(UsersService);

    // Reset all mocks
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should connect to database', async () => {
      await service.onModuleInit();
      expect(mockPrismaClient.$connect).toHaveBeenCalled();
    });
  });

  describe('onModuleDestroy', () => {
    it('should disconnect from database', async () => {
      await service.onModuleDestroy();
      expect(mockPrismaClient.$disconnect).toHaveBeenCalled();
    });
  });

  describe('create', () => {
    const registerDto = {
      email: 'test@example.com',
      password: 'Password123!',
      name: 'Test User',
      phone: '+1234567890',
    };

    it('should create a new user', async () => {
      const mockCreatedUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        phone: '+1234567890',
        passwordHash: 'hashed_Password123!',
        avatarUrl: null,
        preferences: {},
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(null);
      mockPrismaClient.user.create.mockResolvedValue(mockCreatedUser);

      const result = await service.create(registerDto);

      expect(result.email).toBe('test@example.com');
      expect(result.name).toBe('Test User');
      expect(result.passwordHash).toBe(''); // Should not expose hash
      expect(mockPrismaClient.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'test@example.com',
          name: 'Test User',
        }),
      });
    });

    it('should throw ConflictException if user exists', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue({ id: 'existing-user' });

      await expect(service.create(registerDto)).rejects.toThrow(ConflictException);
    });
  });

  describe('findById', () => {
    it('should return user by id', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        phone: null,
        passwordHash: 'hashed',
        avatarUrl: null,
        preferences: {},
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findById('user-1');

      expect(result).not.toBeNull();
      expect(result?.id).toBe('user-1');
      expect(result?.passwordHash).toBe(''); // Should not expose hash
    });

    it('should return null if user not found', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      const result = await service.findById('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('findByEmail', () => {
    it('should return user with password hash by email', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        phone: null,
        passwordHash: 'hashed_password',
        avatarUrl: null,
        preferences: {},
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findByEmail('test@example.com');

      expect(result).not.toBeNull();
      expect(result?.passwordHash).toBe('hashed_password'); // Should include hash for auth
    });
  });

  describe('validatePassword', () => {
    it('should return true for valid password', async () => {
      const mockUser = {
        id: 'user-1',
        passwordHash: 'hashed_correctpassword',
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.validatePassword('user-1', 'correctpassword');

      expect(result).toBe(true);
    });

    it('should return false for invalid password', async () => {
      const mockUser = {
        id: 'user-1',
        passwordHash: 'hashed_correctpassword',
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.validatePassword('user-1', 'wrongpassword');

      expect(result).toBe(false);
    });

    it('should return false if user not found', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      const result = await service.validatePassword('non-existent', 'password');

      expect(result).toBe(false);
    });
  });

  describe('update', () => {
    it('should update user data', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        phone: null,
        passwordHash: 'hashed',
        avatarUrl: null,
        preferences: {},
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      const updatedUser = { ...mockUser, name: 'Updated Name' };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.user.update.mockResolvedValue(updatedUser);

      const result = await service.update('user-1', { name: 'Updated Name' });

      expect(result.name).toBe('Updated Name');
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      await expect(service.update('non-existent', { name: 'Test' })).rejects.toThrow(
        NotFoundException
      );
    });
  });

  describe('updatePreferences', () => {
    it('should update user preferences with cuisine and priceRange', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        phone: null,
        passwordHash: 'hashed',
        avatarUrl: null,
        preferences: { cuisine: [], priceRange: 2 },
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      const updatedUser = {
        ...mockUser,
        preferences: {
          cuisine: ['Italian', 'Japanese'],
          priceRange: 3,
        },
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.user.update.mockResolvedValue(updatedUser);

      const result = await service.updatePreferences('user-1', {
        cuisine: ['Italian', 'Japanese'],
        priceRange: 3,
      });

      expect(result.preferences).toEqual({
        cuisine: ['Italian', 'Japanese'],
        priceRange: 3,
      });
    });

    it('should update notification preferences with deep merge', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        phone: null,
        passwordHash: 'hashed',
        avatarUrl: null,
        preferences: {
          notifications: { email: true, sms: false, push: true },
        },
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      const updatedUser = {
        ...mockUser,
        preferences: {
          notifications: { email: true, sms: true, push: true },
        },
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.user.update.mockResolvedValue(updatedUser);

      const result = await service.updatePreferences('user-1', {
        notifications: { sms: true },
      });

      expect(result.preferences).toEqual({
        notifications: { email: true, sms: true, push: true },
      });
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updatePreferences('non-existent', { cuisine: ['Italian'] })
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('markEmailVerified', () => {
    it('should mark email as verified with current timestamp', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        phone: null,
        passwordHash: 'hashed',
        avatarUrl: null,
        preferences: {},
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      const verifiedUser = {
        ...mockUser,
        emailVerifiedAt: new Date(),
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.user.update.mockResolvedValue(verifiedUser);

      const result = await service.markEmailVerified('user-1');

      expect(result.emailVerified).toBe(true);
      expect(mockPrismaClient.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { emailVerifiedAt: expect.any(Date) },
      });
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      await expect(service.markEmailVerified('non-existent')).rejects.toThrow(NotFoundException);
    });

    it('should return user with emailVerified=true after marking', async () => {
      const mockUser = {
        id: 'user-2',
        email: 'another@example.com',
        name: 'Another User',
        phone: '+1234567890',
        passwordHash: 'hashed',
        avatarUrl: null,
        preferences: { notifications: true },
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      const verifiedAt = new Date();
      const verifiedUser = {
        ...mockUser,
        emailVerifiedAt: verifiedAt,
      };

      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.user.update.mockResolvedValue(verifiedUser);

      const result = await service.markEmailVerified('user-2');

      expect(result.id).toBe('user-2');
      expect(result.email).toBe('another@example.com');
      expect(result.emailVerified).toBe(true);
      expect(result.passwordHash).toBe(''); // Should not expose hash
    });
  });

  describe('updatePassword', () => {
    const mockUser = {
      id: 'user-1',
      email: 'test@example.com',
      name: 'Test User',
      phone: null,
      passwordHash: 'old-hashed-password',
      avatarUrl: null,
      preferences: {},
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    it('should update password with hashed value', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.user.update.mockResolvedValue({
        ...mockUser,
        passwordHash: 'argon2-hashed-password',
      });

      await service.updatePassword('user-1', 'NewSecurePass123!');

      expect(mockPrismaClient.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { passwordHash: 'argon2-hashed-password' },
      });
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(null);

      await expect(service.updatePassword('non-existent', 'NewPass123!')).rejects.toThrow(
        NotFoundException
      );
    });

    it('should call hashPassword utility with new password', async () => {
      // Use the mocked hashPassword function
      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.user.update.mockResolvedValue(mockUser);

      await service.updatePassword('user-1', 'MyNewPassword123!');

      expect(mockHashPassword).toHaveBeenCalledWith('MyNewPassword123!');
    });

    it('should not return any value (void)', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaClient.user.update.mockResolvedValue(mockUser);

      const result = await service.updatePassword('user-1', 'NewPass123!');

      expect(result).toBeUndefined();
    });
  });
});
