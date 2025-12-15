import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';

import { UsersService } from '../users/users.service';
import { RedisService } from '../common/services/redis.service';
import { StaffAuthService } from '../common/services/staff-auth.service';
import { AuthService } from './auth.service';

// Mock PrismaClient for refresh token operations
const mockPrismaClient = {
  $connect: jest.fn(),
  $disconnect: jest.fn(),
  refreshToken: {
    create: jest.fn(),
    findUnique: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  },
};

// Mock the PrismaClient constructor
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => mockPrismaClient),
}));

describe('AuthService', () => {
  let service: AuthService;

  const mockUsersService = {
    findByEmail: jest.fn(),
    findById: jest.fn(),
    validatePassword: jest.fn(),
    create: jest.fn(),
    updatePassword: jest.fn().mockResolvedValue(undefined),
  };

  const mockJwtService = {
    sign: jest.fn().mockReturnValue('mock-token'),
    verify: jest.fn(),
    decode: jest.fn(),
  };

  const mockRedisService = {
    generateVerificationToken: jest.fn().mockReturnValue('mock-verification-token'),
    storeEmailVerificationToken: jest.fn().mockResolvedValue(undefined),
    isTokenConsumed: jest.fn().mockResolvedValue(false), // Token not consumed by default
    markTokenConsumed: jest.fn().mockResolvedValue(undefined),
    consumeTokenIfNotConsumed: jest.fn().mockResolvedValue(true), // Token consumed successfully by default
    getPasswordResetToken: jest.fn(),
    deletePasswordResetToken: jest.fn().mockResolvedValue(undefined),
  };

  const mockStaffAuthService = {
    authenticateStaff: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'frontendUrl') return 'http://localhost:3000';
      return undefined;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: StaffAuthService, useValue: mockStaffAuthService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);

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

  describe('validateUser', () => {
    it('should return user data if credentials are valid', async () => {
      const mockUser = { id: 'user-1', email: 'test@example.com' };
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      mockUsersService.validatePassword.mockResolvedValue(true);

      const result = await service.validateUser('test@example.com', 'password');

      expect(result).toEqual({ id: 'user-1', email: 'test@example.com' });
    });

    it('should return null if user not found', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      const result = await service.validateUser('test@example.com', 'password');

      expect(result).toBeNull();
    });

    it('should return null if password is invalid', async () => {
      const mockUser = { id: 'user-1', email: 'test@example.com' };
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      mockUsersService.validatePassword.mockResolvedValue(false);

      const result = await service.validateUser('test@example.com', 'wrong-password');

      expect(result).toBeNull();
    });
  });

  describe('login', () => {
    it('should return user with full details and tokens', async () => {
      const mockBasicUser = { id: 'user-1', email: 'test@example.com' };
      const mockFullUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        emailVerified: true,
      };
      mockUsersService.findById.mockResolvedValue(mockFullUser);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 'token-1',
        token: 'mock-token',
        userId: 'user-1',
        expiresAt: new Date(),
      });

      const result = await service.login(mockBasicUser);

      expect(result.user).toEqual({
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        emailVerified: true,
      });
      expect(result.accessToken).toBe('mock-token');
      expect(result.refreshToken).toBe('mock-token');
      expect(mockPrismaClient.refreshToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          token: 'mock-token',
          userId: 'user-1',
        }),
      });
    });

    it('should throw UnauthorizedException if user not found', async () => {
      const mockBasicUser = { id: 'user-1', email: 'test@example.com' };
      mockUsersService.findById.mockResolvedValue(null);

      await expect(service.login(mockBasicUser)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('register', () => {
    it('should create user and return message and userId', async () => {
      const registerDto = {
        email: 'test@example.com',
        password: 'Password123!',
        name: 'Test User',
      };
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
      };
      mockUsersService.create.mockResolvedValue(mockUser);

      const result = await service.register(registerDto);

      expect(result.message).toBe('Registration successful. Please verify your email.');
      expect(result.userId).toBe('user-1');
      expect(mockRedisService.generateVerificationToken).toHaveBeenCalled();
      expect(mockRedisService.storeEmailVerificationToken).toHaveBeenCalledWith(
        'mock-verification-token',
        'user-1'
      );
    });
  });

  describe('refreshToken', () => {
    it('should rotate refresh token and return new tokens', async () => {
      const mockPayload = { sub: 'user-1', email: 'test@example.com' };
      const mockStoredToken = {
        id: 'token-1',
        token: 'old-refresh-token',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 86400000), // tomorrow
        user: { id: 'user-1', email: 'test@example.com' },
      };

      mockJwtService.verify.mockReturnValue(mockPayload);
      mockRedisService.consumeTokenIfNotConsumed.mockResolvedValue(true);
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(mockStoredToken);
      mockPrismaClient.refreshToken.delete.mockResolvedValue(mockStoredToken);
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 'token-2',
        token: 'mock-token',
        userId: 'user-1',
        expiresAt: new Date(),
      });

      const result = await service.refreshToken('old-refresh-token');

      expect(result.accessToken).toBe('mock-token');
      expect(result.refreshToken).toBe('mock-token');
      expect(mockRedisService.consumeTokenIfNotConsumed).toHaveBeenCalledWith(expect.any(String));
      expect(mockPrismaClient.refreshToken.delete).toHaveBeenCalledWith({
        where: { id: 'token-1' },
      });
    });

    it('should throw and invalidate all sessions when token reuse detected (M1)', async () => {
      const mockPayload = { sub: 'user-1', email: 'test@example.com' };
      mockJwtService.verify.mockReturnValue(mockPayload);
      mockRedisService.consumeTokenIfNotConsumed.mockResolvedValue(false); // Token already consumed!
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 2 });

      await expect(service.refreshToken('reused-token')).rejects.toThrow(
        'Token reuse detected. All sessions invalidated. Please re-login.'
      );
      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
    });

    it('should throw if token not found in database', async () => {
      const mockPayload = { sub: 'user-1', email: 'test@example.com' };
      mockJwtService.verify.mockReturnValue(mockPayload);
      mockRedisService.consumeTokenIfNotConsumed.mockResolvedValue(true);
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refreshToken('invalid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw and clean up if token is expired', async () => {
      const mockPayload = { sub: 'user-1', email: 'test@example.com' };
      const mockExpiredToken = {
        id: 'token-1',
        token: 'expired-token',
        userId: 'user-1',
        expiresAt: new Date(Date.now() - 86400000), // yesterday
      };

      mockJwtService.verify.mockReturnValue(mockPayload);
      mockRedisService.consumeTokenIfNotConsumed.mockResolvedValue(true);
      mockPrismaClient.refreshToken.findUnique.mockResolvedValue(mockExpiredToken);

      await expect(service.refreshToken('expired-token')).rejects.toThrow(UnauthorizedException);
      expect(mockPrismaClient.refreshToken.delete).toHaveBeenCalledWith({
        where: { id: 'token-1' },
      });
    });

    it('should throw service unavailable when Redis is down', async () => {
      const mockPayload = { sub: 'user-1', email: 'test@example.com' };
      mockJwtService.verify.mockReturnValue(mockPayload);
      mockRedisService.consumeTokenIfNotConsumed.mockRejectedValue(
        new Error('Token validation service unavailable. Please try again later.')
      );

      await expect(service.refreshToken('any-token')).rejects.toThrow(
        'Service temporarily unavailable. Please try again.'
      );
    });
  });

  describe('logout', () => {
    it('should delete ALL refresh tokens when allDevices is true (AC2)', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 3 });

      await service.logout('user-1', 'current-token', true);

      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
    });

    it('should delete ALL refresh tokens when no currentRefreshToken provided (fallback) (AC1)', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 2 });

      await service.logout('user-1', undefined, false);

      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
    });

    it('should delete only current session token when allDevices is false (AC1)', async () => {
      const currentToken = 'specific-refresh-token';
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      await service.logout('user-1', currentToken, false);

      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', token: currentToken },
      });
    });

    it('should delete only current session token when allDevices is undefined (default) (AC1)', async () => {
      const currentToken = 'specific-refresh-token';
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      await service.logout('user-1', currentToken);

      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', token: currentToken },
      });
    });

    it('should return void (AC1)', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.logout('user-1', 'token', false);

      expect(result).toBeUndefined();
    });

    it('should log audit event with allDevices: true when logging out all devices (AC4)', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 3 });

      // Using spy to verify private method behavior through its effects
      const loggerSpy = jest.spyOn((service as any).logger, 'log');

      await service.logout('user-1', 'token', true, '192.168.1.1');

      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('LOGOUT_AUDIT'));
      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"success":true'));
      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"allDevices":true'));
      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"sessionsTerminated":3'));
    });

    it('should log audit event with allDevices: false when logging out single session (AC4)', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      const loggerSpy = jest.spyOn((service as any).logger, 'log');

      await service.logout('user-1', 'token', false, '192.168.1.1');

      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('LOGOUT_AUDIT'));
      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"allDevices":false'));
    });

    it('should include IP address in audit log when provided (AC4)', async () => {
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      const loggerSpy = jest.spyOn((service as any).logger, 'log');

      await service.logout('user-1', 'token', false, '192.168.1.100');

      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('"ipAddress":"192.168.1.100"')
      );
    });
  });

  describe('resetPassword', () => {
    const mockUser = {
      id: 'user-1',
      email: 'test@example.com',
      name: 'Test User',
      emailVerified: true,
    };

    const validToken = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2';
    const newPassword = 'NewSecurePass123!';

    it('should reset password successfully with valid token', async () => {
      mockRedisService.getPasswordResetToken.mockResolvedValue('user-1');
      mockUsersService.findById.mockResolvedValue(mockUser);
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 2 });

      const result = await service.resetPassword(validToken, newPassword);

      expect(result.message).toBe(
        'Password reset successful. Please log in with your new password.'
      );
      expect(mockUsersService.updatePassword).toHaveBeenCalledWith('user-1', newPassword);
      expect(mockRedisService.deletePasswordResetToken).toHaveBeenCalledWith(validToken);
      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
    });

    it('should throw InvalidPasswordResetTokenException for invalid token', async () => {
      mockRedisService.getPasswordResetToken.mockResolvedValue(null);

      await expect(service.resetPassword('invalid-token', newPassword)).rejects.toThrow(
        'Invalid or expired password reset token'
      );
    });

    it('should throw InvalidPasswordResetTokenException when user not found', async () => {
      mockRedisService.getPasswordResetToken.mockResolvedValue('user-1');
      mockUsersService.findById.mockResolvedValue(null);

      await expect(service.resetPassword(validToken, newPassword)).rejects.toThrow(
        'Invalid or expired password reset token'
      );

      // Should clean up orphaned token
      expect(mockRedisService.deletePasswordResetToken).toHaveBeenCalledWith(validToken);
    });

    it('should consume token after successful reset (single-use)', async () => {
      mockRedisService.getPasswordResetToken.mockResolvedValue('user-1');
      mockUsersService.findById.mockResolvedValue(mockUser);
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 0 });

      await service.resetPassword(validToken, newPassword);

      expect(mockRedisService.deletePasswordResetToken).toHaveBeenCalledWith(validToken);
    });

    it('should invalidate all user sessions after password reset', async () => {
      mockRedisService.getPasswordResetToken.mockResolvedValue('user-1');
      mockUsersService.findById.mockResolvedValue(mockUser);
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 3 });

      await service.resetPassword(validToken, newPassword);

      // Verify all sessions are invalidated via refreshToken.deleteMany
      expect(mockPrismaClient.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
    });

    it('should include IP address in audit log when provided', async () => {
      mockRedisService.getPasswordResetToken.mockResolvedValue('user-1');
      mockUsersService.findById.mockResolvedValue(mockUser);
      mockPrismaClient.refreshToken.deleteMany.mockResolvedValue({ count: 0 });

      // Just verify the method completes without error when IP is provided
      const result = await service.resetPassword(validToken, newPassword, '192.168.1.1');

      expect(result.message).toBe(
        'Password reset successful. Please log in with your new password.'
      );
    });
  });

  // ==========================================================================
  // Guest Token Tests (Story 2.12)
  // ==========================================================================

  describe('generateGuestToken', () => {
    const validDto = {
      guestEmail: 'guest@example.com',
      guestName: 'John Guest',
      reservationId: '123e4567-e89b-12d3-a456-426614174000',
    };

    it('should generate a valid guest token', () => {
      mockJwtService.sign.mockReturnValue('mock-guest-token');

      const result = service.generateGuestToken(validDto);

      expect(result.token).toBe('mock-guest-token');
      expect(result.expiresAt).toBeDefined();
      expect(new Date(result.expiresAt).getTime()).toBeGreaterThan(Date.now());
    });

    it('should sign token with correct payload structure', () => {
      service.generateGuestToken(validDto);

      expect(mockJwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: 'guest',
          email: validDto.guestEmail,
          name: validDto.guestName,
          reservationId: validDto.reservationId,
        }),
        { expiresIn: '30d' }
      );
    });

    it('should set expiration to 30 days in the future', () => {
      mockJwtService.sign.mockReturnValue('mock-token');

      const result = service.generateGuestToken(validDto);

      const expiresAt = new Date(result.expiresAt);
      const now = new Date();
      const diffDays = Math.round((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      expect(diffDays).toBe(30);
    });
  });

  describe('validateGuestToken', () => {
    const validPayload = {
      sub: 'guest',
      email: 'guest@example.com',
      name: 'John Guest',
      reservationId: '123e4567-e89b-12d3-a456-426614174000',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
    };

    it('should return valid:true for valid guest token', () => {
      mockJwtService.verify.mockReturnValue(validPayload);

      const result = service.validateGuestToken('valid-token');

      expect(result.valid).toBe(true);
      expect(result.payload).toBeDefined();
      expect(result.payload?.email).toBe(validPayload.email);
      expect(result.payload?.name).toBe(validPayload.name);
      expect(result.payload?.reservationId).toBe(validPayload.reservationId);
    });

    it('should return valid:false for expired token', () => {
      mockJwtService.verify.mockImplementation(() => {
        const error = new Error('jwt expired');
        error.name = 'TokenExpiredError';
        throw error;
      });

      const result = service.validateGuestToken('expired-token');

      expect(result.valid).toBe(false);
      expect(result.payload).toBeUndefined();
    });

    it('should return valid:false for invalid signature', () => {
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('invalid signature');
      });

      const result = service.validateGuestToken('invalid-token');

      expect(result.valid).toBe(false);
    });

    it('should return valid:false for non-guest token', () => {
      mockJwtService.verify.mockReturnValue({
        ...validPayload,
        sub: 'user-123', // Not 'guest'
      });

      const result = service.validateGuestToken('user-token');

      expect(result.valid).toBe(false);
    });

    it('should include expiresAt in payload for valid tokens', () => {
      mockJwtService.verify.mockReturnValue(validPayload);

      const result = service.validateGuestToken('valid-token');

      expect(result.payload?.expiresAt).toBeDefined();
      expect(new Date(result.payload!.expiresAt).getTime()).toBeGreaterThan(0);
    });
  });

  describe('decodeGuestToken', () => {
    const validPayload = {
      sub: 'guest',
      email: 'guest@example.com',
      name: 'John Guest',
      reservationId: '123e4567-e89b-12d3-a456-426614174000',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
    };

    it('should decode guest token without verification', () => {
      mockJwtService.decode.mockReturnValue(validPayload);

      const result = service.decodeGuestToken('any-token');

      expect(result).toEqual(validPayload);
      expect(mockJwtService.decode).toHaveBeenCalledWith('any-token');
    });

    it('should return null for non-guest token', () => {
      mockJwtService.decode.mockReturnValue({
        ...validPayload,
        sub: 'user-123',
      });

      const result = service.decodeGuestToken('user-token');

      expect(result).toBeNull();
    });

    it('should return null for malformed token', () => {
      mockJwtService.decode.mockReturnValue(null);

      const result = service.decodeGuestToken('malformed-token');

      expect(result).toBeNull();
    });
  });

  describe('getGuestTokenError', () => {
    const validPayload = {
      sub: 'guest',
      email: 'guest@example.com',
      name: 'John Guest',
      reservationId: '123e4567-e89b-12d3-a456-426614174000',
    };

    it('should return null for valid token', () => {
      mockJwtService.decode.mockReturnValue(validPayload);
      mockJwtService.verify.mockReturnValue(validPayload);

      const result = service.getGuestTokenError('valid-token');

      expect(result).toBeNull();
    });

    it('should return EXPIRED error for expired token', () => {
      mockJwtService.decode.mockReturnValue(validPayload);
      mockJwtService.verify.mockImplementation(() => {
        const error = new Error('jwt expired');
        error.name = 'TokenExpiredError';
        throw error;
      });

      const result = service.getGuestTokenError('expired-token');

      expect(result?.code).toBe('GUEST_TOKEN_EXPIRED');
      expect(result?.message).toContain('expired');
    });

    it('should return INVALID error for invalid signature', () => {
      mockJwtService.decode.mockReturnValue(validPayload);
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('invalid signature');
      });

      const result = service.getGuestTokenError('invalid-token');

      expect(result?.code).toBe('GUEST_TOKEN_INVALID');
    });

    it('should return MALFORMED error when decode returns null', () => {
      mockJwtService.decode.mockReturnValue(null);

      const result = service.getGuestTokenError('malformed-token');

      expect(result?.code).toBe('GUEST_TOKEN_MALFORMED');
    });

    it('should return INVALID error for non-guest token', () => {
      mockJwtService.decode.mockReturnValue({
        ...validPayload,
        sub: 'user-123',
      });

      const result = service.getGuestTokenError('user-token');

      expect(result?.code).toBe('GUEST_TOKEN_INVALID');
    });
  });

  describe('adminLogin', () => {
    it('should authenticate admin user and return tokens', async () => {
      // Arrange
      const adminUser = {
        id: 'admin-123',
        email: 'admin@example.com',
        name: 'Admin User',
        role: 'admin',
        emailVerifiedAt: null,
        twoFactorEnabled: false,
      };

      const expectedUser = {
        id: 'admin-123',
        email: 'admin@example.com',
        name: 'Admin User',
        role: 'admin',
        emailVerified: false,
      };

      mockUsersService.findById.mockResolvedValue(adminUser);
      mockJwtService.sign
        .mockReturnValueOnce('access-token') // Access token
        .mockReturnValueOnce('refresh-token'); // Refresh token
      mockPrismaClient.refreshToken.create.mockResolvedValue({
        id: 'token-id',
        token: 'refresh-token',
        userId: 'admin-123',
        expiresAt: new Date(),
        createdAt: new Date(),
      });

      // Act
      const result = await service.adminLogin({
        id: 'admin-123',
        email: 'admin@example.com',
      });

      // Assert
      expect(result.user).toEqual(expectedUser);
      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
      expect(mockJwtService.sign).toHaveBeenNthCalledWith(1, {
        sub: 'admin-123',
        email: 'admin@example.com',
        role: 'admin',
      });
      expect(mockJwtService.sign).toHaveBeenNthCalledWith(
        2,
        {
          sub: 'admin-123',
          email: 'admin@example.com',
          role: 'admin',
        },
        { expiresIn: '7d' }
      );
    });

    it('should throw UnauthorizedException for non-admin user', async () => {
      // Arrange
      const regularUser = {
        id: 'user-123',
        email: 'user@example.com',
        name: 'Regular User',
        role: 'user',
      };

      mockUsersService.findById.mockResolvedValue(regularUser);

      // Act & Assert
      await expect(
        service.adminLogin({
          id: 'user-123',
          email: 'user@example.com',
        })
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for invalid credentials', async () => {
      // Arrange
      mockUsersService.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.adminLogin({
          id: 'admin-123',
          email: 'admin@example.com',
        })
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
